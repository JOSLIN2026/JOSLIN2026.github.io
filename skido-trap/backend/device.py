"""Strict decoder for the SKIDO-Home DHT20 /samples wire format."""
import ipaddress
from urllib.parse import urlsplit

import httpx
from .risk import vpd_kpa

PRIVATE = [ipaddress.ip_network(s) for s in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16')]


def node_address(raw):
    raw = raw.strip()
    u = urlsplit(raw if '://' in raw else 'http://' + raw)
    if (u.scheme != 'http' or u.path not in ('', '/', '/samples') or u.query or
            u.fragment or u.username is not None or u.port not in (None,80)):
        raise ValueError('Use the local ESP32 IPv4 address only.')
    ip = ipaddress.IPv4Address(u.hostname or '')
    if not any(ip in net for net in PRIVATE):
        raise ValueError('The node must be on a private Wi-Fi network.')
    return str(ip)


def fetch(node):
    with httpx.Client(timeout=10, follow_redirects=False, trust_env=False) as client:
        with client.stream('GET', 'http://' + node_address(node) + '/samples') as r:
            r.raise_for_status()
            body = bytearray()
            for data in r.iter_bytes(8192):
                body.extend(data)
                if len(body) > 240000:
                    raise ValueError('Too many readings.')
    import json
    return json.loads(body)


def integer(value, low, high, optional=False):
    if value is None and optional:
        return None
    if type(value) is not int or not low <= value <= high:
        raise ValueError('Invalid sample field.')
    return value


def decimal(value, low, high):
    return integer(value, low, high) / 10 if value is not None else None


def decode(obj):
    if not isinstance(obj,dict) or obj.get('probe') not in ('off','water','soil'):
        raise ValueError('Unexpected node format.')
    boot = integer(obj.get('boot'),0,2**32-1)
    now = integer(obj.get('now'),0,2**32-1)
    plate = integer(obj.get('plate'),0,2)
    threshold = integer(obj.get('threshold'),1,99)
    valid = integer(obj.get('leaf'),0,1)
    probe = obj['probe']
    if valid and plate != 2:
        raise ValueError('Uncalibrated plate.')
    items = obj.get('rows')
    if not isinstance(items,list) or len(items)>2880:
        raise ValueError('Unexpected sample count.')
    records = []
    prev = -1
    for row in items:
        if not isinstance(row,list) or len(row)!=7:
            raise ValueError('Invalid sensor row.')
        uptime,a,h,p,adc,index,minutes = row
        prev = integer(uptime,prev+1,now)
        air,rh,t = decimal(a,-100,650),decimal(h,0,1000),decimal(p,-550,1250)
        adc = integer(adc,0,4095,True) if plate else None
        index = integer(index,0,100,True) if plate==2 and adc is not None else None
        wet = int(index>=threshold) if index is not None and valid else None
        rolling = integer(minutes,0,1440,True) if wet is not None else None
        records.append((uptime,air,rh,vpd_kpa(air,rh),t if probe=='water' else None,
                        t if probe=='soil' else None,adc,index,rolling,wet,valid,probe,plate))
    return boot,now,records
