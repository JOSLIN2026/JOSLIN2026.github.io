# SKIDO-TRAP

[Open the field app](https://joslin2026.github.io/skido-trap/)

An English and Malayalam field notebook for Kerala paddy farmers and Krishi Bhavan teams. The sample Tholur field demonstrates the interface. Choose **Switch field → Add my field** to start recording. Each device keeps its own fields, notes, readings and photographs in IndexedDB. After **Available offline on this device** appears in the footer, the app, speech clips and vision runtime are cached. Clearing site data removes local records.

## Field workflows

- **[Scan crop](https://joslin2026.github.io/skido-trap/#scan)** opens directly from Overview or Field log, including the sample field. Open the device camera and take a picture, or choose an existing image. Saving lets you choose or create a field. The scanner runs a locally installed paddy model automatically on a new picture. Without weights, you can collect photos and enter symptoms manually.

- **Overview** shows the latest air temperature, humidity, leaf-wetness duration and soil temperature. Select a metric and a 24-hour or seven-day window to inspect its history.
- **Field log** accepts manual readings, notes with several observed symptoms, and photos. The Malayalam advisory uses a local system voice when available and otherwise plays a bundled Malayalam clip. Photos are resized before storage.
- **Regional view** groups current local fields by panchayat and scouting priority. Exchange summary JSON files for use across devices. Reports contain a random installation identifier, export time, panchayat, district and counts; they exclude farm names, individual measurements, notes and photographs. A newer report replaces the same installation’s earlier one. Reports expire after 24 hours. A field recorded on two different devices will be counted twice.
- **Scouting priority** is a prototype rule. At 90% RH or above with at least 10 wet hours, the app asks for inspection. At 85% RH or above or at least six wet hours, it asks for a field walk. Older readings (over 24 hours) and missing wetness have no current signal. These cutoffs need local agronomic validation. The app does not claim to predict an outbreak three to five days ahead. Photos with suspicious signs can be reviewed by the local Krishi Bhavan. [TNAU rice blast field guide](https://agritech.tnau.ac.in/crop_protection/rice_diseases/rice_1.html).

## Sensor bridge

In **Field log → Import sensor data**, select a JSON object or an array of up to 5,000 objects:

```json
{"time":"2026-12-01T07:30:00+05:30","air":27.4,"humidity":87,"wet":7.5,"soil":25.2}
```

Units are °C, % RH, hours of leaf wetness accumulated in the previous 24 hours, and °C. For unavailable wetness or soil temperature, use JSON null. Files need an ISO timestamp with a timezone. Reimporting sensor data for the same field and timestamp updates that reading.

The [ESP32 USB bridge sketch](hardware/CanopyUSB/CanopyUSB.ino) supports an AHT20 on SDA21/SCL22, a DS18B20 on GPIO4 and an analog leaf-wetness grid on GPIO34. Set the wetness threshold for your grid. A supported desktop browser can send READ and receive newline-delimited JSON at 115200 baud. For an undated USB snapshot the phone/computer supplies the timestamp. The sketch samples once per minute and reports a wetness duration only after a continuous 24-hour window. This is a continuously powered commissioning sketch. A field-deployed solar node needs its own sleep scheduling, calibration and durable history. ESP-NOW nodes require an ESP32 gateway to relay readings to a browser. Physical hardware testing is still needed.

## Local vision inference

A trained paddy disease/pest model is required to recognise symptoms. No crop-specific weights are included. In a scouting note, open **On-device vision model → Configure model** and select the graph-model model.json plus its .bin files together. Enter the class labels in training order and select the model’s box-coordinate format. Installation runs a shape check before saving the graph in IndexedDB.

Supported contract: static square RGB input [1,H,W,3], normalised 0–1; YOLOv8 segmentation output [1,4+classes+maskChannels,anchors] and NHWC mask prototypes [1,maskHeight,maskWidth,maskChannels]. Either normalised or input-pixel boxes can be selected. The app letterboxes input, filters at confidence 0.40, applies class-aware NMS at IoU 0.45 and paints instance masks. The user decides which signs to record. Model quality and agronomic accuracy depend on the supplied weights.

## Run and publish

From the parent of this folder run `python -m http.server 8000` and open `http://localhost:8000/skido-trap/`. HTTPS or localhost is required for offline installation and USB. There is no build step or server database. GitHub Pages serves this project from the skido-trap directory. Increment the service worker cache version when changing assets.

The bundled TensorFlow.js 4.22.0 runtime is distributed under the [Apache 2.0 licence](vendor/LICENSE.txt). The illustrative field photograph was generated for this project. The four offline Malayalam advisory recordings were synthesised using the Malayalam voice in eSpeak.
