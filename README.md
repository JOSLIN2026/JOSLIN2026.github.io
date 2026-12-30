# Joslin Joseph · Embedded systems and IoT

This repository hosts my [personal website](https://joslin2026.github.io/) and [SKIDO-TRAP](https://joslin2026.github.io/skido-trap/), a field monitoring project for rice growers in Kerala.

## SKIDO-TRAP

[![Rice growing in a paddy field](skido-trap/assets/paddy.webp)](https://joslin2026.github.io/skido-trap/)

A farmer standing at the edge of a paddy can miss insects near the waterline. SKIDO-TRAP uses readings from inside the crop to suggest **when to inspect the plants**. An English and Malayalam field guide shows **where to look**. A farmer can also compare a leaf photo with reference images and record what they saw.

| I want to… | Start here |
| --- | --- |
| Try the app without hardware | [Open the field app](https://joslin2026.github.io/skido-trap/) or [try the leaf scanner](https://joslin2026.github.io/skido-trap/#scan) |
| Explore examples of pests and diseases | [Open the illustrated field guide](https://joslin2026.github.io/skido-trap/#guide) |
| Interview farmers and review responses | [Notebook](https://joslin2026.github.io/skido-trap/#notes) and [survey insights](https://joslin2026.github.io/skido-trap/#insights) |
| Set up an ESP32 node | [Wiring and PlatformIO instructions](skido-trap/firmware/README.md) |
| Collect live readings in SQLite | [Start the Python station](skido-trap/README.md#run-the-full-project-on-windows) |
| Understand the evidence and limitations | [Scouting rules](skido-trap/docs/Field-guide.md) and [scanner evaluation](skido-trap/docs/AI.md) |

**Prototype status.** The app suggests field checks. Confirm pests by inspecting the crop and ask an agricultural adviser about uncertain symptoms. Field trials are still needed to measure missed events and false alarms.

## Working in this repository

The portfolio starts at [index.html](index.html). The field app, FastAPI server, firmware and tests live in [skido-trap/](skido-trap/). Open that folder in VS Code to use the included tasks.

GitHub Pages serves the browser app. The live station runs on your laptop. Keep Wi-Fi credentials, interview backups, private photos, model checkpoints and sensor databases out of the repository.

**[Read the full SKIDO-TRAP guide](skido-trap/README.md)**
