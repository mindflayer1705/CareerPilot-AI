"""Merge public international listings into the Pages catalogue."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
from pathlib import Path
from urllib.request import urlopen

BOARDS = """AccorHotel AECOM2 BoschGroup Continental DeliveryHero Endava Eurofins Experian Grab HMGroup IkanoRetail InterIKEAGroup NielsenIQ SEEK SGS Sutherland SyngentaGroup TurnerTownsend Veolia WesternDigital CarousellGroup TheNielsenCompany Wise Vitol QIMA PublicisGroupe Devoteam Ramboll2 RedBull JDEPeets InformaGroupPlc""".split()

def fetch(pair):
    board, country = pair
    query = 'country=my&' if country else ''
    url = f'https://api.smartrecruiters.com/v1/companies/{board}/postings?{query}limit=100'
    try:
        with urlopen(url, timeout=12) as response:
            postings = json.load(response)['content']
        jobs = []
        for post in postings:
            loc = post.get('location') or {}
            code = loc.get('country','').upper()
            if not code or code == 'IN' or (country and country != code):
                continue
            location = loc.get('fullLocation') or ', '.join(filter(None,[loc.get('city'),loc.get('region'),code]))
            jobs.append(dict(board='world_'+board, country=code, title=post['name'],
                company=post['company']['name'], location=location, india=False,
                employment=(post.get('typeOfEmployment') or {}).get('label',''),
                level=(post.get('experienceLevel') or {}).get('label',''),
                date=post['releasedDate'][:10], skills=[], months=None,
                url=f"https://jobs.smartrecruiters.com/{board}/{post['id']}"))
        return jobs
    except (OSError, ValueError, TypeError, AttributeError, KeyError):
        print('Unavailable', board, country)
        return []

def extend(data):
    urls = {job['url'] for job in data['jobs']}
    with ThreadPoolExecutor(5) as pool:
        for batch in pool.map(fetch, [(board, country) for board in BOARDS for country in ('MY','')]):
            for job in batch:
                if job['url'] not in urls:
                    urls.add(job['url'])
                    data['jobs'].append(job)
    print('International listings:',sum(j['board'].startswith('world_') for j in data['jobs']))

if __name__ == '__main__':
    path = Path('publish/docs/catalog.json')
    data = json.loads(path.read_text(encoding='utf8'))
    extend(data)
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
