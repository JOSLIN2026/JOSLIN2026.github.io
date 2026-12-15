# SKIDO Home 02 · DHT20

A PlatformIO project for a classic ESP32 DevKit. The ESP32 reads air temperature and humidity from the DHT20, stores minute-by-minute readings and serves a local phone dashboard. A DS18B20 probe and a rain plate are optional. No backend or separate webpage upload is needed.

**Begin with [START_HERE.txt](START_HERE.txt).** See [WIRING.md](WIRING.md) for the component list, pinout and plate calibration.

## First run

1. With USB unplugged, connect DHT20 VDD to 3V3, SDA to GPIO21, GND to GND and SCL to GPIO22. Check for a 100 nF bypass capacitor and I²C pull-ups.
2. Extract the ZIP and open the folder containing **platformio.ini** in VS Code. Keep your old project separate. If you cloned a copy without **include/wifi_config.h**, copy **include/wifi_config.example.h** to that filename.
3. Fill in your 2.4 GHz Wi-Fi name and password locally in **include/wifi_config.h**. Do not share the edited file, compiled firmware or a ZIP with your credentials. The included Wi-Fi file has placeholders only.
4. In PlatformIO, use **Build**, **Upload** and **Serial Monitor** at 115200 baud. The first build needs internet for the ESP32 platform and three libraries. If building in a PlatformIO terminal, run these commands in order.

```sh
pio run
pio run --target upload
pio device monitor --baud 115200
```

5. Look for **# Open http**. Enter the printed address on the same private Wi-Fi. The dashboard has no authentication or encryption. Keep it on a trusted home network. The firmware does not send measurements to the internet.
6. Check ten readings. Compare with a nearby reference instrument if possible. Download JSON and CSV before unplugging. Start a separate Home Test field under [SKIDO-TRAP Field log](https://joslin2026.github.io/skido-trap/#log), select **Import sensor data** and choose the JSON file.

## Sensors

Edit **include/sensors.h** only when adding equipment. Save the existing log and upload again. No changes to main.cpp are needed.

| Device | ESP32 signal | Initial setting | What gets recorded |
| --- | --- | --- | --- |
| DHT20 | SDA 21, SCL 22 | Always on | Air temperature and humidity |
| DS18B20 | GPIO4 | PROBE = Off | Soil or water temperature when configured |
| Rain module | ADC1 on GPIO34 | PLATE = false | Raw counts, then a relative index and estimated plate wet hours after calibration |
| Load switch | Enable on GPIO25 | SWITCH_POWER = false | Powers the plate for sampling when the optional switch is fitted |

The browser estimates dew point from air temperature and relative humidity. It leaves this value blank outside 0–60 °C or at zero humidity. The dashboard plots the last 24 hours. A failed air reading leaves a gap, while the other sensors can still be recorded.

## What each file contains

- **CSV** records all attempts. It includes time in UTC, air, relative humidity, estimated dew point, probe placement and temperature, plate counts and index, wet state, rolling plate wet hours and status columns. Blank values are unknown.
- **JSON** contains valid air and humidity pairs plus time, wet and soil fields. Soil is included only in Soil mode and within the field app's range. Water stays in CSV. Leaf wetness remains null unless you explicitly enable validated wetness export and the previous 24 hours are complete. Unknown priority is expected for a home test.
- **USB** emits one JSON line for each valid air reading. Diagnostic lines begin with #. The command READ followed by a newline returns the most recent sample if valid. The field app gives a USB reading the time it receives it. Close Serial Monitor before using the app's USB reader.
- **/samples** delivers the current log as compact JSON. Each row has uptime seconds, tenths of a degree air, tenths of a percent humidity, tenths of a degree probe, plate ADC, plate index and rolling wet minutes. The webpage handles the conversion.

## Timing and limits

The node takes its first sample about three seconds after boot and then samples once per minute. It keeps 2,880 attempts in RAM, about 48 hours. Wi-Fi losses do not stop sampling. A restart, reflash, power loss or serial connection that resets the board clears the log. Save files every day. Use a stable USB supply.

The page refreshes roughly every 30 seconds. It estimates timestamps from the browser clock and board uptime. Keep the clock accurate and use the same browser for each download. Files use UTC, while the dashboard shows local time. This is a manual export to the field log. Indoor sensor readings cannot establish paddy disease risk.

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
- **fieldwork/** keeps the photo and observation templates from the original project. Record new field photos with their real capture times. Keep them separate from home data.
- **tests/log_test.cpp** exercises the data logic on a desktop. From the project folder run `g++ -std=c++11 -Iinclude tests/log_test.cpp -o log_test` and then `./log_test`. This test is optional.

The firmware was built for esp32dev. Simulated samples were used to check the dashboard, the field-log importer and the 48-hour buffer. Physical wiring, sensor accuracy, the USB port and local Wi-Fi need checking on your board.

## Reference links

[ESP32 Dev Module](https://docs.platformio.org/en/latest/boards/espressif32/esp32dev.html) · [DHT20 library](https://github.com/RobTillaart/DHT20) · [DallasTemperature](https://github.com/milesburton/Arduino-Temperature-Control-Library) · [OneWire](https://github.com/PaulStoffregen/OneWire) · [ESP32 ADC](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/adc.html)
