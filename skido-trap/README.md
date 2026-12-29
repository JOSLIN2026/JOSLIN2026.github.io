# SKIDO-TRAP · My paddy field

[Open the field app](https://joslin2026.github.io/skido-trap/) · [Field conditions](https://joslin2026.github.io/skido-trap/#field) · [Scan a leaf](https://joslin2026.github.io/skido-trap/#scan) · [Notebook survey](https://joslin2026.github.io/skido-trap/#notes) · [Survey insights](https://joslin2026.github.io/skido-trap/#insights) · [Field guide](https://joslin2026.github.io/skido-trap/#guide)

SKIDO-TRAP is a mobile web app for rice growers. It opens with the latest field conditions and a leaf scan button. Choose English or Malayalam in the header. The bottom bar takes you to **Home**, **Field guide** and **Notebook**.

## Use Notebook for farmer interviews

1. Tap **Notebook → Survey → New interview**. Read the consent script before recording answers. Declining exits without creating a record. Do not enter names, phone numbers or precise addresses.
2. Ask about the last rice crop, then the most recent suspected problem. Present the SKIDO idea only in the third section. The form hides incident details when no incident is reported. Questions are optional. To submit, record at least one answer in each of the three sections.
3. A draft saves in this browser while you type. Choose **Save & exit** to pause. Tap the draft in the interview log to resume. Choose **Review → Submit interview** to finish. The Notebook immediately updates its counts for completed interviews, suspected pests or disease, late discovery and interest in a field pilot.
4. Open **Insights** for answer distributions, reported incident costs, possible seasonal rent and a printable report. Each fraction uses the number of people who answered that question. The app excludes drafts, skipped and inapplicable answers. It counts an explicit ₹0 when calculating medians. These are reports from this sample. They cannot verify an infestation, prediction accuracy or actual sales.
5. In **Data**, choose **Back up all interviews** for a private JSON file including drafts. **Export CSV** includes completed interviews and their notes. Keep these files private. Use **Print / PDF** in Insights for a summary without interview notes.

### Bring across your original SKIDO Fieldbook interviews

On the device and browser where you collected the interviews, open the original Fieldbook and choose **Data → Back up all interviews**. In the main app open [Notebook → Data](https://joslin2026.github.io/skido-trap/#backups), choose **Restore a backup**, select the JSON and confirm the count. The app skips IDs already present, including changed copies of the same draft. Finish a draft on its original device before transferring if possible. Keep your backup until you verify the counts.

**Storage is local to the browser profile and site.** The earlier Fieldbook, GitHub Pages, an offline file and the laptop server each have separate storage. The survey uses the Fieldbook v1 key in localStorage. It makes no submission to GitHub or the station database. Anyone using the same browser profile on this site can view the saved answers. Clearing site data can erase them. Use one editing tab, back up after visits and test offline access before leaving network coverage.

## Start with a file

1. Select **Open my readings → Open ESP32 file**. Choose a SKIDO-Home CSV or JSON file. CSV includes more sensor channels on older firmware.
2. Check the source badge and time in IST. **Sample data** means generated examples. **Saved readings** means an export. Live measurements require the laptop station.
3. Select a sensor and a 1, 6 or 24 hour graph. Choose **Home** for the latest values. Tap **View field details** to return to the chart.
4. Choose **Scan a leaf** to photograph a leaf, open an image or try the existing public example. Choose **Save scan** to keep a photo and note. Open **Home → Scan a leaf → Saved scans** to review photos or use **Field log & exports**. Survey totals remain separate from photos and sensor readings.
5. Compare your photo side by side with the closest reference. This happens automatically on the device. Tap either photo to enlarge it, try the other thumbnails or tap the suggested name to read the field guide. Use **Try a sample leaf** to see a worked example. If the scanner finds only visual similarities, it shows a reference without a condition name. If there is no clear match, try a single leaf in daylight. A visual match can be wrong. Ask an adviser before acting.
6. In **Field guide**, search the English or Malayalam names, select pests or diseases, or filter by crop stage. Tap a photo for signs and a field check. Four entries have a second photo. See [photo sources](docs/Photos.md).

The public site reads your export in your browser. Choose **Remember on this device** to reopen it after a reload. **Forget saved copy** removes that copy and keeps the current tab open. **Close file** clears both. Saved notes use this browser's IndexedDB. Browser data can be cleared, so keep your original exports. The guide and interface are cached after the first successful online load on supported browsers.

### Test a week without changing the station

Open **Field conditions** and choose **Open ESP32 file**. A SKIDO-Home CSV with the exact extra column `skido_simulation` set to `1` on every row opens a temporary simulation. Keep the header and marker intact. Mixed flags are rejected. A simulation accepts up to 10,080 rows and 5 MB. Regular imports keep their 5,000-row limit. Avoid importing test data into older local builds that do not recognize the marker.

Use **Replay point (IST)** to jump to the reading before a prompt, the prompt, a reset or the last reading. Air temperature must stay within 22–34 °C, humidity at least 80% and VPD at most 0.60 kPa for 180 elapsed minutes, with 45–75 seconds between samples. This pilot rule suggests a check for brown planthoppers. It cannot establish pest presence. The browser recalculates VPD from air temperature and relative humidity. It leaves uncalibrated rain plate data as raw ADC. Simulation prompts stay on screen and never generate live notifications or writes to the station archive. **Close simulation** restores the previous view.

Select **Match a photo to this file**, then **Choose photo**. An original JPEG with EXIF capture time and a UTC offset can link to the nearest reading in the whole replay, even when the visible chart ends earlier. A positive time difference places the sample after the photograph. The maximum gap is 30 seconds, with ties going to the earlier reading. Missing timestamps and out-of-range photos stay unpaired. The same time comparison works for regular exports opened in the public web app. Pictures and weather readings are separate observations. Verify the field and both device clocks before interpreting them. Run `node tests/replay.mjs` on Node 22+ to check the logic.


## Run the full project on Windows

1. Clone the repository and open its `skido-trap` directory in VS Code.

```sh
git clone https://github.com/JOSLIN2026/JOSLIN2026.github.io.git
cd JOSLIN2026.github.io/skido-trap
code .
```

2. Install Python 3.11 or 3.12 x64 with the Python launcher. Double-click **Start-SKIDO.bat**. Keep the terminal open. The first run installs the station packages. Open [the laptop dashboard](http://127.0.0.1:8000/).
3. An ESP32 already running SKIDO-Home with `/samples` can stay on its current firmware. Put both devices on the same trusted Wi-Fi. Choose **Open my readings**, enter the ESP32 IP from Serial Monitor and select **Connect**. Use **Check-trap.bat** to check fresh samples. The server polls once a minute. Closing the browser does not stop the terminal.
4. The laptop saves readings in `backend/data/skido.sqlite3`. Imported archives and live samples are separate. Choose **Download CSV** for a copy. Stop the station before copying an existing database. Keep a backup before replacing any project folder.
5. On the laptop, **Enable field alerts** is optional on supported browsers. The page must stay open. The scouting rules are experimental reminders to inspect plants. No weather reading or scan confirms disease or insect presence.

For a terminal setup in an activated virtual environment, run the following commands from this folder.

```sh
python -m pip install -r backend/base.txt
python run.py
```

The local station defaults to this laptop only. The optional `python run.py --lan` exposes readings on a trusted network without authentication. Configure the node and import files from the laptop. Camera access usually needs localhost or HTTPS. Use **Choose photo** on a phone over HTTP. Never port-forward this server.

## Project map

| Location | Purpose |
| --- | --- |
| [index.html](index.html), [canopy.js](canopy.js), [canopy.css](canopy.css) | Home, navigation and station screens. Entry files stay at the project root so the published URL stays the same. |
| [frontend](frontend) | ESP32 file reader, illustrated guide content and icons |
| [fieldbook.js](frontend/fieldbook.js) and [fieldbook.css](frontend/fieldbook.css) | The survey, interview log, report and backup screens in Notebook |
| [survey-questions.js](frontend/survey-questions.js) and [survey-data.js](frontend/survey-data.js) | English and Malayalam questions, conditional fields, local storage, backup validation, CSV and summary calculations |
| [scanner.js](scanner.js), [vision.js](vision.js) | Camera, photo selection and on-device analysis |
| [backend](backend) | FastAPI, SQLite schema, sensor collection, checks and optional YOLO inference |
| [firmware](firmware) | PlatformIO project for ESP32 with DHT20 and optional DS18B20 and rain plate |
| [backup](backup) | Optional standalone laptop collector. Start-Backup.bat uses Python's standard library to copy /samples to a separate database and CSV files under Saved. |
| [training](training) and [models](models) | Local YOLOv8 training script, Colab notebook and private checkpoint setup |
| [tests](tests) | Synthetic database, sensor and browser checks |
| [docs](docs) | [Data flow](docs/Data-flow.md), [field checks](docs/Field-checks.md), [weather rules](docs/Field-guide.md) and [notebook details](docs/Notebook.md) |

The ESP32 keeps a rolling log in RAM. Loss of power erases any readings that have not yet been copied. This build does not write to an SD card. A raw plate ADC of zero is a recorded value. Calibrate the plate and verify it against actual leaves before treating it as a leaf wetness sensor.

## Firmware and vision

Open [firmware](firmware) separately in PlatformIO. Copy `include/wifi_config.example.h` to `include/wifi_config.h` inside that folder and edit the copy locally. The default build enables DHT20. For the soil probe and plate, review [wiring](firmware/WIRING.md) and set `PROBE = Soil` and `PLATE = true` in `firmware/include/sensors.h` only for connected hardware. Leave wetness validation disabled until tested. Export readings before a restart or upload.

The field guide contains 14 disease entries, 10 pest entries and a healthy-looking reference. The scanner searches 120 labelled rice leaf photos across six appearances. It works without sending your photo to a server. Only the separate **Check with YOLO** option sends a copy to your own laptop. After a successful online load, try it offline before your next field visit. The photos you select for comparison stay in your browser.

The optional laptop detector looks for one type of mark. Place a trusted private `models/SKIDO-v3-best.pt` in the project and restart **Start-SKIDO.bat**. It installs the detector packages on first use. On macOS or Linux install `backend/requirements.txt` before running `python run.py`. The older `models/best.pt` remains a fallback. Read the [test results and limitations](docs/AI.md) and [model instructions](training/README.md). GitHub Pages runs the static app only. The laptop runs Python, SQLite and the optional YOLO model. Browser storage is separate for each site and device.

## Verify a change

```sh
python -m unittest discover -s tests -v
python -m pip install playwright
python -m playwright install chromium
python tests/browser_check.py
python tests/leaf_check.py
python tests/fieldbook_check.py
```

With Node 22.7 or newer, `node tests/survey-data.mjs` checks survey calculations, duplicate imports and CSV output using synthetic answers.

Run `pio run` from the firmware directory after creating the local configuration. The native log check is `g++ -std=c++17 -Ifirmware/include firmware/tests/log_test.cpp -o log_test && ./log_test` from this directory.

## Privacy and credits

The public repo excludes network credentials, database files, private sensor exports, original datasets, new private photos, private weights and training outputs. The public browser model in `assets/leaf-v1.dat` and its [reference photos](docs/Photos.md) in `assets/leaf-bank-v1.dat` use an openly licensed rice dataset. Check `git status` before sharing. Never put private files inside `assets` or `vendor`.

The two landscape illustrations were created for SKIDO. See [guide credits](docs/Photos.md) and [font and icon licenses](assets/licenses.txt). Guide photos are resized WebP copies with attribution and source links. The public example photos and notebook are retained from the earlier project.
