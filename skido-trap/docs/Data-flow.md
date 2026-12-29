# Sensor and image data

The original ESP32 project hosts a small local page and a GET endpoint at `/samples`. The FastAPI process requests that endpoint once a minute, validates the payload and writes one SQL transaction. The ESP32 needs no SQL credentials and does not depend on a cloud database. The first connection begins the import immediately. Keep one server process running.

## Reading format

```json
{"boot":2391,"now":63,"probe":"water","plate":2,"threshold":50,"leaf":1,"rows":[[3,274,846,261,1800,63,null],[63,275,848,262,1804,64,null]]}
```

Each row contains device uptime in seconds, air temperature in tenths of a degree Celsius, humidity in tenths of a percent, probe temperature in tenths of a degree, raw ADC, relative wetness index and rolling wet minutes. Missing sensors use null. The probe may be off, soil or water. Plate modes are 0 off, 1 raw and 2 calibrated. The leaf flag records validation against actual leaves.

The device keeps up to 2,880 readings in RAM. A reboot erases unsynced data. After a laptop outage, the server can recover rows that remain in the node buffer. Times are reconstructed once per boot from the laptop clock and ESP32 uptime. Keep the laptop clock correct. SQL uses Unix seconds and CSV includes a UTC column. The dashboard uses IST. The primary key is node IP, boot identifier and sample uptime. It removes repeated rows during a replay. SQLite tables are `readings`, `sessions`, `alerts` and `settings`.

## Saved readings

Choose **Open ESP32 file** on the laptop for a SKIDO-Home JSON array or firmware CSV. The normal import limit is 5 MB and 5,000 rows. [Marked simulation CSVs](../README.md#test-a-week-without-changing-the-station) take a separate browser-only path for up to 10,080 readings without a database import. The parsed import sent to the laptop is limited to 2 MiB. The app shows the last 24 hours relative to the newest stored record. Use Export CSV to see the complete selected history. File readings use their supplied timestamps, including the timezone, and live in their own database session. Replaying the same row is harmless. A conflict at the same second cancels the entire import. The reader also accepts the detailed CSV downloaded from the local dashboard. Keep the original as a backup.

Keep files from different devices in separate databases. This importer assumes a single saved station. The older JSON export contains soil but omits water. Choose the firmware CSV or live link for the optional water probe. The CSV reader takes the plate index and ADC as context. Saved files do not certify a continuous wet period. Old readings cannot trigger live notifications. New readings still sync in the background while you view the archive. Return to live mode to see notifications.

The public site parses a selected export in the dashboard tab with JavaScript. Reloading clears those readings unless you choose **Remember on this device**. Closing the file removes this saved browser copy. If you explicitly import into the separate field notebook, its own records use local browser storage.

## API

- `POST /api/history` accepts a JSON list on the laptop. `GET /api/dashboard?history=true` and `GET /api/readings.csv?history=true` select the archive.

- `POST /api/connect` accepts JSON such as `{"address":"192.168.1.42"}` from the laptop. The current node is changed only after receiving a valid response.
- `GET /api/dashboard` returns the latest reading, status, points, current advice and recent alerts. Chart values are timestamp, air, RH, VPD, water temperature, plate index, soil temperature and raw ADC.
- `GET /api/readings.csv` exports the active node history, including older boots.
- `POST /api/scan` accepts a single JPEG, PNG or WebP as multipart field `file`. Maximum 12 MiB and 20 megapixels. The scanner uses the local Python model, applies image orientation, processes overlapping tiles and merges duplicate boxes. Coordinates are left, top, width and height scaled to the oriented image. The API default score cutoff is 0.30. The dashboard initially requests `?sensitive=true` for 0.02 and makes the weak-score setting visible. Turn off **Show faint candidates** before choosing a new image for the stricter filter. The app does not persist uploaded scans.
- Interactive API documentation opens at [localhost /docs](http://127.0.0.1:8000/docs).

The server checks the latest measured interval when it syncs. It logs active weather prompts and suppresses repeat log entries for the same run. It does not reconstruct every past alert that started and ended while offline. Browser notifications are best effort, one per current event on an enabled browser with an active page. No external messaging service is used.

## Backups and changes

Stop Python before copying `backend/data/skido.sqlite3` and any matching journal files. Changing the IP switches which records are visible. Do not reuse an address for a second trap. For several nodes, use a stable hardware ID and a scheduler per node before deployment. Use a secure server with account access controls for internet-facing deployment. Keep the local server and field node on a trusted network.
