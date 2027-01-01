# Joslin Joseph · Embedded systems and PCB design

[**Open portfolio ↗**](https://joslin2026.github.io/) · [**View code**](https://github.com/JOSLIN2026/JOSLIN2026.github.io/tree/main) · [Project gallery](https://joslin2026.github.io/#projects) · [SKIDO-TRAP](https://joslin2026.github.io/skido-trap/) · [GitHub profile](https://github.com/JOSLIN2026)

[![Open the interactive portfolio with a 3D circuit board and JJ chip](images/portfolio.webp)](https://joslin2026.github.io/)

Scroll down to lift the chip off the board. Scroll back to fit it in place. Drag the board to turn it, or focus it and use the arrow keys. **Home** resets the rotation. The board is an illustration. The [project galleries](https://joslin2026.github.io/#projects) show the actual builds, rice fields and app.

## Portfolio source

| File | What to edit |
| --- | --- |
| [index.html](index.html) | Introduction, project descriptions, album captions and contact links |
| [portfolio.css](portfolio.css) | Layout, dark and light themes, phone styles and motion preferences |
| [pcb.js](pcb.js) | Board geometry, lighting, scroll position and rotation controls |
| [portfolio.js](portfolio.js) | Navigation, image viewer, swipe gestures and fallback images |
| [images/](images/) | Photos, app screenshot and two pre-rendered PCB views |

To run the site locally, clone the repository, run `python -m http.server 8000` in the root folder and open [localhost](http://localhost:8000/). The portfolio uses a local [Three.js r180 bundle](vendor/three.js) with its MIT notice. It shares the DM Sans font and two field photos with the field app. Keep the `skido-trap/assets/` folder available when previewing it.

## SKIDO-TRAP

![SKIDO-TRAP · ESP32 monitoring for paddy fields](.github/board.svg)

[**Open field app**](https://joslin2026.github.io/skido-trap/) · [Guide](skido-trap/README.md) · [Field app code](skido-trap/)

**SKIDO-TRAP helps rice growers decide when and where to inspect their crop.** A farmer looking across a field can miss insects feeding near the waterline. The station uses temperature and humidity readings from inside the crop to suggest a closer look. The field guide shows where to check in English and Malayalam.

[![Rice growing in a paddy field](skido-trap/assets/paddy.webp)](https://joslin2026.github.io/skido-trap/)

### Try it on a phone

Open the [leaf scanner](https://joslin2026.github.io/skido-trap/#scan) and choose **Try a sample leaf**. Compare the photo with the suggested match, then open the [field guide](https://joslin2026.github.io/skido-trap/#guide) to see what to check on the plant. No sensor hardware is needed for this walkthrough.

Use the [notebook](https://joslin2026.github.io/skido-trap/#notes) for farmer interviews and [survey insights](https://joslin2026.github.io/skido-trap/#insights) to review responses.

### Build the station

| Part | What to explore |
| --- | --- |
| ESP32 node | Check the [wiring](skido-trap/firmware/WIRING.md) and [PlatformIO setup](skido-trap/firmware/README.md) for a DHT20 reading every minute. |
| Laptop station | Follow the [Windows setup](skido-trap/README.md#run-the-full-project-on-windows) to collect samples over Wi-Fi with [FastAPI](skido-trap/backend/main.py) and store them in SQLite. |
| Field checks | Compare the [scouting rules](skido-trap/docs/Field-guide.md) with the [code](skido-trap/backend/risk.py) that decides when to prompt an inspection. |
| Validation | Review the [field trial plan](skido-trap/README.md#verify-the-prompts-in-a-field-trial) and [scanner evaluation](skido-trap/docs/AI.md). |

**Prototype limits.** Sensors measure the environment. A prompt alone cannot confirm insects, and similar-looking leaves can have different causes. Inspect the plants and consult an agricultural adviser if you are unsure. Field trials are still needed to measure false alarms and missed events.

## Repository layout

GitHub Pages serves the browser interface. Live collection runs on your laptop. Open `skido-trap/` in VS Code for the project tasks, [project layout](skido-trap/README.md#project-map) and [test instructions](skido-trap/README.md#verify-a-change).

Keep Wi-Fi credentials, interview backups, private photos, model checkpoints and sensor databases out of Git.
