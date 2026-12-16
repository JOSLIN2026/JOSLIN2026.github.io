// SKIDO Home v2 + LittleFS Flash Persistence. Build for classic ESP32.
#include <Arduino.h>
#include <Wire.h>
#include <DHT20.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <WiFi.h>
#include <WebServer.h>
#include <LittleFS.h>
#include <esp_system.h>
#include <esp_timer.h>
#include "wifi_config.h"
#include "sensors.h"
#include "ReadingLog.h"
#include "monitor.h"

DHT20 climate(&Wire);
OneWire bus;
DallasTemperature probe;
WebServer server(80);
skido::Log<skido::Capacity> history;

uint32_t bootId, nextReading = 3, lastConnectTry = 0;
bool online = false, wireReady = false, probeReady = false, fsReady = false;
IPAddress lastIP;

constexpr const char *LOG_PATH = "/skido_log.csv";
constexpr size_t MAX_LOG_BYTES = 512 * 1024; // 512 KB cap (~15,000+ readings)

uint32_t uptimeSec() { return (uint32_t)(esp_timer_get_time() / 1000000LL); }
const char *probeMode() {
  return cfg::PROBE == cfg::Soil ? "soil" : (cfg::PROBE == cfg::Water ? "water" : "off");
}

void appendToFlash(uint32_t ts, float air, float rh, float probeC, int raw) {
  if (!fsReady) return;
  if (LittleFS.exists(LOG_PATH)) {
    File check = LittleFS.open(LOG_PATH, FILE_READ);
    if (check && check.size() >= MAX_LOG_BYTES) {
      check.close();
      LittleFS.remove("/skido_log_prev.csv");
      LittleFS.rename(LOG_PATH, "/skido_log_prev.csv");
      Serial.println("# Flash log rotated to /skido_log_prev.csv");
    } else if (check) {
      check.close();
    }
  }
  File file = LittleFS.open(LOG_PATH, FILE_APPEND);
  if (!file) {
    Serial.println("# Failed to open flash log for writing.");
    return;
  }
  file.printf("%lu,%.2f,%.2f,%.2f,%d\n", (unsigned long)ts, air, rh, probeC, raw);
  file.close();
}

void restoreFromFlash() {
  if (!fsReady || !LittleFS.exists(LOG_PATH)) return;
  File file = LittleFS.open(LOG_PATH, FILE_READ);
  if (!file) return;

  size_t restored = 0;
  while (file.available()) {
    String line = file.readStringUntil('\n');
    line.trim();
    if (line.length() == 0) continue;

    uint32_t ts = 0;
    float air = NAN, rh = NAN, probeC = NAN;
    int raw = -1;
    if (sscanf(line.c_str(), "%lu,%f,%f,%f,%d", &ts, &air, &rh, &probeC, &raw) == 5) {
      history.add(skido::makeSample(ts, air, rh, probeC, raw, cfg::DRY_ADC, cfg::WET_ADC),
                  cfg::WET_THRESHOLD);
      restored++;
    }
  }
  file.close();
  Serial.printf("# Restored %u samples from LittleFS flash.\n", (unsigned)restored);
}

void printUSB(const skido::Sample &s) {
  if (!s.valid()) {
    Serial.println("# DHT20 unavailable. Check 3V3, GND, SDA 21, SCL 22 and pull-ups.");
    return;
  }
  char soil[12] = "null", wet[12] = "null";
  if (cfg::PROBE == cfg::Soil && skido::soilOK(s))
    snprintf(soil, sizeof(soil), "%.1f", s.probe10 / 10.0);
  if (cfg::EXPORT_AS_LEAF_WETNESS && s.wetMinutes != skido::Missing)
    snprintf(wet, sizeof(wet), "%.2f", s.wetMinutes / 60.0);
  Serial.printf("{\"air\":%.1f,\"humidity\":%.1f,\"wet\":%s,\"soil\":%s}\n",
                s.air10 / 10.0, s.rh10 / 10.0, wet, soil);
}

float readProbe() {
  if (cfg::PROBE == cfg::Off) return NAN;
  if (!probeReady) {
    probe.begin();
    probeReady = probe.getDeviceCount() > 0;
    if (!probeReady) return NAN;
  }
  probe.requestTemperatures();
  const float temp = probe.getTempCByIndex(0);
  if (!isfinite(temp) || temp < -55 || temp > 125 || temp == 85.0f) {
    probeReady = false;
    return NAN;
  }
  return temp;
}

int readPlate() {
  if (!cfg::PLATE) return -1;
  if (cfg::SWITCH_POWER) digitalWrite(cfg::SWITCH_ENABLE_PIN, HIGH);
  delay(120);
  analogRead(cfg::PLATE_PIN);
  uint32_t sum = 0;
  for (unsigned i = 0; i < 16; ++i) {
    sum += analogRead(cfg::PLATE_PIN);
    delay(3);
  }
  if (cfg::SWITCH_POWER) digitalWrite(cfg::SWITCH_ENABLE_PIN, LOW);
  return (sum + 8) / 16;
}

void readSensors(uint32_t now) {
  float air = NAN, rh = NAN;
  if (!wireReady) wireReady = Wire.begin(cfg::SDA_PIN, cfg::SCL_PIN, 100000);
  int status = DHT20_ERROR_CONNECT;
  if (wireReady && climate.begin()) status = climate.read();
  if (status == DHT20_OK) {
    air = climate.getTemperature();
    rh = climate.getHumidity();
  } else {
    Serial.printf("# DHT20 at 0x38 returned status %d. Retrying next minute.\n", status);
  }

  const float probeC = readProbe();
  const int raw = readPlate();

  history.add(skido::makeSample(now, air, rh, probeC, raw, cfg::DRY_ADC, cfg::WET_ADC),
              cfg::WET_THRESHOLD);
  appendToFlash(now, air, rh, probeC, raw);

  const auto &s = history.at(history.size() - 1);
  if (cfg::PROBE != cfg::Off) {
    if (s.probe10 == skido::Missing) Serial.println("# Check DS18B20 on GPIO4 and its 4.7k pull-up.");
    else Serial.printf("# Probe (%s) %.1f C\n", probeMode(), s.probe10 / 10.0);
  }
  if (cfg::PLATE) Serial.printf("# Plate ADC %d\n", raw);
  printUSB(s);

  nextReading += skido::Period;
  if (nextReading <= now) nextReading = now + skido::Period;
}

void sendHistory() {
  server.sendHeader("Cache-Control", "no-store");
  server.setContentLength(CONTENT_LENGTH_UNKNOWN);
  server.send(200, "application/json", "");
  char chunk[1024];
  size_t used = snprintf(chunk, sizeof(chunk),
    "{\"boot\":%lu,\"now\":%lu,\"probe\":\"%s\",\"plate\":%d,\"threshold\":%d,"
    "\"leaf\":%d,\"rows\":[", (unsigned long)bootId, (unsigned long)uptimeSec(),
    probeMode(), cfg::PLATE ? (cfg::CALIBRATED ? 2 : 1) : 0, cfg::WET_THRESHOLD,
    cfg::EXPORT_AS_LEAF_WETNESS ? 1 : 0);
  for (size_t i = 0; i < history.size(); ++i) {
    if (used + skido::RowBytes > sizeof(chunk)) {
      if (!server.client().connected()) return;
      server.sendContent(chunk);
      used = 0;
      yield();
    }
    used += skido::encodeRow(chunk + used, sizeof(chunk) - used, history.at(i), i != 0);
  }
  server.sendContent(chunk);
  server.sendContent("]}");
  server.sendContent("");
}

void sendFlashCSV() {
  if (!fsReady || !LittleFS.exists(LOG_PATH)) {
    server.send(404, "text/plain", "No flash log stored yet.");
    return;
  }
  File file = LittleFS.open(LOG_PATH, FILE_READ);
  server.sendHeader("Content-Disposition", "attachment; filename=\"skido_flash_log.csv\"");
  server.streamFile(file, "text/csv");
  file.close();
}

void clearFlashLog() {
  if (fsReady) {
    LittleFS.remove(LOG_PATH);
    LittleFS.remove("/skido_log_prev.csv");
  }
  history = skido::Log<skido::Capacity>();
  server.send(200, "text/plain", "Flash log and RAM history cleared.");
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(100);

  fsReady = LittleFS.begin(true);
  if (fsReady) {
    Serial.printf("# LittleFS mounted (%u / %u bytes used)\n",
                  (unsigned)LittleFS.usedBytes(), (unsigned)LittleFS.totalBytes());
    restoreFromFlash();
  } else {
    Serial.println("# LittleFS mount failed. Falling back to RAM-only logging.");
  }

  if (cfg::SWITCH_POWER) {
    pinMode(cfg::SWITCH_ENABLE_PIN, OUTPUT);
    digitalWrite(cfg::SWITCH_ENABLE_PIN, LOW);
  }
  if (cfg::PLATE) {
    analogReadResolution(12);
    analogSetPinAttenuation(cfg::PLATE_PIN, ADC_11db);
  }
  if (cfg::PROBE != cfg::Off) {
    bus.begin(cfg::PROBE_PIN);
    probe.setOneWire(&bus);
  }

  Serial.println("# SKIDO Home v2 | DHT20 0x38 | SDA 21 | SCL 22 | 2.4 GHz Wi-Fi");
  Serial.printf("# Probe %s | Plate %s\n", probeMode(), cfg::PLATE ? "enabled" : "off");

  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_NAME, WIFI_PASSWORD);

  bootId = esp_random();
  server.on("/", HTTP_GET, []() {
    server.sendHeader("Cache-Control", "no-store");
    server.send_P(200, "text/html; charset=utf-8", MONITOR_HTML);
  });
  server.on("/samples", HTTP_GET, sendHistory);
  server.on("/flash.csv", HTTP_GET, sendFlashCSV);
  server.on("/clear", HTTP_POST, clearFlashLog);
  server.onNotFound([]() { server.send(404, "text/plain", "Not found"); });
}

void loop() {
  const uint32_t now = uptimeSec();
  if (now >= nextReading) readSensors(now);

  if (WiFi.status() == WL_CONNECTED) {
    if (!online || lastIP != WiFi.localIP()) {
      if (online) server.stop();
      lastIP = WiFi.localIP();
      server.begin();
      online = true;
      Serial.print("# Open http://");
      Serial.print(lastIP);
      Serial.println("/ on the same home network.");
    }
    server.handleClient();
  } else {
    if (online) { server.stop(); online = false; }
    if (now - lastConnectTry >= 30) {
      Serial.println("# Wi-Fi disconnected. Retrying. Logging continues in Flash + RAM.");
      WiFi.reconnect();
      lastConnectTry = now;
    }
  }

  if (Serial.available() && Serial.readStringUntil('\n') == "READ" && history.size())
    printUSB(history.at(history.size() - 1));
  delay(5);
}
