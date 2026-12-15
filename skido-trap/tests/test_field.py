import contextlib
import io
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from backend.store import Store
from check_trap import check
from field_check import compare


class FieldTests(unittest.TestCase):
    def test_station_diagnostic(self):
        row=dict(node='192.168.1.42',boot=27,ts=1030,air=26.0,rh=85,vpd=.50)
        states=iter(dict(latest=dict(row,uptime=uptime),now=1030,
                         config=dict(node=row['node'],error=None)) for uptime in [5,5,65])
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertTrue(check(lambda: next(states),lambda _: None))
            with self.assertRaises(ValueError):
                check(lambda:dict(historical=True),lambda _: None)
            self.assertFalse(check(lambda:dict(latest=dict(row,uptime=5),now=2000,
                                              config=dict(node=row['node'],error=None)),lambda _:None))

    def test_observations_and_missing_sensors(self):
        node='192.168.1.31'
        with TemporaryDirectory() as tmp:
            store=Store(Path(tmp)/'test.db')
            now=1800000000
            visit=dict(field='Trial',node_ip=node,time=datetime.fromtimestamp(now,timezone.utc).isoformat(),
                       bph_confirmed='yes',brown_spot_confirmed='no')
            packet=dict(boot=10, now=60*480,probe='off',plate=2,threshold=50,leaf=1,
                        rows=[[i*60,280,930,None,1500,90,None] for i in range(481)])
            store.ingest(node,packet,now)
            with store.connect() as db:
                self.assertEqual(compare(db,visit),dict(bph='prompt_and_seen',brown_spot='prompt_only'))
                missing=compare(db,dict(visit,node_ip='192.168.1.49'))
                self.assertEqual(set(missing.values()),{'unscored'})
                self.assertEqual(compare(db,dict(visit,bph_confirmed='unknown'))['bph'],'unscored')
                with self.assertRaises(ValueError):
                    compare(db,dict(visit,time='2026-12-12'))

