# SKIDO-TRAP

## Canopy dashboard

The site opens an English and Malayalam sensor dashboard. Choose a SKIDO-Home JSON or CSV export to view temperature, humidity, calculated VPD and available probe readings. Sensor exports stay in memory on this page. Reload to clear. The guides explain where to check for brown planthoppers and brown spots. The scouting rules are experimental. Consult a local expert to confirm a cause.

[canopy.js](canopy.js) handles charts, file reading and the field guide. [canopy.css](canopy.css) styles the dashboard. [notebook.html](notebook.html) keeps the original scanner, samples, notes and regional reports. Saved notebook entries stay in browser storage. Live polling, the private YOLO detector and SQL storage run separately on the owner’s laptop.

## Field notebook

SKIDO-TRAP is an English and Malayalam field notebook for paddy farmers and Krishi Bhavan teams. A farmer can photograph a leaf, inspect a dark mark, save a scouting note and use field sensor readings to decide when to inspect the crop.

[Open the field app](https://joslin2026.github.io/skido-trap/) · [Try the scanner](https://joslin2026.github.io/skido-trap/#scan)

## Follow one leaf through the app

1. Open **Scan crop**. Select **Try a field photo**, **Choose photo** or **Open camera**. The app checks the picture automatically.
2. If you can see a small dot, select **Check a spot** and tap it. The app circles the point, enlarges the surrounding area and gives a second result for that location.
3. Select **Add to field log**. Choose or create your field, review the photo, add what you saw and save the note. You can reopen it from **Field log**.

For example, on one of our test photos, the whole-photo scan said “Dark spots are unclear.” Tapping the visible dot on that same leaf returned “Possible dark leaf spot at the selected point.” This is a visible symptom. A field diagnosis, such as brown spot disease confirmed by a Krishi Bhavan officer, belongs in the note for the particular leaf examined.

## What is inside the app?

| Part | What you can do | How it works |
| --- | --- | --- |
| Overview | Switch between the sample Tholur field and your own fields. Inspect 24-hour or 7-day trends and listen to the advisory in Malayalam. | The sample readings are generated for the demo. Your own dashboard reads the latest saved measurements. |
| Scan crop | Photograph a paddy leaf, check the whole image or tap a mark. | JavaScript reads pixels on the device. The built-in scanner works as soon as the app loads. |
| Field log | Save a photo, symptoms or notes. Import readings from an ESP32. | IndexedDB, the browser’s local database, keeps each entry with its field on that device. Clearing site data removes those records. |
| Regional view | See counts of fields by scouting priority in each panchayat. | Devices exchange summary JSON files. A report includes panchayat, district, counts, a random installation ID and export time. Photos, field names and notes stay on the device. A newer report from the same installation replaces the earlier one. Reports expire after 24 hours. Recording a field on two devices counts it twice. |
| Offline use | Reopen the app in the field after the footer shows **Available offline on this device**. | A service worker caches the interface, scanner, sample images and Malayalam audio. |

## How we built the leaf scanner

**Preparing the examples.** We used Roboflow to organise and label paddy photos. Version 2 of the private spot dataset contains 47 photos. The labels are `visible_dark_leaf_spots` and `closer_photo_needed`. We set aside 28 photos for training, 7 for validation and 12 for testing. A second set of annotations supplied five hand-drawn outlines of elongated marks on three photos.

**Turning examples into code.** The earlier whole-photo model learned from seven measurements per image, including the strength and number of contrasting spots. It uses a support vector machine (SVM), which compares those measurements with examples learned during training. For the newer spot check, we fitted a logistic regression model in Python using scikit-learn. It combines 15 measurements of a small area, such as how brown and dark the centre is relative to the green tissue around it. We copied the learned numbers into JavaScript. New scans run on the phone using those numbers. Adding photos to Roboflow alone does not update the published scanner.

**What happens when you choose a photo**

```mermaid
flowchart TD
    A["Choose or take a photo"] --> B["Read its pixels on a canvas"]
    B --> C{"Enough leaf detail?"}
    C -->|No| D["Ask for a closer photo"]
    C -->|Yes| E["Check for dark spots and elongated marks"]
    E --> F["Show the whole-photo result"]
    A --> G["Choose Check a spot and tap a mark"]
    G --> H["Score that area and show an enlarged crop"]
```

- **Whole-photo result.** The built-in path makes a working copy up to 720 pixels on its longest side. It checks whether a leaf shows enough detail, then looks for groups of darker, browner pixels surrounded by greener leaf tissue. Strong or weak local evidence can settle the result directly. For intermediate cases, the SVM helps decide whether to suggest possible dark spots or ask for a clearer view.
- **Numbered boxes.** A separate check compares narrow shapes with the five outlined examples and can show up to three possible elongated marks. The numbers identify places to inspect. They do not count insects.
- **Check a spot.** Tapping narrows the search to a small area near your finger. The scanner scores that area and shows an enlarged crop even when the result is unclear.
- **What we tested.** The automatic result agreed with the visible-symptom labels on **8 of 12** photos kept out of training. On the five newest test photos, the automatic scan missed both spotted leaves. With a person tapping a location, it caught one of those two and left the three unclear examples unflagged. These tests measure agreement on visible marks. Identifying a pest species or diagnosing brown spot disease would require separately verified labels and testing.

### Optional model for other classes

If you have a compatible, separately trained model, open **Optional trained model → Configure model**. Select its TensorFlow.js graph `model.json` and all `.bin` files, supply the labels in training order and choose the box-coordinate format. The app verifies the input and outputs before saving the model on that device. After installation, automatic photo analysis uses this model. **Check a spot** continues to use the built-in spot checker.

The supported export is a YOLOv8 segmentation graph with square RGB input `[1,H,W,3]` scaled to 0–1, predictions shaped `[1,4+classes+maskChannels,anchors]`, and mask prototypes shaped `[1,maskHeight,maskWidth,maskChannels]`. The app accepts normalised or input-pixel boxes, filters detections at confidence 0.40, suppresses overlapping detections of the same class at IoU 0.45 and draws the remaining masks.

## How the ESP32 contributes

The photo result uses image pixels. The field advisory uses recent measurements. For example, a fresh reading of **92% relative humidity and 11 wet hours** produces **Inspect the field today**, even if nobody has taken a photo. The farmer can then inspect the field and save what they find. A humidity reading cannot identify which insect is present.

The app records air temperature, relative humidity, hours of leaf wetness in the previous 24 hours, and soil temperature. The current priority rule uses humidity and wetness. Here is how it evaluates a reading, in order.

| Condition | Priority |
| --- | --- |
| No reading, reading older than 24 hours, or wetness missing | Unknown |
| Humidity at least 90% **and** at least 10 wet hours | Inspect |
| Humidity at least 85% **or** at least 6 wet hours | Watch |
| Any other valid recent reading | Routine |

These are prototype scouting thresholds that still need local field validation. A multi-day outbreak forecast would require field validation of its own. [TNAU field reference for rice blast](https://agritech.tnau.ac.in/crop_protection/rice_diseases/rice_1.html)

**Getting a reading into the app.** In **Field log**, open **Import sensor data**. A JSON file can hold one reading or an array of up to 5,000. Use °C for `air` and `soil`, percent for `humidity` and hours for `wet`. Use `null` for unavailable wetness or soil temperature. File timestamps need a timezone. Reimporting a field and timestamp updates its reading.

```json
{"time":"2026-12-01T07:30:00+05:30","air":27.4,"humidity":87,"wet":7.5,"soil":25.2}
```

**Using a physical node.** The Arduino C++ sketch reads an AHT20 on SDA21/SCL22, a DS18B20 on GPIO4 and an analog wetness grid on GPIO34. Calibrate the grid threshold for your sensor. A desktop browser with Web Serial can request a reading over USB at 115200 baud. The computer timestamps an undated USB snapshot. The sketch samples wetness once a minute and supplies the wet-hour total after a continuous 24-hour window. Physical testing with the actual node is still needed. Solar operation needs power scheduling and durable history. An ESP-NOW deployment needs a gateway to relay readings to the browser. [Open the ESP32 sketch](hardware/CanopyUSB/CanopyUSB.ino)

## Read the code in this order

| Start here | What to look for |
| --- | --- |
| [notebook.html](notebook.html) and [styles.css](styles.css) | HTML sets up the page and loads the app. CSS controls the layout on a phone or computer. |
| [app.js](app.js) | Start at `boot()`, then `render()`. The URL selects the screen. The file also connects sensor imports, notes and the field log. |
| [scanner.js](scanner.js) | Follow `acceptPhoto()` → `analyse()` for an automatic scan, or `checkPoint()` after a tap. |
| [vision.js](vision.js) | `runVision()` selects the built-in scanner or a custom model installed on the device. Only the custom path loads TensorFlow.js. |
| [leaf-marks.js](leaf-marks.js) | `scanLeafMarks()` reads the canvas, checks leaf detail and assembles the result. `assessLeafPhoto()` finds possible elongated marks. |
| [paddy-spots.js](paddy-spots.js) and [selected-spot.js](selected-spot.js) | `visiblePaddySpots()` makes the whole-photo decision. `spotEvidence()` scores small areas. `inspectSelectedSpot()` checks the point the farmer tapped. |
| [data.js](data.js) and [sw.js](sw.js) | `risk()` converts a reading to a scouting priority. `save()` and `readAll()` handle field records. The service worker caches files for offline use. |

## Run it locally

Run this command from the repository root.

```sh
python -m http.server 8000
```

Open [the local app](http://localhost:8000/skido-trap/). Python serves the files for this local preview. On GitHub Pages the published app runs as static HTML, CSS and JavaScript. Camera, offline installation and USB features need HTTPS or localhost and browser support. When changing cached app assets, increment the cache version in `sw.js`.

The [browser checks](tests/browser_check.py) exercise scanning, saving notes, sensor import and offline behaviour. They use Python and Playwright. The bundled TensorFlow.js 4.22.0 runtime uses the [Apache 2.0 licence](vendor/LICENSE.txt). The illustrative field photograph was generated for the project. The dated demo photos are field observations. The four offline Malayalam advisory clips were synthesised using eSpeak.

