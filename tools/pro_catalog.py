"""Refresh additional public boards independently of the standard index."""
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
import json
from . import job_catalog as source

def main():
    boards = json.loads((source.root / 'pro-feeds.json').read_text())
    assert not boards.keys() & source.feeds.keys()
    path = source.root / 'pro-catalog.json'
    source.feeds.update(boards)
    with ThreadPoolExecutor(4) as pool:
        batches = dict(zip(boards, pool.map(source.fetch, boards)))
    previous = json.loads(path.read_text()) if path.exists() else {'jobs': []}
    data = source.merge(batches, previous, datetime.now(timezone.utc))
    print(len(data['jobs']), 'additional listings,', sum(j['india'] for j in data['jobs']), 'in India')
    path.write_text(json.dumps(data, separators=(',', ':'), ensure_ascii=False), encoding='utf-8')

if __name__ == '__main__':
    main()
