"""Read timestamped SKIDO-Home exports without inventing a live IP or wetness flag."""
from datetime import datetime
import math
from .risk import vpd_kpa

SOURCE = 'SKIDO-Home export'


def optional_number(value, lo, hi):
    if value is None:
        return None
    if type(value) not in (float,int) or not lo <= value <= hi or not math.isfinite(value):
        raise ValueError('Reading outside accepted range.')
    return float(value)


def parse(rows):
    if not isinstance(rows,list) or not 1 <= len(rows) <= 5000:
        raise ValueError('Select one SKIDO-Home export of 1–5,000 readings.')
    records = {}
    for record in rows:
        if not isinstance(record,dict) or not isinstance(record.get('time'),str):
            raise ValueError('Each reading must include time with timezone.')
        when = datetime.fromisoformat(record['time'].replace('Z','+00:00'))
        if when.tzinfo is None or not 2000 <= when.year <= 2100:
            raise ValueError('Time must have a valid date and timezone.')
        ts = int(when.timestamp())
        air = optional_number(record.get('air'),-10,65)
        rh = optional_number(record.get('humidity'),0,100)
        if (air is None) != (rh is None):
            raise ValueError('Air temperature and humidity must be a pair.')
        soil = optional_number(record.get('soil'),-55,125)
        water = optional_number(record.get('water'),-55,125)
        wet = optional_number(record.get('wet'),0,24)
        if water is not None and soil is not None:
            raise ValueError('This station has a single probe.')
        if all(v is None for v in (soil,water,air,wet)):
            raise ValueError('No usable sensor measurements.')
        probe = 'soil' if soil is not None else 'water' if water is not None else 'off'
        index = optional_number(record.get('wet_index'),0,100)
        adc = optional_number(record.get('adc'),0,4095)
        # A rolling wet-hours value is not a point-in-time wet/dry measurement.
        row = (SOURCE,0,ts,ts,air,rh,vpd_kpa(air,rh),water,soil,adc,index,
               None if wet is None else round(60*wet),None,0,probe,2 if index is not None else int(adc is not None))
        if ts in records and records[ts] != row:
            raise ValueError('Conflicting readings share a timestamp.')
        records[ts]=row
    return records


def save(store, rows):
    parsed = parse(rows)
    with store.connect() as db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('INSERT OR IGNORE INTO sessions VALUES (?,0,0)',(SOURCE,))
        inserted=0
        for ts,row in parsed.items():
            old=db.execute('SELECT * FROM readings WHERE node=? AND boot=0 AND uptime=?',(SOURCE,ts)).fetchone()
            if old:
                if tuple(old)!=row:
                    raise ValueError('A different reading already exists at that time. Import cancelled.')
            else:
                db.execute('INSERT INTO readings VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',row)
                inserted+=1
    return {'inserted':inserted,'duplicates':len(rows)-inserted}


def summary(rows):
    if not rows:
        return []
    return [
        dict(rule='bph',state='waiting',minutes=0,goal=180,note='',
             message='Saved readings only. A live scouting prompt needs 3 continuous hours of low VPD and warm, humid air.',
             ml='ഇത് പഴയ അളവുകളാണ്. തത്സമയ മുന്നറിയിപ്പിന് 3 മണിക്കൂർ തുടർച്ചയായ ഡാറ്റ വേണം.'),
        dict(rule='brown_spot',state='waiting',minutes=0,goal=480,note='',
             message='These exports cannot establish uninterrupted leaf wetness. Check actual leaves before interpreting marks.',
             ml='പഴയ ഡാറ്റയിൽ നിന്ന് തുടർച്ചയായ ഇലനനവ് സ്ഥിരീകരിക്കാനാവില്ല. ഇല നേരിട്ട് പരിശോധിക്കുക.')]
