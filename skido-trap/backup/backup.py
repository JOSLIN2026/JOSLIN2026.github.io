"""SKIDO Home v2. Local, read-only collection by IP. Only Python's standard library."""
from pathlib import Path
from datetime import datetime, timezone, timedelta
from http.client import HTTPConnection, HTTPException
from urllib.parse import urlsplit
from ipaddress import IPv4Address, IPv4Network
import csv
import json
import math
import os
import sqlite3
import sys
import time

SAVED = Path(__file__).resolve().parent / "Saved"
IST = timezone(timedelta(hours=5, minutes=30))
NETWORKS = [IPv4Network(v) for v in ("10.0.0.0/8","172.16.0.0/12","192.168.0.0/16")]
HEADER = ("time_utc,air_c,humidity_pct,dew_point_est_c,probe_mode,probe_c,plate_adc,"
          "plate_index,plate_wet,plate_wet_hours_24h,dht20_status,probe_status,plate_status").split(",")


def node_ip(text):
    text = text.strip()
    url = urlsplit(text if "://" in text else "http://" + text)
    if (url.scheme != "http" or url.username is not None or url.password is not None
            or url.port not in (None, 80) or url.path not in ("", "/", "/samples", "/samples/")
            or url.query or url.fragment):
        raise ValueError("Enter only the local ESP32 IP, for example 192.168.1.42.")
    ip = IPv4Address(url.hostname or "")
    if not any(ip in network for network in NETWORKS):
        raise ValueError("Use the node's private Wi-Fi IP, not localhost or the website.")
    return str(ip)


def fetch(ip):
    conn = HTTPConnection(node_ip(ip), 80, timeout=7)
    try:
        conn.request("GET", "/samples", headers={"Connection":"close","Cache-Control":"no-store"})
        response = conn.getresponse()
        if response.status != 200:
            raise ValueError("ESP32 /samples returned HTTP %s" % response.status)
        raw = response.read(260001)
        if len(raw) > 260000:
            raise ValueError("Unexpectedly large response")
        return json.loads(raw)
    finally:
        conn.close()


def number(value, lo, hi, optional=False):
    if value is None and optional:
        return
    if type(value) is not int or not lo <= value <= hi:
        raise ValueError("Unexpected /samples value. Check node address and firmware version.")


def decode(obj):
    if not isinstance(obj, dict) or obj.get("probe") not in ("soil", "water", "off"):
        raise ValueError("This is not a SKIDO-Home /samples response.")
    for key,lo,hi in [('boot',0,4294967295),('now',0,4294967295),('plate',0,2),
                      ('threshold',1,99),('leaf',0,1)]:
        number(obj.get(key),lo,hi)
    items=obj.get("rows")
    if not isinstance(items,list) or len(items)>2880:
        raise ValueError("Invalid size for SKIDO-Home history")
    prev=-1
    for row in items:
        if not isinstance(row,list) or len(row)!=7:
            raise ValueError("Invalid SKIDO-Home row")
        number(row[0],prev+1,obj['now'])
        prev=row[0]
        for value,(low,high) in zip(row[1:], [(-100,650),(0,1000),(-550,1250),(0,4095),(0,100),(0,1440)]):
            number(value,low,high,True)
    return items


def iso(ts):
    return datetime.fromtimestamp(ts,timezone.utc).isoformat(timespec="milliseconds").replace("+00:00","Z")


def display(ts):
    return datetime.fromtimestamp(ts,IST).strftime("%d %b %H:%M:%S IST")


def export_row(record):
    ts,mode,plate,threshold,air10,rh10,p10,adc,idx,minutes=record
    a,h,p=[None if v is None else v/10 for v in (air10,rh10,p10)]
    dew=None
    if a is not None and 0<=a<=60 and h:
        k=math.log(h/100)+17.62*a/(243.12+a)
        dew=round(243.12*k/(17.62-k),1)
    return [iso(ts),a,h,dew,mode,p,adc,idx,None if idx is None else int(idx>=threshold),
            None if minutes is None else round(minutes/60,2),
            "ok" if a is not None and h is not None else "read_failed",
            "off" if mode=="off" else "ok" if p is not None else "read_failed",
            "off" if plate==0 else "raw" if plate==1 else "calibrated"]


def save(ip,obj,wall,folder=SAVED):
    ip=node_ip(ip)
    items=decode(obj)
    if not items:
        print("Node online. Waiting for the first sample.")
        return None
    folder.mkdir(parents=True,exist_ok=True)
    boot=obj["boot"]
    key=(ip,boot)
    anchor=round(wall)-obj["now"]
    dest=folder/("node-"+ip+"-boot-"+str(boot)+".csv")
    db=sqlite3.connect(folder/"backup.sqlite3",timeout=5)
    try:
        db.execute("PRAGMA synchronous=FULL")
        db.executescript("""
        CREATE TABLE IF NOT EXISTS boots(ip TEXT, boot INTEGER, anchor INTEGER,
                                      PRIMARY KEY(ip,boot));
        CREATE TABLE IF NOT EXISTS samples(
           ip TEXT, boot INTEGER, seconds INTEGER, utc INTEGER, probe_mode TEXT,
           plate_mode INTEGER, threshold INTEGER, leaf_validated INTEGER,
           air10 INTEGER, rh10 INTEGER, probe10 INTEGER, plate_adc INTEGER,
           plate_index INTEGER, wet_minutes INTEGER, PRIMARY KEY(ip,boot,seconds));
        CREATE VIEW IF NOT EXISTS readings AS
           SELECT ip,boot,seconds,datetime(utc,'unixepoch') AS time_utc,
                  datetime(utc,'unixepoch','+330 minutes') AS time_ist,
                  air10/10.0 AS air_c,rh10/10.0 AS humidity_pct,probe_mode,
                  probe10/10.0 AS probe_c,plate_adc,plate_index,wet_minutes,leaf_validated
           FROM samples;""")
        with db:
            db.execute("BEGIN IMMEDIATE")
            db.execute("INSERT OR IGNORE INTO boots VALUES(?,?,?)",(*key,anchor))
            zero=db.execute("SELECT anchor FROM boots WHERE ip=? AND boot=?",key).fetchone()[0]
            if abs(anchor-zero)>180:
                print("Clock differs by over three minutes. Using the original session clock.")
            inserted=db.executemany("INSERT OR IGNORE INTO samples VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                ((*key,r[0],zero+r[0],obj['probe'],obj['plate'],obj['threshold'],obj['leaf'],*r[1:]) for r in items)).rowcount
        count,latest=db.execute("SELECT count(*),max(utc) FROM samples WHERE ip=? AND boot=?",key).fetchone()
        tmp=dest.with_suffix(".csv.tmp")
        if inserted or not dest.exists() or tmp.exists():
            try:
                with tmp.open('w',newline='',encoding='utf-8') as file:
                    out=csv.writer(file)
                    out.writerow(HEADER)
                    for record in db.execute("""SELECT utc,probe_mode,plate_mode,threshold,
                        air10,rh10,probe10,plate_adc,plate_index,wet_minutes FROM samples
                        WHERE ip=? AND boot=? ORDER BY seconds""", key):
                        out.writerow(export_row(record))
                    file.flush()
                    os.fsync(file.fileno())
                os.replace(tmp,dest)
            except OSError as err:
                print("SQLite saved. CSV update failed. Close Excel and check space and permissions.",err)
        return count,inserted,latest,dest
    finally:
        db.close()


def run():
    print("SKIDO-TRAP  |  Automatic backup to this computer")
    print("Keep this window open. Stop with Ctrl+C. Save location:", SAVED)
    print("Use the number from the working ESP32 Canopy monitor tab.")
    while True:
        try:
            ip=node_ip(input("ESP32 IP or http:// address: "))
            break
        except ValueError as err:
            print(err)
    previous=None
    while True:
        started=time.monotonic()
        try:
            data=fetch(ip)
            result=save(ip,data,time.time())
            if result:
                if previous is not None and previous!=data['boot']:
                    print("ESP32 restarted. A new CSV was started. Previous backups are kept.")
                previous=data['boot']
                n,new,stamp,path=result
                state="STALE - check node" if data['now']-data['rows'][-1][0]>120 else "SAVED"
                print("%s | %s | %d rows this boot | +%d | %s" % (state,display(stamp),n,new,path.name),flush=True)
        except (OSError,HTTPException,ValueError,sqlite3.Error,RecursionError) as err:
            print("NO NEW BACKUP -",err,"| Retrying. Check Wi-Fi, power, IP and disk.",flush=True)
        time.sleep(max(1,20-(time.monotonic()-started)))


if __name__=="__main__":
    try:
        run()
    except (EOFError,KeyboardInterrupt):
        print("Stopped. Saved data remains on disk.")
