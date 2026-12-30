# SKIDO Home 02 · DHT20

The classic ESP32 DevKit reads a DHT20 once per minute and serves a dashboard over local Wi-Fi. A DS18B20 probe and a rain plate are optional. The dashboard is part of the sketch. The [laptop station](../README.md#run-the-full-project-on-windows) adds SQLite history and field prompts.

**Begin with [START_HERE.txt](START_HERE.txt).** See [WIRING.md](WIRING.md) for the component list, pinout and plate calibration.

## First run

1. With USB unplugged, connect DHT20 VDD to 3V3, SDA to GPIO21, GND to GND and SCL to GPIO22. Check for a 100 nF bypass capacitor and I²C pull-ups.
2. Open the folder containing [platformio.ini](platformio.ini) in VS Code with PlatformIO. Copy [include/wifi_config.example.h](include/wifi_config.example.h) to `include/wifi_config.h` if you do not already have that local file.
3. Fill in your 2.4 GHz Wi-Fi name and password locally in **include/wifi_config.h**. Do not share the edited file, compiled firmware or a ZIP with your credentials. The example file contains placeholders. Keep credentials out of Git.
4. Save any previous readings before flashing. Use **Build**, **Upload** and **Serial Monitor** at 115200 baud. The first build downloads the ESP32 platform and sensor libraries. In a PlatformIO terminal in this directory, use the following commands.

   ```sh
   pio run
   pio run --target upload
   pio device monitor --baud 115200
   ```

5. Look for `# Open http`. Enter the printed address on the same private Wi-Fi. The dashboard has no authentication or encryption. Keep it on a trusted home network. The firmware does not send measurements to the internet.
6. Check ten readings. Compare with a nearby reference instrument if possible. Choose **Download CSV** or **Save for SKIDO (.json)**. In [Field conditions](https://joslin2026.github.io/skido-trap/#field), choose **Open ESP32 file**. Keep home and paddy measurements separate.

## Sensors

Edit **include/sensors.h** only when adding equipment. Save the existing log and upload again. No changes to main.cpp are needed.

| Device | ESP32 signal | Initial setting | What gets recorded |
| --- | --- | --- | --- |
| DHT20 | SDA 21, SCL 22 | Always on | Air temperature and humidity |
| DS18B20 | GPIO4 | PROBE = Off | Soil or water temperature when configured |
| Rain module | ADC1 on GPIO34 | PLATE = false | Raw counts, then a relative index and estimated plate wet hours after calibration |
| Load switch | Enable on GPIO25 | SWITCH_POWER = false | Powers the plate for sampling when the optional switch is fitted |

The browser estimates dew point from air temperature and relative humidity. It leaves this value blank outside 0–60 °C or at zero humidity. The dashboard plots the last 24 hours. A failed air reading leaves a gap, while the other sensors can still be recorded.

### Calibrate the plate in two stages

1. With the plate connected as shown in [WIRING.md](WIRING.md), set `PLATE = true`. Leave `DRY_ADC` and `WET_ADC` at `-1` while measuring multiple dry and wet readings. Use representative endpoints between 0 and 4095 that differ by at least 100 counts. Either direction is supported.
2. Set the endpoints and compare the resulting index with observed dew, rain and drying on actual leaves. Keep `EXPORT_AS_LEAF_WETNESS = false` until the comparison supports your chosen `WET_THRESHOLD`. The default threshold is 50 on a relative 0–100 scale. Raw ADC counts and the index alone cannot establish leaf wetness.

## Device endpoints

Use the address printed by Serial Monitor in place of `192.168.1.42`. The ESP32 and the laptop serve different pages.

| Device address | What you get |
| --- | --- |
| `http://192.168.1.42/` | Local monitor, chart and timestamped exports for the app |
| `http://192.168.1.42/samples` | JSON packet used by the laptop collector. It contains uptime values. |
| `http://192.168.1.42/flash.csv` | Current raw LittleFS file for recovery. A missing log returns HTTP 404. |

**Keep the node on a private network.** It has no login. The `POST /clear` maintenance endpoint deletes both flash logs and resets RAM history. It does not erase the laptop database. Keep backups before any maintenance.

## What each file contains

- **CSV** records all attempts. It includes time in UTC, air, relative humidity, estimated dew point, probe placement and temperature, plate counts and index, wet state, rolling plate wet hours and status columns. Blank values are unknown.
- **JSON** contains valid air and humidity pairs plus time, wet and soil fields. Soil is included only in Soil mode and within the field app's range. Water stays in CSV. Leaf wetness remains null unless you explicitly enable validated wetness export and the previous 24 hours are complete. Unknown priority is expected for a home test.
- **USB** emits one JSON line for each valid air reading. Diagnostic lines begin with #. The command READ followed by a newline returns the most recent sample if valid. Close Serial Monitor before another tool opens the serial port.
- **/samples** delivers the current log as compact JSON. Each row has uptime seconds, tenths of a degree air, tenths of a percent humidity, tenths of a degree probe, plate ADC, plate index and rolling wet minutes. The webpage handles the conversion.

## Timing and limits

The first sample is due about three seconds after boot. The node then samples every 60 seconds. The [rolling buffer](include/ReadingLog.h) holds 2,880 attempts, about 48 hours, including unsuccessful attempts. A full buffer overwrites the oldest attempt. Sampling continues without Wi-Fi. The monitor refreshes roughly every 30 seconds, so a refresh can show the same reading twice.

The device page estimates timestamps using the viewing device’s clock and the node’s uptime. Its exports use UTC. The laptop station separately anchors each boot to the laptop clock. Verify both clocks and the plot before matching photos to readings.

## Flash backup and restarts

This section describes the [current sketch](src/main.cpp). Older builds on a board may have only RAM storage. Look for **LittleFS mounted** in Serial Monitor to check the running firmware. No SD card is involved.

1. When LittleFS is available, the node appends a line to `/skido_log.csv` on each attempt. The fields are uptime in seconds, air °C, relative humidity %, probe °C and raw plate ADC. There is no header, time zone, absolute date or boot ID. Missing temperatures can appear as `nan` and an unavailable plate as `-1`.
2. When the current file reaches 512 KiB, the next write attempts to rotate it to `/skido_log_prev.csv`, replacing the prior rotated file. The download endpoint and startup restore use only the current file. There is no fixed number of days guaranteed.
3. At boot the sketch tries to mount LittleFS with formatting on failure enabled. If it cannot mount, sampling continues in RAM. A successful mount does not guarantee every flash write succeeded. Check Serial Monitor for errors.

**Why a reboot matters.** The sketch loads saved rows into RAM, starts a new boot ID and measures uptime from zero again. The [station decoder](../backend/device.py) requires strictly increasing uptime values no greater than the current uptime. A restored batch can violate either check. Even if it passes, values from an earlier boot can be assigned the wrong date or probe mode. The raw file alone cannot reconstruct that timeline.

- **Before disconnecting power or uploading firmware**, save the timestamped dashboard CSV and verify the latest rows reached the laptop. Back up the [station database](../README.md#back-up-the-station) separately.
- **After a restart**, save a copy of the current raw log and check the dashboard times against a known record. Look for uptime jumps or resets in `/samples`. Keep uncertain records separate from verified field observations.
- **During a power outage**, the board records nothing. Record the gap in your field notes. Do not fill it with guessed temperatures or treat it as a continuous wet interval.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| DHT20 unavailable or error -11 | Disconnect power. Verify the four connections, 3V3 supply, common ground, pull-ups, short leads and address 0x38. |
| No address in Serial Monitor | Confirm the USB data cable, port and 115200 baud. Check the exact Wi-Fi name, password and 2.4 GHz network. |
| Address fails to open | Use the printed HTTP address on the same LAN. Guest networks can isolate devices. |
| Probe or plate says Off | This is intentional. Read WIRING.md and enable the connected sensor in include/sensors.h. |
| Save for SKIDO is disabled | Wait for a valid DHT20 reading. CSV can include failures. |
| Wet hours are blank | Check both calibration endpoints and allow a complete day of continuous readings. |

## Files and checks

- **src/main.cpp** handles the sensors, serial messages, Wi-Fi and web server.
- **include/ReadingLog.h** handles the rolling log, missing values and plate calculation.
- **include/monitor.h** contains the dashboard, graph and download functions.
- [fieldwork/visits.example.csv](fieldwork/visits.example.csv) is the template for independent field observations. Keep these separate from home readings.
- [tests/log_test.cpp](tests/log_test.cpp) exercises the data logic on a desktop. From this firmware directory, run the following commands in a terminal with a C++ compiler.

```sh
g++ -std=c++17 -Iinclude tests/log_test.cpp -o log_test
./log_test
```

The target is `esp32dev`. The native test covers log behaviour and the row format. It does not exercise physical sensors, LittleFS persistence or recovery across a power cycle. Check those on the actual board.

## Reference links

[ESP32 Dev Module](https://docs.platformio.org/en/latest/boards/espressif32/esp32dev.html) · [DHT20 library](https://github.com/RobTillaart/DHT20) · [DallasTemperature](https://github.com/milesburton/Arduino-Temperature-Control-Library) · [OneWire](https://github.com/PaulStoffregen/OneWire) · [ESP32 ADC](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/adc.html)
