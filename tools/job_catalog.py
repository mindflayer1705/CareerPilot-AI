"""Build a public, résumé-free fallback index. From project root: python -m tools.job_catalog"""
import json
import os
import pathlib
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from backend import discovery as d, job_fit as fit
import httpx

root = pathlib.Path(__file__).resolve().parents[1] / 'docs'
feeds = json.loads((root/'feeds.json').read_text())
cache = os.getenv('CAREERPILOT_FEEDS')
def fetch(board):
    try:
        if cache:
            data=json.loads((pathlib.Path(cache)/(board+'.json')).read_text())
        else:
            data=httpx.get(feeds[board], timeout=30).raise_for_status().json()
        return list(records(board,data))
    except (ValueError, TypeError, AttributeError, KeyError, OSError, httpx.HTTPError) as exc:
        print('Skipped', board, str(exc)[:120])
        return None

def records(board,data):
    provider,name=board.split('_',1)
    if provider=='w':
        for x in data['jobs']:
            if not x.get('country') or not x.get('url','').startswith('https://apply.workable.com/'):continue
            yield dict(board=board,title=x['title'],company=data['name'],url=x['url'],
                       location=', '.join(filter(None,[x.get('city'),x.get('state'),x['country']])),
                       date=(x.get('published_on') or '')[:10],level=x.get('experience') or '',
                       skills=sorted(d.skills_in(x['title'])),india=x['country']=='India')
        return
    if provider=='s':
        for x in data['content']:
            if x['location'].get('country')!='in':continue
            yield dict(board=board,title=x['name'],company=x['company']['name'],location=(x['location'].get('city') or 'India')+', India',
                       url='https://jobs.smartrecruiters.com/'+name+'/'+x['id'],date=x['releasedDate'][:10],level=x.get('experienceLevel',{}).get('label',''),employment=(x.get('typeOfEmployment') or {}).get('label',''),skills=[],india=True)
        return
    for x in (data if provider=='l' else data['jobs']):
        if provider=='l':
            cat=x.get('categories',{})
            title=x['text']
            loc=' / '.join(filter(None,cat.get('allLocations') or [cat.get('location')]))
            url=x['hostedUrl']
            date=d.source_date(x.get('createdAt'))
            body=x.get('descriptionPlain','')+'\n'+'\n'.join(d.agents.clean_html(a['content']) for a in x.get('lists',[]))
        elif provider=='g':
            title,loc,url=x['title'],x['location']['name'],x['absolute_url']
            date=x.get('first_published') or ''
            body=d.agents.clean_html(x.get('content',''))
        else:
            if not x.get('isListed',True): continue
            title,loc,url=x['title'],x.get('location',''),x['jobUrl']
            date=x.get('publishedAt','')
            body=x.get('descriptionPlain','') or ''
        region=fit.opportunity_region(dict(location=loc,title=title))
        if region=='unknown' or not url.startswith('https://'):continue
        india=region in ('india','mixed')
        m,evidence,_=fit.experience_requirements(body,title)
        if m==0 and fit.fresher_exclusion(title,body):continue
        training=fit.training_path(title,'',body)
        company={'razorpaysoftwareprivatelimited':'Razorpay','sentinellabs':'SentinelOne','fampay':'Fam','cred':'CRED','ion':'ION','inmobi':'InMobi','g2':'G2','mongodb':'MongoDB','towerresearchcapital':'Tower Research Capital'}.get(name,name.capitalize())
        yield dict(board=board,title=title,company=company,location=loc,url=url,date=date[:10],india=india,
                   employment=((x.get('categories') or {}).get('commitment') or x.get('employmentType') or ''),skills=sorted(d.skills_in(title+' '+body)),months=m,training=training['training'],years=sorted(fit.graduation_years(body)))
def merge(batches, previous, now):
    failed = {board for board, rows in batches.items() if rows is None}
    fresh = {j['url']: j for rows in batches.values() if rows for j in rows}
    if len(failed) > .30 * len(batches) or len(fresh) < max(100, len(previous['jobs']) * .5):
        raise RuntimeError('Incomplete refresh. Keeping previous catalog.')
    for job in previous['jobs']:
        if job['board'] not in failed:
            continue
        checked = job.get('lastChecked') or previous['asof']
        if (now - datetime.fromisoformat(checked)).total_seconds() < 3 * 86400:
            fresh.setdefault(job['url'], dict(job, lastChecked=checked))
    print(len(failed), 'boards unavailable.')
    return dict(asof=now.isoformat(), jobs=list(fresh.values()))


if __name__=='__main__':
    previous = json.loads((root/'catalog.json').read_text(encoding='utf-8'))
    with ThreadPoolExecutor(5) as pool:
        batches = dict(zip(feeds, pool.map(fetch, feeds)))
    from .world_catalog import extend
    previous['jobs'] = [j for j in previous['jobs'] if not j['board'].startswith('world_')]
    data = merge(batches, previous, datetime.now(timezone.utc))
    extend(data)
    jobs = data['jobs']
    rules=dict(skills=d.ROLE_SKILLS,aliases=d.SKILL_ALIASES,titles=d.ROLE_ALIASES,cities=fit.INDIA_LOCATIONS)
    for file,content in [('catalog',data),('rules',rules)]:
        (root/(file+'.json')).write_text(json.dumps(content,separators=(',',':'),ensure_ascii=False),encoding='utf-8')
    print(len(jobs),'unique roles.',sum(j['india'] for j in jobs),'in India.')
