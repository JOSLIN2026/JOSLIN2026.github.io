"""Compare weather prompts at scouting visits with independent observations."""
import argparse
import csv
from collections import Counter
from datetime import datetime
from pathlib import Path
import sqlite3
from backend.risk import evaluate
from backend.store import DEFAULT_DB

ROOT = Path(__file__).resolve().parent
VISITS = ROOT/'firmware'/'fieldwork'/'visits.csv'
RULES = ('bph', 'brown_spot')


def compare(db, visit):
    stamp = datetime.fromisoformat(visit['time'].replace('Z','+00:00'))
    if stamp.tzinfo is None:
        raise ValueError('Provide the timezone, for example +05:30.')
    ts = int(stamp.timestamp())
    node = visit['node_ip'].strip()
    if not node or not visit['field'].strip():
        raise ValueError('A field name and the station IP are required.')
    series = db.execute(
        'SELECT * FROM readings WHERE node=? AND ts<=? AND node<>? ORDER BY ts DESC LIMIT 500',
        (node, ts, 'SKIDO-Home export')).fetchall()
    results = {a['rule']:a for a in evaluate(series,ts)}
    outcomes = {}
    for key in RULES:
        seen = visit[key+'_confirmed'].strip().lower()
        if seen not in ('yes','no','','unknown'):
            raise ValueError('Use yes, no or unknown in the confirmation columns.')
        state = results[key]['state']
        if state=='waiting' or seen in ('','unknown'):
            outcomes[key]='unscored'
        elif state=='inspect':
            outcomes[key]='prompt_and_seen' if seen=='yes' else 'prompt_only'
        else:
            outcomes[key]='seen_only' if seen=='yes' else 'neither'
    return outcomes


def report(visits, database):
    with visits.open(encoding='utf-8-sig',newline='') as f:
        checks=list(csv.DictReader(f))
    if not checks:
        print('No field visits recorded yet. Use the visits.csv template after independent inspections.')
        return
    db=sqlite3.connect(database.resolve().as_uri()+'?mode=ro',uri=True)
    db.row_factory=sqlite3.Row
    counts={key:Counter() for key in RULES}
    try:
        for line,row in enumerate(checks,2):
            try:
                results=compare(db,row)
            except (ValueError,KeyError,AttributeError) as exc:
                raise ValueError(f'Check line {line}. {exc}') from exc
            print(row['field'],row['time'],results)
            for key,value in results.items():
                counts[key][value]+=1
    finally:
        db.close()
    print('Agreement at visit time only. No forecasting accuracy is implied.')
    for key in RULES:
        print(key,dict(counts[key]))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--visits',type=Path,default=VISITS)
    parser.add_argument('--db',type=Path,default=DEFAULT_DB)
    args=parser.parse_args()
    try:
        report(args.visits,args.db)
    except (sqlite3.Error,OSError,ValueError) as e:
        parser.error(str(e))

