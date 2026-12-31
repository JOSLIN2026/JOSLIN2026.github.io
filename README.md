![SKIDO-TRAP · ESP32 monitoring for paddy fields](.github/board.svg)

[**Field app**](https://joslin2026.github.io/skido-trap/) · [Guide](skido-trap/README.md) · [Portfolio](https://joslin2026.github.io/) · [Profile](https://github.com/JOSLIN2026)

**SKIDO-TRAP helps rice growers decide when and where to inspect their crop.** A farmer looking across a field can miss insects feeding near the waterline. The station uses temperature and humidity readings from inside the crop to suggest a closer look. The field guide shows where to check in English and Malayalam.

[![Rice growing in a paddy field](skido-trap/assets/paddy.webp)](https://joslin2026.github.io/skido-trap/)

## Try it on a phone

Open the [leaf scanner](https://joslin2026.github.io/skido-trap/#scan) and choose **Try a sample leaf**. Compare the photo with the suggested match, then open the [field guide](https://joslin2026.github.io/skido-trap/#guide) to see what to check on the plant. No sensor hardware is needed for this walkthrough.

Use the [notebook](https://joslin2026.github.io/skido-trap/#notes) for farmer interviews and [survey insights](https://joslin2026.github.io/skido-trap/#insights) to review responses.

## Build the station

| Part | What to explore |
| --- | --- |
| ESP32 node | Check the [wiring](skido-trap/firmware/WIRING.md) and [PlatformIO setup](skido-trap/firmware/README.md) for a DHT20 reading every minute. |
| Laptop station | Follow the [Windows setup](skido-trap/README.md#run-the-full-project-on-windows) to collect samples over Wi-Fi with [FastAPI](skido-trap/backend/main.py) and store them in SQLite. |
| Field checks | Compare the [scouting rules](skido-trap/docs/Field-guide.md) with the [code](skido-trap/backend/risk.py) that decides when to prompt an inspection. |
| Validation | Review the [field trial plan](skido-trap/README.md#verify-the-prompts-in-a-field-trial) and [scanner evaluation](skido-trap/docs/AI.md). |

**Prototype limits.** Sensors measure the environment. A prompt alone cannot confirm insects, and similar-looking leaves can have different causes. Inspect the plants and consult an agricultural adviser if you are unsure. Field trials are still needed to measure false alarms and missed events.

## Repository layout

The [portfolio homepage](index.html) and the [field app source](skido-trap/) share this repository. GitHub Pages serves the browser interface. Live collection runs on your laptop. Open `skido-trap/` in VS Code for the project tasks, [project layout](skido-trap/README.md#project-map) and [test instructions](skido-trap/README.md#verify-a-change).

Keep Wi-Fi credentials, interview backups, private photos, model checkpoints and sensor databases out of Git.
