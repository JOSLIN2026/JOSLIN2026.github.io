// USB commissioning sketch for a continuously powered ESP32 canopy node.
// Install Adafruit AHTX0, DallasTemperature and OneWire via Library Manager.
#include <Wire.h>
#include <Adafruit_AHTX0.h>
#include <OneWire.h>
#include <DallasTemperature.h>

constexpr int soilPin = 4;
constexpr int gridPin = 34;
constexpr int wetThreshold = 2000;  // Calibrate on your grid. Lower ADC means wetter.
constexpr uint32_t sampleInterval = 60000;
bool wetMinutes[1440] = {};
size_t cursor = 0, validMinutes = 0, wetTotal = 0;
uint32_t lastSample;
Adafruit_AHTX0 canopy;
OneWire bus(soilPin);
DallasTemperature probe(&bus);
bool hasCanopy;

void measureWetness() {
  if (wetMinutes[cursor]) wetTotal--;
  wetMinutes[cursor] = analogRead(gridPin) < wetThreshold;
  if (wetMinutes[cursor]) wetTotal++;
  cursor = (cursor + 1) % 1440;
  if (validMinutes < 1440) validMinutes++;
}

void sendReading() {
  if (!hasCanopy) hasCanopy = canopy.begin();
  sensors_event_t humidity, air;
  if (!hasCanopy || !canopy.getEvent(&humidity, &air) ||
      !isfinite(air.temperature) || !isfinite(humidity.relative_humidity)) {
    Serial.println("# AHT20 unavailable");
    return;
  }
  probe.requestTemperatures();
  float soil = probe.getTempCByIndex(0);
  Serial.printf("{\"air\":%.1f,\"humidity\":%.1f,\"wet\":", air.temperature, humidity.relative_humidity);
  if (validMinutes == 1440) Serial.print(wetTotal / 60.0f, 1); else Serial.print("null");
  Serial.print(",\"soil\":");
  if (isfinite(soil) && soil >= -10 && soil <= 65) Serial.print(soil, 1); else Serial.print("null");
  Serial.println("}");
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(100);
  Wire.begin(21, 22);
  probe.begin();
  pinMode(gridPin, INPUT);
  hasCanopy = canopy.begin();
  lastSample = millis();
  sendReading();
}
void loop() {
  const uint32_t now = millis();
  if (now - lastSample >= sampleInterval) {
    lastSample += sampleInterval;
    measureWetness();
    sendReading();
  }
  if (Serial.available() && Serial.readStringUntil('\n') == "READ") sendReading();
  delay(5);
}
