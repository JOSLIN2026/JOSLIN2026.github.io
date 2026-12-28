# What prompts a field check

The two rules ask a farmer to inspect the crop. There is no validated probability model here. Record insect counts and an agronomist's assessment alongside the weather before tuning thresholds for Kerala. Symptoms, weather and the camera output are independent evidence.

## Brown planthopper

The server calculates air vapour pressure deficit from each DHT20 sample. The saturation pressure approximation comes from [FAO Irrigation and Drainage Paper 56, chapter 3](https://www.fao.org/4/X0490E/x0490e07.htm). For temperature T in °C and relative humidity RH in percent, the result in kPa is

```text
VPD = 0.6108 × exp(17.27 × T / (T + 237.3)) × (1 − RH / 100)
```

This estimates air dryness near the sensor. It does not measure a leaf's temperature, insect count or species. The local prototype requests a check after **180 continuous minutes** with 22–34 °C, RH at least 80% and VPD no greater than 0.60 kPa. These cutoffs are engineering choices for testing. Humidity and VPD are related and do not constitute two independent detections.

Look above the waterline around the sheaths of several rice tillers. Photograph visible insects and any yellowing patches. [TNAU's rice guide](https://www.agritech.tnau.ac.in/expert_system/paddy/cppests_BPH.html) describes where insects gather. Its [weather management reference](https://agritech.tnau.ac.in/pdf/ifpri%20merfs/Final%20English%20Manual.pdf#page=46) provides context for humidity, not a validated local VPD threshold. Seek confirmation from Krishi Bhavan before deciding on any treatment.

## Brown spot of rice

The prototype uses the lower end of the wet period described by [IRRI](https://www.knowledgebank.irri.org/training/fact-sheets/pest-management/diseases/item/brown-spot). It asks for **480 continuous minutes** with 16–36 °C air, at least 86% RH and a validated plate above its calibrated threshold. IRRI's summary describes a range of conducive conditions. The code implements a simplified screening rule for a single disease, not a field-validated forecast for all fungal diseases.

A reading gap over 75 seconds, a reboot, missing required readings or a nonqualifying sample breaks the continuous run. The total wet minutes in the last 24 hours cannot establish continuity. Samples older than three minutes pause the rules. The plate index is a relative 0–100 scale, not an RH percentage. The latest water temperature is compared with air. A difference of 5 °C or more in either direction prompts a probe placement check. That threshold is a troubleshooting suggestion, not a disease predictor. This version has no validated water-temperature coefficient for rice brown spot.

## Existing products used as design references

- [Plantix](https://www.plantix.net/en/) informed the sequence of photo guidance, visible symptoms and a next inspection step. See [rice brown spot](https://plantix.net/en/library/plant-diseases/100064/brown-spot-of-rice/) and [brown planthopper](https://plantix.net/en/library/plant-diseases/600104/brown-planthopper/). The [image register](Photos.md) lists the supplied catalogue thumbnails used for visual comparison. Neither model trains on those screenshots. SKIDO uses its own scanner and refers treatment decisions to a local adviser.
- [METOS FieldClimate disease models](https://metos.global/en/disease-models/) informed the presentation of station readings and sensor requirements alongside a separate weather advisory. SKIDO runs its own transparent pilot rules.
- The scanner sample comes from the existing public SKIDO project. Use it to check the interface.

## A useful field test

From the same locations on several dates, record the time, crop stage, visible water on leaves, tillers inspected and actual insects counted. Photograph healthy and symptomatic plants and log independent diagnoses. Compare inspection results with alerts and missed events. Review false alarms after rain and at night. The templates in `firmware/fieldwork/` are optional research notes. Sensor data flows automatically.
