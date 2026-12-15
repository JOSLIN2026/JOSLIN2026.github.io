import io
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

TMP = TemporaryDirectory()
os.environ['SKIDO_DB'] = str(Path(TMP.name)/'test.sqlite3')
from backend.device import decode, node_address
from backend.main import build_app
from backend.risk import evaluate, vpd_kpa
from backend.store import Store
from backend.vision import overlap, starts


def readings(minutes=480):
    return dict(boot=99, now=minutes*60+3, probe='water', plate=2, threshold=50,leaf=1,
                rows=[[s*60,280,930,260,1500,90,None] for s in range(minutes+1)])


class TestStation(unittest.TestCase):
    def setUp(self):
        directory=TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path=Path(directory.name)/'s.sqlite3'
        self.store=Store(self.path)
        self.node='192.168.1.52'
        self.now=1800000000

    def test_formula(self):
        self.assertAlmostEqual(vpd_kpa(30,70),1.273,places=3)
        self.assertEqual(vpd_kpa(25,100),0)
        self.assertIsNone(vpd_kpa(None,50))

    def test_ip(self):
        self.assertEqual(node_address('http://192.168.1.2/samples'),'192.168.1.2')
        for bad in ['localhost','name.invalid','127.0.0.1','8.8.8.8','10.0.0.1:45','10.1.1.1/path']:
            with self.assertRaises(ValueError): node_address(bad)

    def test_idempotency_and_duration(self):
        for minute in (179,180,479,480,481):
            packet=readings(minute)
            ts=self.now+minute*60
            self.store.ingest(self.node,packet,ts)
            self.assertEqual(self.store.ingest(self.node,packet,ts),0)
            result=self.store.dashboard(ts)
            self.assertEqual(result['total'],minute+1)
            self.assertEqual([a['state']=='inspect' for a in result['advice']],[minute>=180,minute>=480])
            self.assertEqual(len(result['alerts']),int(minute>=180)+int(minute>=480))
        self.assertEqual(result['latest']['water'],26.0)
        self.assertEqual(result['latest']['soil'],None)
        self.assertTrue(all(a['state']=='waiting' for a in self.store.dashboard(ts+200)['advice']))

    def test_dht20_only(self):
        packet=readings()
        packet.update(probe='off',plate=0,leaf=0)
        self.store.ingest(self.node,packet,self.now)
        result=self.store.dashboard(self.now)
        self.assertEqual(result['latest']['rh'],93)
        for field in ['wet','water','soil','wet_index','adc']:
            self.assertIsNone(result['latest'][field])
        self.assertEqual([a['state'] for a in result['advice']],['inspect','waiting'])

    def test_realistic_partial_node(self):
        packet=readings()
        packet.update(probe='soil',leaf=0)
        self.store.ingest(self.node,packet,self.now)
        result=self.store.dashboard(self.now)
        self.assertIsNone(result['latest']['water'])
        self.assertIsNone(result['latest']['wet'])
        self.assertEqual(result['latest']['soil'],26)
        self.assertEqual(result['advice'][1]['state'],'waiting')

    def test_interrupted_interval(self):
        packet=readings()
        del packet['rows'][-11]
        self.store.ingest(self.node,packet,self.now)
        result=self.store.dashboard(self.now)
        self.assertEqual([a['minutes'] for a in result['advice']],[9,9])
        self.assertFalse(result['alerts'])

    def test_boot_and_invalid(self):
        self.store.ingest(self.node,readings(15),self.now)
        packet=readings(1)
        packet['boot']=101
        packet['rows'][-1][1]=None
        self.store.ingest(self.node,packet,self.now+120)
        result=self.store.dashboard(self.now+120)
        self.assertEqual(result['total'],18)
        self.assertEqual([a['state'] for a in result['advice']],['waiting','waiting'])
        packet['rows'][0][2]=1080
        with self.assertRaises(ValueError):
            self.store.ingest(self.node,packet,self.now+120)

    def test_48h(self):
        self.assertEqual(self.store.ingest(self.node,readings(2879),self.now),2880)
        self.assertEqual(self.store.ingest(self.node,readings(2879),self.now),0)
        self.assertEqual(self.store.dashboard(self.now)['total'],2880)
        with self.assertRaises(ValueError): decode(readings(2880))

    def test_api(self):
        app=build_app(self.path,lambda addr:readings(),polling=False)
        with TestClient(app) as c, patch('backend.main.vision.WEIGHTS',Path(__file__)):
            self.assertIn('data-station="yes"', c.get('/').text)
            for file in ('backend/main.py', 'backend/data/skido.sqlite3',
                         'firmware/include/wifi_config.h', 'models/best.pt', '.env'):
                self.assertEqual(c.get('/'+file).status_code,404)
            self.assertEqual(c.get('/frontend/readings.js').status_code,200)
            self.assertEqual(c.get('/api/dashboard').headers['cache-control'],'no-store')
            self.assertEqual(c.get('/').status_code,200)
            self.assertEqual(c.get('/api/dashboard').json()['total'],0)
            for count in (481,0):
                self.assertEqual(c.post('/api/connect',json={'address':self.node}).json()['inserted'],count)
            self.assertEqual(len(c.get('/api/readings.csv').text.splitlines()),482)
            self.assertEqual(c.post('/api/connect',json={'address':'bad'}).status_code,422)
            self.assertEqual(c.post('/api/connect',json={'address':self.node},headers={'Origin':'https://other.test'}).status_code,403)
            self.assertEqual(c.post('/api/scan',files={'file':('a.jpg',b'bad')}).status_code,422)
            with patch('backend.main.vision.detect',return_value=[]):
                b=io.BytesIO()
                Image.new('RGB',(90,90)).save(b,format='JPEG')
                self.assertEqual(c.post('/api/scan',files={'file':('a.jpg',b.getvalue())}).json()['boxes'],[])

    def test_normalized_overlap(self):
        rect=(.03,.21,.06,.23)
        self.assertAlmostEqual(overlap(rect,rect),1.)
        self.assertEqual(overlap(rect,(.61,.71,.73,.88)),0.)

    def test_tiles(self):
        for sz in [800,816,2448,3264,6100]:
            tiles=starts(sz,800)
            self.assertEqual(tiles[0],0)
            self.assertEqual(tiles[-1]+800,sz)
            self.assertTrue(all(b-a<=800 for a,b in zip(tiles,tiles[1:])))

