"""Check a synthetic SKIDO-Home export and a simulated /samples response."""
from pathlib import Path
import csv
import io
import json
import os
import tempfile
import unittest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
TEMP = tempfile.TemporaryDirectory()
os.environ['SKIDO_DB'] = str(Path(TEMP.name) / 'isolated.db')
from backend.main import build_app


class SavedReadings(unittest.TestCase):
    def setUp(self):
        self.rows=[dict(time=f'2025-01-01T12:0{i}:00Z',air=25+i,humidity=65,soil=22) for i in range(4)]
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.node='192.168.1.37'
        self.packet=dict(boot=123, now=182, probe='soil', plate=0, threshold=50, leaf=0,
                         rows=[[i*60,round(s['air']*10),round(s['humidity']*10),round(s['soil']*10),
                                None,None,None] for i,s in enumerate(self.rows)])
        self.app=build_app(Path(self.tmp.name)/'test.db',reader=lambda _: self.packet,polling=False)
        self.client=TestClient(self.app)
        self.addCleanup(self.client.close)
        self.assertEqual(self.send(self.rows).json(),{'inserted':4,'duplicates':0})

    def send(self,rows):
        return self.client.post('/api/history',json=rows)

    def test_values_and_replay(self):
        self.assertEqual(self.send(self.rows[::-1]).json(),{'inserted':0,'duplicates':4})
        view=self.client.get('/api/dashboard').json()
        self.assertTrue(view['historical'])
        self.assertEqual(view['total'],4)
        self.assertIsNone(view['config']['node'])
        self.assertEqual([x[3] for x in view['points']],[1.1087,1.1765,1.2479,1.323])
        self.assertEqual(view['points'][-1][0]-view['points'][0][0],180)
        self.assertEqual(view['latest']['soil'],22)
        self.assertIsNone(view['latest']['water'])
        self.assertIsNone(view['latest']['wet'])
        self.assertEqual(view['alerts'],[])
        self.assertTrue(all(a['state']=='waiting' for a in view['advice']))
        rows=list(csv.DictReader(io.StringIO(self.client.get('/api/readings.csv?history=true').text)))
        self.assertEqual(len(rows),4)
        self.assertEqual(rows[0]['utc'],'2025-01-01T12:00:00+00:00')

    def test_no_partial_import_or_false_wetness(self):
        new=dict(self.rows[0],time='2025-01-01T12:04:00Z',wet=8)
        for change in [dict(air=30),dict(humidity=102),dict(water=25),dict(time='2026-12-12'),dict(air=False)]:
            invalid={**self.rows[0],**change}
            self.assertEqual(self.send([new,invalid]).status_code,422)
            self.assertEqual(self.client.get('/api/dashboard').json()['total'],4)
        self.assertEqual(self.send([new]).json()['inserted'],1)
        row=self.client.get('/api/dashboard').json()['latest']
        self.assertEqual(row['wet_minutes_24h'],480)
        self.assertIsNone(row['wet'])

    def test_live_session_and_archive_are_separate(self):
        for count in (4,0):
            info=self.client.post('/api/connect',json={'address':self.node}).json()
            self.assertEqual(info['inserted'],count)
        active=self.client.get('/api/dashboard').json()
        self.assertFalse(active['historical'])
        self.assertEqual(active['total'],4)
        self.assertEqual(active['latest']['node'],self.node)
        history=self.client.get('/api/dashboard?history=true').json()
        self.assertTrue(history['historical'])
        self.assertEqual([r[1:] for r in active['points']],[r[1:] for r in history['points']])
        self.assertEqual(self.client.get('/api/dashboard').json()['config']['node'],self.node)
        self.assertEqual(self.app.state.store.settings()['node'],self.node)

