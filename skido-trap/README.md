# SKIDO-TRAP

**An English and Malayalam field monitor, leaf scanner and survey notebook for rice growers.**

[Open the app](https://joslin2026.github.io/skido-trap/) · [Field conditions](https://joslin2026.github.io/skido-trap/#field) · [Scan a leaf](https://joslin2026.github.io/skido-trap/#scan) · [Field guide](https://joslin2026.github.io/skido-trap/#guide) · [Notebook](https://joslin2026.github.io/skido-trap/#notes)

[![Rice plants in a paddy field](assets/paddy.webp)](https://joslin2026.github.io/skido-trap/)

SKIDO-TRAP helps a farmer decide when to take a closer look at the crop. An ESP32 measures conditions among the plants. When those conditions persist, the laptop can prompt an inspection. For example, a brown planthopper prompt asks the farmer to part the stems and look just above the waterline.

**Treat a prompt as a request to inspect the crop.** The sensor measures the environment. Inspect the plants to confirm whether insects are present. The scanner finds visually similar leaves, and the survey records what farmers report. These are different kinds of evidence. The prototype still needs independent field validation.

## Choose how to start

| Goal | What you need | Where to begin |
| --- | --- | --- |
| Explore the guide, scanner or survey | A phone or computer with a browser | [Try the app](#try-the-app-without-hardware) |
| View a sensor export | A SKIDO-Home CSV or JSON file | [Open a file](#start-with-a-file) |
| Read sensors directly over Wi-Fi | Classic ESP32 DevKit and DHT20 | [Set up the node](#set-up-the-esp32) |
| Save live readings and receive prompts | Node, laptop and Python 3.11 or 3.12 | [Start the station](#run-the-full-project-on-windows) |
| Check alert timing without a node | Browser and a marked test CSV | [Replay a simulation](#test-a-week-without-changing-the-station) |
| Work on the code | Git, VS Code and the tools for your part | [Project map](#project-map) and [tests](#verify-a-change) |

[Data storage](#where-the-data-lives) · [Scouting rules](#scouting-rules) · [Photo matching](#leaf-scanner-and-photo-timing) · [Interviews](#use-notebook-for-farmer-interviews) · [Field trials](#verify-the-prompts-in-a-field-trial) · [Troubleshooting](#troubleshooting) · [API](#local-api)

## Try the app without hardware

1. Open [Home](https://joslin2026.github.io/skido-trap/). Use the header to switch between English and മലയാളം. **Sample data** shows how the interface works. Check the source and time before interpreting a value.
2. Choose **Scan a leaf → Try a sample leaf**. Compare the two images, enlarge either one and open the suggested guide entry. For your own photo, fill the frame with one leaf in daylight.
3. In **Field guide**, search in either language or filter by crop stage. The guide contains 14 disease topics, 10 pest topics and one healthy-looking example.
4. Open **Notebook** to conduct a survey. Photos live under **Scan a leaf → Saved scans**. The two collections stay separate.

On supported browsers, open the site online first so it can cache the interface and comparison model. Test the scanner and guide offline before a field visit. Browser storage can be cleared. Keep original files and make backups.

## How a reading reaches the farmer

```mermaid
flowchart TD
    A["DHT20 and optional sensors"] --> B["ESP32 · one sample per minute"]
    B --> C["Device dashboard and RAM buffer"]
    B --> D["LittleFS raw backup when available"]
    C -->|GET /samples| E["FastAPI on the laptop"]
    C -->|Download CSV or JSON| F["Browser file viewer"]
    E --> G[("SQLite on the laptop")]
    G --> H["Live dashboard and scouting rules"]
    H -->|Prompt| I["Farmer checks the crop"]
    I --> J["Compare a photo or record an observation"]
    F -->|Match capture time| J
```

The laptop **pulls** readings from one ESP32 about once a minute. The node can also run on its own. The public site opens exports locally and has no connection to your laptop database.

### Where the data lives

| Location | What it holds | What happens if power or Wi-Fi fails |
| --- | --- | --- |
| ESP32 RAM | Latest 2,880 sampling attempts, about 48 hours at one per minute | Sampling continues without Wi-Fi. A restart clears RAM. Older rows roll off when full. |
| ESP32 internal flash | Current firmware attempts to save raw rows to LittleFS. No microSD card is required. | It can reload raw values after a reboot, but the original boot ID and wall time are absent. See [recovery limits](firmware/README.md#flash-backup-and-restarts). |
| Laptop SQLite | `backend/data/skido.sqlite3` stores sessions, readings, settings and alerts | Committed rows remain on disk. If the node stays powered, reconnecting can recover rows still in the buffer. |
| Browser | Interview drafts and responses in localStorage, saved observations in IndexedDB and optionally a remembered export | Storage belongs to that site, device and browser profile. Clearing site data can remove it. |

**Example.** If the laptop sleeps for ten hours while the ESP32 keeps sampling, about 600 attempts fit in RAM. The server can catch up when it reconnects. If the node itself loses power, it takes no measurements during the outage. A recovered flash log cannot supply the missing minutes.

## Set up the ESP32

Start with the DHT20 alone. Use [the wiring guide](firmware/WIRING.md) for the exact connections and components. Configure the optional channels in [sensors.h](firmware/include/sensors.h) only after connecting the hardware.

| Part | Classic ESP32 connection | Default and purpose |
| --- | --- | --- |
| DHT20 | 3V3, GND, SDA on GPIO21, SCL on GPIO22 | Enabled. Air temperature and relative humidity over I²C at `0x38`. |
| DS18B20 | GPIO4 with a 4.7 kΩ pull-up to 3V3 | `PROBE = Off`. Choose `Soil` or `Water` to match the physical placement. |
| Rain plate module | Analog output through the [divider and filter](firmware/WIRING.md) to GPIO34 | `PLATE = false`. Start with raw ADC counts. Zero is a possible reading. |
| Optional load switch | GPIO25 to the switch enable input | `SWITCH_POWER = false`. The GPIO controls the switch. The module needs its own supply connection. |

1. Open [firmware/](firmware/) as a PlatformIO project. Copy [wifi_config.example.h](firmware/include/wifi_config.example.h) to `firmware/include/wifi_config.h`. Edit the copy with your private 2.4 GHz Wi-Fi details.
2. Build and upload using PlatformIO. Open Serial Monitor at **115200 baud**. Save existing data before any upload or reset.
3. Open the printed HTTP address on the same network. Check that the timestamp advances and both DHT20 values are present. The node dashboard works independently of Python.
4. Download the dashboard CSV. Then follow the [firmware guide](firmware/README.md) to add the probe or calibrate the plate.

## Run the full project on Windows

The live station needs Python 3.11 or 3.12 x64. The default station runs without PyTorch, a private model or a cloud account.

```sh
git clone https://github.com/JOSLIN2026/JOSLIN2026.github.io.git
cd JOSLIN2026.github.io/skido-trap
code .
```

If `code` is unavailable, use **File → Open Folder** in VS Code and select `skido-trap`.

1. Double-click [Start-SKIDO.bat](Start-SKIDO.bat). It creates `.venv` and installs the station dependencies on first launch. Keep the terminal running.
2. Open [Field conditions on this laptop](http://127.0.0.1:8000/#field). In **ESP32 Wi-Fi address**, enter the private IPv4 address from Serial Monitor and choose **Connect**.
3. Run [Check-trap.bat](Check-trap.bat) while the station runs on port 8000. Allow up to three minutes. A pass means the database has two fresh readings from the same boot, 45–75 seconds apart. Check accuracy separately against a reference instrument.
4. To receive browser notifications, choose **Enable field alerts** on a supported browser, grant permission and keep the live page open. Collection continues with the terminal running even if you close the tab. Alerts require an active page and are best effort.

### Terminal setup on macOS or Linux

Run these commands from `skido-trap/` using Python 3.11 or 3.12.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/base.txt
python run.py
```

The launcher opens [the dashboard](http://127.0.0.1:8000/). Use `python run.py --no-browser` to skip opening a tab or `python run.py --port 8001` if the default port is occupied. Stop the server with **Ctrl+C**.

For phone access, `python run.py --lan` makes the station available on your network without login. Use only a trusted network and keep it off the public internet. On the phone, open the laptop’s local IP on port 8000. Use the laptop itself to connect a node or import an archive. Use **Choose photo** if camera access is unavailable over HTTP.

### Back up the station

- Use **Download CSV** for the selected live or historical records. To copy the full database, stop the server and copy the entire `backend/data/` directory, including any SQLite sidecar files.
- The optional [standalone collector](backup/Start-Backup.bat) saves a separate database and per-boot CSVs in `backup/Saved/`. It does not merge these into the main dashboard.
- Keep the ESP32 address stable. The database uses the node address, boot ID and uptime to recognise repeat samples. Changing the IP can change the visible history. Use separate databases for different nodes.

## Start with a file

On the **ESP32 dashboard**, use **Download CSV** or **Save for SKIDO (.json)**. On [Field conditions](https://joslin2026.github.io/skido-trap/#field), choose **Open ESP32 file** and check the source badge. Use the 1, 6 or 24 hour view to examine a sensor.

| Input | What the app does |
| --- | --- |
| Dashboard CSV | Includes sensor status, the configured probe and plate fields. Prefer it for a water probe. |
| Dashboard JSON | Contains valid air and humidity pairs with timestamps and optional soil or wetness fields. |
| Ordinary file on GitHub Pages | Opens in the browser. **Remember on this device** keeps a copy. **Forget saved copy** removes that copy. **Close file** clears the current file too. |
| Ordinary file on the laptop station | Imports to a separate SQLite archive. **Show station** returns to the live view. An archive cannot send live alerts. |
| Raw device `/flash.csv` or `/samples` response | These are diagnostic formats. The file picker expects a timestamped dashboard export. |

Regular imports accept up to 5,000 rows and 5,000,000 bytes. The station also limits the parsed history request to 2 MiB. Keep the time zone in each timestamp. Files use UTC or an explicit offset. The field app displays India time. Check the laptop and phone clocks before comparing records.

## Scouting rules

Vapour pressure deficit (VPD) describes how much more moisture the air could hold at its current temperature. SKIDO calculates it from the DHT20 readings. A lower VPD means the air is closer to saturation.

With air temperature `T` in °C and relative humidity `RH` in percent, the app calculates

```text
VPD (kPa) = 0.6108 × exp(17.27 × T / (T + 237.3)) × (1 − RH / 100)
```

| Pilot check | Conditions that must hold together | When to inspect |
| --- | --- | --- |
| Brown planthopper | Air 22–34 °C, relative humidity ≥ 80% and VPD ≤ 0.60 kPa | After **180 continuous minutes**, examine the bases of several rice tillers just above the water. |
| Rice brown spot | Air 16–36 °C, relative humidity ≥ 86% and a validated wet reading at every sample | After **480 continuous minutes**, check leaves for oval brown marks and photograph any changes. |

- The timer uses elapsed time. With exactly one reading per minute, 181 qualifying readings span 180 minutes.
- Samples must be 45–75 seconds apart. A gap outside that range, a different boot ID, missing required data or a reading outside the limits breaks the run. Live data older than three minutes puts the checks on hold.
- Brown spot stays **Waiting** without validated wetness. A daily wet-hour total cannot prove an unbroken wet period. Water temperature provides context only. Soil temperature belongs in its own field.
- The station checks the latest interval when it syncs. A prompt that began and ended while the laptop was offline may never appear in its alert history.

These thresholds are experimental. The app can show an inspection prompt even when no pests are present. See the [rule rationale and agronomy references](docs/Field-guide.md), [Python implementation](backend/risk.py) and [browser implementation](frontend/readings.js). Do not choose a treatment based on a prompt or photo match alone.

### Test a week without changing the station

Use a **marked simulation CSV** to test the interface without adding readings to the station database or sending live notifications. The current reader accepts up to 10,080 rows, enough for seven days at one-minute intervals, subject to the same file size limit. Every row must have `skido_simulation` set to `1`. Do not remove the marker or use older builds for this exercise.

<details>
<summary>Generate a short test file and watch the three-hour threshold</summary>

Save this example as `demo.py` in a temporary folder and run `python demo.py` there. It uses only the Python standard library and creates a new file. All values are synthetic.

```python
import csv
from datetime import datetime, timedelta, timezone

start = datetime(2026, 1, 1, tzinfo=timezone.utc)
with open("skido-demo.csv", "x", encoding="utf-8", newline="") as output:
    writer = csv.writer(output)
    writer.writerow(["time_utc", "air_c", "humidity_pct", "probe_mode",
                     "probe_c", "skido_simulation"])
    for minute in range(182):
        stamp = start + timedelta(minutes=minute)
        humidity = 88 if minute <= 180 else 60
        writer.writerow([stamp.isoformat(), 26, humidity, "off", "", 1])
```

In [Field conditions](https://joslin2026.github.io/skido-trap/#field), open `skido-demo.csv` and confirm the **Simulation** label. The view starts at the last reading. Use **Replay point (IST)** to compare these three moments.

| India time | Expected result |
| --- | --- |
| 08:29 | Monitor, 179 elapsed minutes |
| 08:30 | Inspect tiller bases, 180 elapsed minutes |
| 08:31 | Monitor, timer reset after humidity dropped |

Choose **Close simulation** to return to the previous view. This exercise checks the software logic. It cannot measure field accuracy.

</details>

## Leaf scanner and photo timing

### Compare a leaf

The [browser scanner](https://joslin2026.github.io/skido-trap/#scan) runs MobileNetV3 Small on your device. It compares the photo with **120 reference images** across six appearances. These cover bacterial leaf blight, brown spot, leaf blast, leaf scald, narrow brown leaf spot and healthy-looking leaves.

The scanner can show a named reference, an unnamed visual match or a request for a clearer photo. Tap the thumbnails to compare alternatives, or **Check a spot** to inspect a mark. The full field guide covers more topics than the model. An image match cannot rule out other problems.

### Link a photograph to a reading

Open a timestamped export in the public app and go to **Scan a leaf**. In a simulation, select **Match a photo to this file**. Use **Choose photo** and select an original JPEG.

- The reader looks for the original EXIF capture time and UTC offset. It will not guess from the upload time. A screenshot or a forwarded copy may lack those fields.
- The nearest reading must be within 30 seconds. Ties go to the earlier reading. A positive difference means the sensor reading came after the photo.
- The replay searches the full file, even if the selected chart ends earlier. Check the plot and device clocks yourself. A matching time does not establish that both observations came from the same place.

The timestamp provides context. It does not change the visual ranking. See [replay.js](frontend/replay.js) and [compare.js](frontend/compare.js).

### Optional laptop detector

The separate YOLOv8n experiment draws boxes around possible brown marks. Its single class is `Brownspot`. The 200 original photographs were reviewed for this experiment. Only 47 contributed training, validation or test crops. The browser classifier uses a separate open dataset.

| Recorded evaluation | Result | What it measures |
| --- | --- | --- |
| Browser classifier | 88 correct top choices out of 128 held-out images | Six-class test on the Bangladesh collection, before the photo quality and reference checks |
| Laptop detector V3 | 2 of 8 labelled marks found, 6 extra boxes across 13 test crops | Small private crop test using the documented dashboard settings |

These tests answer different questions. Neither establishes accuracy in Kerala paddy fields. See [evaluation methods and limitations](docs/AI.md).

To try the detector, place a trusted checkpoint at `models/SKIDO-v3-best.pt` and restart **Start-SKIDO.bat**. For manual setup, install `backend/requirements.txt` in the station environment. The older `models/best.pt` is a fallback. **Check with YOLO** sends the selected photo to the laptop for processing. The repository excludes private weights and the original field dataset. See [model setup](models/README.md) and [training instructions](training/README.md).

## Use Notebook for farmer interviews

1. Open [Notebook](https://joslin2026.github.io/skido-trap/#notes) and choose **Survey → New interview**. Read the consent prompt. Declining exits without a record. Avoid names, phone numbers and exact addresses.
2. Ask about the last crop and any suspected incident before describing the product. Irrelevant follow-up questions stay hidden. Answer at least one applicable question in each of the three sections.
3. Use **Save & exit** to pause. Resume from the interview log, then choose **Review → Submit interview**. The summary updates in this browser.
4. Open [Insights](https://joslin2026.github.io/skido-trap/#insights) for response counts, reported costs, interest in a trial and possible seasonal rent. Each question uses its own answered count. Drafts and skipped answers are excluded. An explicit ₹0 counts toward the median.
5. In [Data](https://joslin2026.github.io/skido-trap/#backups), **Back up all interviews** includes drafts in JSON. **Export CSV** contains completed interviews and notes. **Print / PDF** in Insights creates a summary without those notes.

### Bring across your original SKIDO Fieldbook interviews

Back up the original Fieldbook on the device where you entered the responses. On the destination, choose **Data → Restore a backup**, select the JSON and confirm the count. Restore skips existing IDs, including edited copies of the same draft. Finish drafts on the original device when possible.

The survey uses the `skido-fieldbook.v1` browser storage key. It does not upload interviews to GitHub or SQLite. A different browser profile, device or site address can show an empty Notebook. Anyone with access to the same browser profile can view the answers. Use one editing tab and store backups privately.

**Saved scans** are under **Scan a leaf → Saved scans → Field log & exports**. The [original field log](docs/Notebook.md) keeps observations separately from interviews. Survey answers describe what respondents reported. They cannot confirm sales or infestations.

## Verify the prompts in a field trial

Keep inspecting at scheduled times even when the app is quiet. Otherwise you cannot tell when it missed an event.

1. Copy [visits.example.csv](firmware/fieldwork/visits.example.csv) to `firmware/fieldwork/visits.csv`. Keep the example and the real records separate.
2. For each visit, record the field, node IP and timestamp with its offset, such as `2026-12-16T07:30:00+05:30`. Record actual tillers checked, insect counts and observed wetness. Use `yes`, `no` or `unknown` for independent confirmations.
3. From the project directory, run `python field_check.py`. It compares the observations with live station history at each visit. It excludes imported archives and leaves missing confirmations or unavailable checks unscored.

Review both **prompt only** and **seen only** cases. They help identify unnecessary inspections and missed observations. See the [field protocol](docs/Field-checks.md) for the report definitions.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| `127.0.0.1` refused the connection | Start the laptop server and leave its terminal open. On a phone, that address refers to the phone. |
| No **Connect** button | Use the laptop station instead of GitHub Pages. Close any active simulation. |
| The board opens but the laptop cannot sync | Check the printed IP, then open `/samples` on that device. After a reboot, check for mixed uptime sequences before assuming a Wi-Fi fault. |
| Soil temperature looks stuck | Verify `PROBE = Soil`, the GPIO4 pull-up and a new sample timestamp. Compare several one-minute readings on the node itself. |
| Plate shows zero or no wetness percentage | A raw zero and a missing value are different. Measure dry and wet responses before setting calibration endpoints. |
| A valid-looking photo has no paired reading | Check EXIF time and offset, the selected file and the 30-second tolerance. The laptop’s live view is separate from the public file viewer. |
| No browser alert | Check freshness, permissions, the uninterrupted duration and whether the live page is open. A file or replay cannot generate a live alert. |

## Project map

| Part | Files to read first |
| --- | --- |
| Home, navigation and charts | [index.html](index.html), [canopy.js](canopy.js), [canopy.css](canopy.css) |
| File parsing and time matching | [readings.js](frontend/readings.js), [replay.js](frontend/replay.js) |
| Guide and scanning | [rice-guide.js](frontend/rice-guide.js), [scanner.js](scanner.js), [compare.js](frontend/compare.js), [vision.js](vision.js) |
| Survey and calculations | [fieldbook.js](frontend/fieldbook.js), [questions](frontend/survey-questions.js), [survey-data.js](frontend/survey-data.js) |
| Laptop station | [FastAPI routes](backend/main.py), [node decoder](backend/device.py), [storage](backend/store.py), [schema](backend/schema.sql), [rules](backend/risk.py) |
| Hardware and backup | [ESP32 firmware](firmware/src/main.cpp), [rolling log](firmware/include/ReadingLog.h), [laptop collector](backup/backup.py) |
| Offline files and checks | [service worker](sw.js), [tests](tests/), [VS Code tasks](.vscode/tasks.json) |

### Local API

Run the station and open [interactive API docs](http://127.0.0.1:8000/docs). These are the laptop endpoints. The ESP32 exposes its [own routes](firmware/README.md#device-endpoints).

| Request | Purpose |
| --- | --- |
| `POST /api/connect` | From the laptop, send a private IPv4 address such as `{"address":"192.168.1.42"}` to start polling. |
| `GET /api/dashboard` | Read the latest sample, history points, settings, prompts and alerts. |
| `POST /api/history` | Import a parsed list of timestamped rows from the laptop. The app handles CSV conversion. |
| `GET /api/readings.csv` | Export the active node’s history. Add `?history=true` here or on the dashboard endpoint for the imported archive. |
| `POST /api/scan` | Optional laptop inference. Send one JPEG, PNG or WebP as multipart field `file`, up to 12 MiB and 20 megapixels. |

For the compact seven-field sensor row, UTC conversion and database keys, see [Data flow](docs/Data-flow.md).

## Verify a change

From `skido-trap/`, use the station Python environment for unit tests and Node.js 22.7 or newer for the JavaScript checks. These use test data and do not require a connected ESP32.

```sh
python -m unittest discover -s tests -v
node tests/replay.mjs
node tests/survey-data.mjs
```

For the browser workflows, install Playwright and Chromium in the same Python environment.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_check.py
python tests/leaf_check.py
python tests/fieldbook_check.py
```

In VS Code, open **Terminal → Run Task** to start SKIDO, test the database and sensors, or build the ESP32 firmware. The [firmware checks](firmware/README.md#files-and-checks) cover the rolling log and PlatformIO build. Software tests cannot verify sensor placement, physical calibration or pest forecasting accuracy.

## Privacy and credits

Review `git status` before pushing. Keep credentials, compiled firmware containing Wi-Fi settings, local databases, interview exports, private field photos, training runs and private checkpoints off GitHub. The station serves files from `assets/` and `vendor/`. Never use those directories for private files.

The built-in browser weights and reference bank come from an openly licensed rice image collection. The guide uses separate credited photos. See [photo sources and licences](docs/Photos.md), [model details](docs/AI.md), [fonts and icons](assets/licenses.txt) and [vendor licence](vendor/LICENSE.txt).
