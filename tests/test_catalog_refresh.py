import unittest
from datetime import datetime, timezone, timedelta
from tools.job_catalog import merge

class RefreshTests(unittest.TestCase):
    def test_outage_and_recovery(self):
        now = datetime.now(timezone.utc)
        batches = {'ok':[dict(url=str(i),board='ok') for i in range(110)],
                   'empty':[], 'down':None, 'other':[]}
        previous = dict(asof=(now-timedelta(days=1)).isoformat(),
                        jobs=[dict(url=b,board=b) for b in ('empty','down')])
        result = merge(batches, previous, now)
        self.assertEqual(len(result['jobs']),111)
        self.assertEqual(result['jobs'][-1]['lastChecked'],previous['asof'])
        self.assertEqual(len(merge(batches,result,now+timedelta(days=2))['jobs']),110)
        with self.assertRaises(RuntimeError):
            merge(dict(batches,other=None),result,now)
