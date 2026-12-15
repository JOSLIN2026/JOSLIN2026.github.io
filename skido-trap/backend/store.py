"""SQLite storage. A retry or 48-hour replay keeps the original timestamps."""
from contextlib import contextmanager
import json
from pathlib import Path
import sqlite3

from . import archive
from .device import decode
from .risk import evaluate

DEFAULT_DB = Path(__file__).resolve().parent / 'data' / 'skido.sqlite3'


class Store:
    def __init__(self, path=DEFAULT_DB):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.executescript(Path(__file__).with_name('schema.sql').read_text())

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            db.execute('PRAGMA foreign_keys=ON')
            with db:
                yield db
        finally:
            db.close()

    def settings(self):
        with self.connect() as db:
            return dict(db.execute('SELECT * FROM settings').fetchone())

    def failed(self, node, ts, message):
        with self.connect() as db:
            db.execute('UPDATE settings SET checked=?,error=? WHERE node=?',(ts,message,node))

    @staticmethod
    def latest(db,node,count):
        return [dict(row) for row in db.execute(
            'SELECT * FROM readings WHERE node=? ORDER BY ts DESC LIMIT ?', (node,count))]

    def ingest(self, node, obj, ts):
        boot, uptime, rows = decode(obj)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('INSERT OR IGNORE INTO sessions VALUES (?,?,?)',(node,boot,ts-uptime))
            start = db.execute('SELECT started FROM sessions WHERE node=? AND boot=?',
                               (node,boot)).fetchone()[0]
            if abs(start+uptime-ts)>180:
                raise ValueError('Clock mismatch. Check your laptop time and restart the ESP32.')
            cur = db.executemany('INSERT OR IGNORE INTO readings VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                   ((node,boot,r[0],start+r[0],*r[1:]) for r in rows))
            db.execute('UPDATE settings SET node=?,checked=?,synced=?,error=NULL',(node,ts,ts))
            recent = self.latest(db,node,2880)
            for advice in evaluate(recent,ts):
                if advice['state'] != 'inspect':
                    continue
                # One log entry per continuous interval, including intervals over 48 h.
                sample = recent[0]
                began = sample['ts'] - advice['minutes']*60
                existing = db.execute('SELECT started,ts FROM alerts WHERE node=? AND boot=? AND rule=? ORDER BY ts DESC LIMIT 1',
                    (node,sample['boot'],advice['rule'])).fetchone()
                if existing and existing['ts'] >= began-60:
                    db.execute('UPDATE alerts SET ts=? WHERE node=? AND boot=? AND rule=? AND started=?',
                               (sample['ts'],node,sample['boot'],advice['rule'],existing['started']))
                else:
                    db.execute('INSERT OR IGNORE INTO alerts VALUES (?,?,?,?,?,?,?)',
                        (node,sample['boot'],advice['rule'],began,sample['ts'],advice['message'],json.dumps(advice)))
            return cur.rowcount

    def dashboard(self,now,history=False):
        with self.connect() as db:
            db.execute('BEGIN')
            cfg = dict(db.execute('SELECT * FROM settings').fetchone())
            archived = db.execute('SELECT count(*) FROM readings WHERE node=?',(archive.SOURCE,)).fetchone()[0]
            historical = bool(archived and (history or not cfg['node']))
            node = archive.SOURCE if historical else cfg['node']
            rows = self.latest(db,node,2880)
            total = db.execute('SELECT count(*) FROM readings WHERE node=?',(node,)).fetchone()[0]
            alerts = [dict(a) for a in db.execute('SELECT rule,started,ts,message FROM alerts WHERE node=? ORDER BY ts DESC LIMIT 12',(node,))]
        last = rows[0] if rows else None
        if historical:
            now = last['ts']
        points = [[r[k] for k in ('ts','air','rh','vpd','water','wet_index','soil','adc')] for r in reversed(rows)
                  if now-86400<=r['ts']<=now]
        return dict(now=now,config=cfg,latest=last,total=total,alerts=alerts,points=points,
                    archive_count=archived, historical=historical,
                    advice=archive.summary(rows) if historical else evaluate(rows,now))
