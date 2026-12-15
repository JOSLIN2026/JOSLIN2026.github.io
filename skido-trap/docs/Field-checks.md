# Check the trap and the scouting prompts

## At home

1. Keep your laptop and ESP32 on the same trusted Wi-Fi. Open Start-SKIDO.bat, open Field conditions and use the address shown in Serial Monitor. A saved export alone cannot link the laptop to a device.
2. Double-click Check-trap.bat with the server still running. It looks for fresh, consecutive DHT20 records in the laptop database. It never inserts test readings. A PASS shows that data is arriving. Check accuracy separately with a reference instrument.
3. Check the probe label. Check that the intended measurement matches the physical placement. Keep unused sensors off. Missing values must stay blank.
4. Compare the device page and SQLite CSV after five minutes. Restart the laptop app once and check that previously saved samples remain and repeats have not doubled the count.

## In a paddy field

The weather prompts tell you when to inspect plants. They cannot confirm a pest or a disease. See [Field guide](Field-guide.md) for the rules, limits and references.

- Inspect at regular times, including periods with no prompt. Record the field and station IP. Use a stable IP for that station and keep the laptop clock correct.
- Check tiller bases and record actual brown planthopper observations. Count the tillers inspected. Obtain an independent assessment of brown spot. Ask a local agricultural officer when uncertain. Never use the scanner's own result as an independent confirmation.
- Use the same inspection method across visits and mark uncertain observations as unknown. Before enabling wetness alerts, compare the plate with actual leaves under dew, rain and drying conditions.
- Copy `firmware/fieldwork/visits.example.csv` to `firmware/fieldwork/visits.csv` and add one row per visit. Use a time with timezone such as `2026-12-13T08:15:00+05:30`. In the two confirmation columns use yes, no or unknown. Use no only after checking. The sensor readings themselves are collected automatically.
- Run `python field_check.py` in the project environment. On Windows you can run `.venv\Scripts\python.exe field_check.py` in the VS Code terminal. The report reads stored station measurements without changing the database. It applies the current rules at each visit, using up to 500 samples at or before that time. It excludes imported exports, missing confirmations, absent sensors and stale records from scoring.

| Report label | Meaning |
|---|---|
| prompt_and_seen | Conditions triggered a check and inspection confirmed the issue |
| prompt_only | Conditions triggered a check and the observer reported no issue |
| seen_only | Inspection found an issue without a weather prompt |
| neither | No weather prompt and the observer reported no issue |
| unscored | Missing confirmation or insufficient usable sensor data |

These counts measure agreement at visit time. An environmental condition can precede visible symptoms. A separate study with a defined forecast horizon and independently confirmed outcomes is needed to assess advance warning.
