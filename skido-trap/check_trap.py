"""Confirm two fresh samples with this laptop's running SKIDO server."""
import json
import time
import urllib.request


def read_dashboard():
    local = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with local.open('http://127.0.0.1:8000/api/dashboard', timeout=5) as reply:
        return json.load(reply)


def sample(data):
    if data.get('historical') or not data['config']['node']:
        raise ValueError('Open Connect trap and save your ESP32 address first. The export is history.')
    row = data.get('latest')
    if not row or data['config']['error'] or not 0 <= data['now']-row['ts'] <= 150:
        return None
    if any(row.get(key) is None for key in ('air','rh','vpd')):
        return None
    return row


def check(read=read_dashboard, pause=time.sleep):
    print('Waiting for two fresh DHT20 records in SQLite. Allow up to three minutes.')
    prev=None
    for step in range(37):
        if step:
            pause(5)
        row=sample(read())
        if row is None:
            continue
        if prev and prev['node']==row['node'] and prev['boot']==row['boot']:
            elapsed=row['uptime']-prev['uptime']
            if elapsed == 0:
                continue
            if 45 <= elapsed <= 75:
                print(f"PASS. Two recorded readings {elapsed} seconds apart on the same boot.")
                print(f"Latest air {row['air']} C, humidity {row['rh']}%, VPD {row['vpd']} kPa.")
                print("This checks recording only. Compare with a reference to check accuracy.")
                return True
        prev=row
        print('Found a sample. Checking for the next minute of data.')
    print('No consecutive fresh pair. Check the local /samples page, DHT20 and Wi-Fi.')
    return False


if __name__ == '__main__':
    try:
        raise SystemExit(0 if check() else 1)
    except (KeyError,ValueError,OSError) as e:
        print('Start SKIDO, connect the trap and try again.',e)
        raise SystemExit(1)

