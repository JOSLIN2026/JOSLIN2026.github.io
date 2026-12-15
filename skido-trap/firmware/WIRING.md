# DHT20 wiring and optional sensors

Use signal names on a classic ESP32-WROOM-32 board. Pin positions vary across DevKits. Unplug USB before moving wires. Power the DevKit through USB only. Never feed a 5 V signal to a GPIO.

## 1. DHT20 air sensor

| DHT20 signal | Classic ESP32 |
| --- | --- |
| Pin 1 · VDD | 3V3 |
| Pin 2 · SDA | GPIO21 |
| Pin 3 · GND | GND |
| Pin 4 · SCL | GPIO22 |

Use the manufacturer's pin numbering for a bare sensor. For a breakout, follow its printed labels. Fit a 100 nF ceramic capacitor across VDD and GND at the sensor if absent. For short I²C wiring, check for pull-ups already on the module or bus. If missing, use one 4.7 kΩ resistor from SDA to 3V3 and another from SCL to 3V3. Keep the wires short. Neither signal goes directly to the supply.

The DHT20 uses I²C address 0x38. It requires both data and clock. Remove any previous connection to GPIO27. Keep the air sensor ventilated, shaded and away from the ESP32's heat.

## 2. Optional DS18B20 probe

Use one externally powered three-wire probe. Check the supplier's wire colours. Connect VDD to 3V3, GND to GND and DATA to GPIO4. Fit a 4.7 kΩ pull-up between DATA and 3V3. Check that no wire bypasses it.

In **include/sensors.h**, change the one line that reads `constexpr ProbeMode PROBE = Off;` to use `Soil` or `Water`, then upload again. Select Soil only if the probe measures soil. The dashboard and CSV report either placement. Only valid Soil readings enter the field log's soil column. A missing probe or an 85 °C power-on reading is reported as unavailable in this home test.

## 3. Optional rain plate

Use a verified 3.3 V module with a sensing plate and an AO output. The board is an experimental wetness indicator. A disconnected analog input can produce plausible numbers. Keep PLATE off while the module is absent.

1. Connect the plate to the module's sensor terminals. Connect module VCC to 3V3 and GND to the common ground for a short bench test. Leave DO open.
2. Run AO through a 10 kΩ resistor to a junction. From that junction connect a 20 kΩ resistor to GND. Place a 100 nF ceramic capacitor from the junction to GND. An optional 10 µF capacitor across the module supply has its positive lead on VCC.
3. With the junction still disconnected from the ESP32 input, measure it against ground using the final divider. Check dry and wet conditions. A measured 3.3 V at AO should give roughly 2.2 V at the junction. If the voltage is unexpected, stop and recheck the module and divider. Keep liquids away from electronics.
4. Disconnect power, connect the junction to GPIO34 and set `PLATE = true` in **include/sensors.h**. Upload again. The first readings are raw 12-bit counts averaged over 16 samples.
5. For switched power, use an active-high 3.3 V high-side load switch with a default-off enable. Replace the VCC jumper with the switch path. Wire 3V3 to its input, switch output to module VCC, common GND and GPIO25 to enable. Follow the switch datasheet for bypass components and pull-downs. Only then set `SWITCH_POWER = true`. GPIO25 must never supply the plate directly.

## 4. Calibrate your particular plate

- Start with both ADC references at -1. Note several dry readings, then several readings with a repeatable covering of droplets. Keep the divider, plate angle and power mode unchanged. Save a CSV before uploading new settings.
- Put representative dry and wet counts in `DRY_ADC` and `WET_ADC`. Either direction works. The code asks for at least 100 counts of separation as a bench quality check. If the signal barely changes, check the plate wiring before continuing.
- Upload again. Index 0 means your dry reference and 100 means your wet reference. The index is relative, not a physical water percentage. The initial threshold is 50. Adjust it using repeated observations of actual wet and dry leaves.
- A continuous 24 hours of calibrated readings gives an estimate of wet time on the plate. Resetting the board or missing an interval starts a new coverage window. Disconnecting the module while enabled cannot reliably be detected by software.
- Keep `EXPORT_AS_LEAF_WETNESS = false` until measurements have been validated against leaves. Turning it on also requires calibration, a new upload and another complete day of readings. The field app uses the value in scouting decisions.

## Component checklist

| Stage | What to have on hand |
| --- | --- |
| First test | ESP32 DevKit, DHT20, USB data cable, short jumpers, breadboard, one 100 nF ceramic and two 4.7 kΩ pull-ups if needed |
| Probe | DS18B20, one 4.7 kΩ resistor |
| Plate | 3.3 V rain module and plate, one 10 kΩ and one 20 kΩ resistor, one 100 nF ceramic, optional 10 µF capacitor, multimeter |
| Switched plate | 3.3 V active-high high-side switch module with default-off enable |
