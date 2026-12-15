#pragma once
// SKIDO-Home v2 for a classic ESP32 DevKit. The DHT20 is always enabled.
// The default build only needs the DHT20. Save this file and upload again
// whenever you change a setting. Read WIRING.md before adding a sensor.
namespace cfg {
constexpr int SDA_PIN = 21, SCL_PIN = 22;    // DHT20 at 0x38

// Set PROBE to Soil or Water after connecting a DS18B20 to GPIO4.
enum ProbeMode { Off, Soil, Water };
constexpr ProbeMode PROBE = Off;
constexpr int PROBE_PIN = 4;

// A 3.3 V rain plate connected through the divider in WIRING.md.
constexpr bool PLATE = false;
constexpr int PLATE_PIN = 34;               // ADC1
constexpr bool SWITCH_POWER = false;       // true only with an active-high load switch
constexpr int SWITCH_ENABLE_PIN = 25;       // switch EN, never the plate supply

// Raw ADC counts from your own dry and wet tests. Leave BOTH at -1 to
// collect raw readings first. Either signal direction is supported.
constexpr int DRY_ADC = -1;
constexpr int WET_ADC = -1;
constexpr int WET_THRESHOLD = 50;           // initial relative index, tune after observing dew
// Only enable once this plate's wet hours have been validated against leaves.
// The SKIDO field log uses this value to calculate scouting priority.
constexpr bool EXPORT_AS_LEAF_WETNESS = false;

constexpr bool CALIBRATED = DRY_ADC >= 0 && DRY_ADC <= 4095 &&
    WET_ADC >= 0 && WET_ADC <= 4095 &&
    (DRY_ADC - WET_ADC >= 100 || WET_ADC - DRY_ADC >= 100);
static_assert(CALIBRATED || (DRY_ADC == -1 && WET_ADC == -1),
    "Use two 0-4095 readings at least 100 counts apart, or -1 for both.");
static_assert(WET_THRESHOLD > 0 && WET_THRESHOLD < 100, "Threshold must be 1 to 99.");
static_assert(!SWITCH_POWER || PLATE, "Enable PLATE before using the load switch.");
static_assert(!EXPORT_AS_LEAF_WETNESS || (PLATE && CALIBRATED),
    "Enable and calibrate the plate before exporting validated wet hours.");
}
