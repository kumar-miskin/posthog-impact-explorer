"""Build a bounded portfolio of auditable evidence for each GitHub account."""
import collections as co, datetime as dt, json, pathlib, re, sys
P=pathlib.Path
root,threads,target=map(P,sys.argv[1:4])
end=dt.datetime.fromisoformat(sys.argv[4].rstrip('Z'))
start=end-dt.timedelta(days=90)
def load(path): return json.loads(path.read_text())
def clean(t):return ' '.join(t.split())
def matches(pattern,s):return re.search(pattern,s,re.I)
def person(a):return a and a['__typename']=='User' and not matches(r'(-bot|\[bot\]|-upgrader)$',a['login'])
def title(r):
 return re.sub(r'^\w+(?:\([^)]*\))?!?:\s*','',r['title'])
def area(r):
 m=matches(r'^\w+\(([^)]+)\)',r['title'])
 a=re.sub('[^a-z0-9]','',m[1].lower()) if m else 'other'
 if matches('warehouse|^dwh',a) or matches(r'\b(warehouse|coverage audit|coverage.gaps.appendix|import source|source schema|sync their|sync profiles|synced tables|source users|syncs fail|schema.{0,15}disabled)\b',r['bodyText'][:450]):return 'warehouse'
 return a
def classify(r):
 t=title(r).lower();kind=re.split(r'[(:]',r['title'])[0].lower()
 body=re.split(r'How did you test|Release status|Automatic notifications|Agent context',r['bodyText'],flags=re.I)[0]
 problem=clean(re.split(r'\nChanges\b',body,flags=re.I)[0].removeprefix('Problem'))[:650]
 if not problem or matches(r'^(revert|bump |update dependenc|clean up feature flag|promote .* to (ga|beta)|scaffold |fix typo)',t):return
 internal=matches(r'\b(ci|devex|hogli|ci:preflight|lint|build system|merge queue|test suite|test harness|developer tooling|shared librar\w*|flaky test|deflake|local dev|github actions)\b',r['title'])
 severe=matches(r'\b(data loss|lost (?:data|events|rows)|los(?:e|ing) (?:data|events|rows)|dropped events|corrupt(?:ed|ion|s)?|cross[- ]tenant|cross[- ]project (?:access|leak)|unauthorized|outage|out of memory|oom(?:kill)?|deadlock|production incident|leak(?:ed|s|ing)? (?:secrets|tokens|credentials)|double[- ]charg\w+|permanently lost)\b',problem+' '+t)
 measured=matches(r'\b\d+(?:\.\d+)?\s*(?:ms|s|seconds?|minutes?|hours?|gb|mb|rows|users|events|requests|teams|customers)\b|\d+%',problem)
 beforeafter=matches(r'\d[\d,.]*\s*(?:ms|s|seconds?|minutes?|hours?|gb|mb|%)?\s*(?:→|->|down to|to)\s*~?\d',clean(body)[:1400])
 documented=len(problem)>80
 if internal and not matches(r'\b(travis-ci|circle-ci|ci tables)\b',r['title']):
  level=3 if documented and matches(r'\b(block\w*|fail\w*|slow\w*|flak\w*|every|all teams|developers|engineers|waste\w*)\b',problem) else 2
  if level==3 and beforeafter and measured: return 2,4,'Tooling bottleneck with a numeric comparison'
  return 2,level,'Shared workflow friction' if level==3 else 'Developer tooling'
 if kind in ('fix','perf'):
  if matches(r'\b(copy|typo|wording|error message|tooltip|label text)\b',t):return 1,1,'Presentation fix'
  if severe and documented:return 1,4,'High-risk failure described · '+severe[0]
  if kind=='perf' and measured and beforeafter:return 1,4,'Performance change with a numeric comparison'
  symptom=matches(r'\b(time[ -]?outs?|timed out|crash\w*|unavailable|duplicates?|silently|stuck|blocked|incorrect|missing data|regression|wrong results?|500s?|5xx|latency|backlog|fails? to (?:load|send|sync))\b',problem+' '+t)
  if documented and symptom:return 1,3,'Failure mode · '+symptom[0]
  if kind=='perf' and measured:return 1,3,'Quantified performance problem'
  return 1,2 if documented else 1,'Documented fix' if documented else 'Limited problem detail'
 if kind=='feat' and matches(r'\b(badges?|tooltip|copy tweak|crown|avatar|cosmetic|icon|typo|spacing|rename|telemetry)\b',t):return 0,1,'Presentation or instrumentation'
 if kind=='feat' and not matches(r'internal only|no user[- ]facing|does not change a user|no customer[- ]facing',problem):
  audience=matches(r'\b(users?|customers?|people|operators?|admins?|analysts?|teams?|developers?|organizations?)\b',problem)
  barrier=matches(r"\b(cannot|can.t|couldn.t|unable|blocked|no way|had to|have to|manually|not possible|impossible|no longer|could not|without having to)\b",problem)
  if matches(r'^(track |instrument |log |record .*event|emit )',t):return 0,1,'Instrumentation'
  workflow=matches(r'\b(export|import|sync|connect|integrate|recover|restore|migrate|authenticate|schedule|create|upload|download|deploy|share|query|filter|delete|search|send|replay|edit|install|invite|transcri|access|configure|approve|revoke|merge|enable|disable|run|save|load|build|copy|compare|manage|debug|retry|pause|resume|read|write|add|support|allow|let|remove)\w*\b',t)
  if audience and barrier and documented and workflow:
   if (r['closingIssuesReferences']['nodes'] or matches(r'\b(?:users?|customers?|teams?|admins?|people|you) can now\b',body[:1200])) and matches(r'\b(export|import|sync|connect|integrate|recover|restore|migrate|authenticate|schedule|create|upload|download|deploy|share|query|filter|delete)\w*\b',t):
    return 0,4,'Blocked workflow with issue or explicit delivery evidence'
   return 0,3,'User barrier · '+barrier[0]
  return 0,2 if audience else 1,'User-facing change' if audience else 'Feature with limited user evidence'
 if kind=='refactor' and documented:return 2,1,'Internal simplification'
def portfolio(evidence):
 used=set();chosen=[]
 for e in sorted(evidence,key=lambda e:(-e['level'],-e['id'])):
  if e['group'] in used:continue
  used.add(e['group']);chosen.append(e)
  if len(chosen)==5:break
 return chosen
def build():
 raw=[r for f in sorted(root.glob('*.json')) for r in load(f)]
 assert len(list(root.glob('*.json')))==46 and {f.name for f in root.glob('*.json')}=={f.name for f in threads.glob('*.json')},'Incomplete calendar coverage'
 assert len(set(r['number'] for r in raw))==len(raw)
 rows=[r for r in raw if start<=dt.datetime.fromisoformat(r['mergedAt'][:-1])<end]
 pool=co.defaultdict(lambda:[[] for i in range(4)])
 reviews={k:v for f in sorted(threads.glob('*.json')) for k,v in load(f).items()}
 authors=set();excluded=0
 reverted={int(n) for r in rows if matches('^revert',r['title']) for n in re.findall(r'(?:/pull/|#)(\d+)\b',r['bodyText'][:250])}
 for r in rows:
  a=r['author'];n=r['number'];date=r['mergedAt'][:10]
  item=dict(id=n,title=title(r),date=date)
  if person(a) and not {'automated','self-driving','dependencies'}&{l['name'] for l in r['labels']['nodes']} and n not in reverted and not matches(r'Contributed by @[\w-]+ in #\d+',r['bodyText']):
   name=a['login'];authors.add(name);pool[name]
   result=classify(r)
   if result:
    dim,level,reason=result
    period=(dt.datetime.fromisoformat(r['mergedAt'][:-1])-start).days//30
    pool[name][dim].append(dict(**item,level=level,reason=reason,group=area(r)+'/'+str(period)))
  else:excluded+=1
  for thread in reviews.get(str(n),[]):
   if not thread['isResolved'] or not thread['comments']['nodes']:continue
   x=thread['comments']['nodes'][0];u=x['author']
   if not person(u) or u==a or not person(a) or not (start.isoformat()+'Z'<=x['createdAt']<=r['mergedAt']):continue
   text=clean(x['bodyText'])
   if len(text)<65 or matches(r'^(nit\b|minor:|nits:|optional:|lgtm)',text):continue
   risk=matches(r'\b(crash\w*|corrupt\w*|race condition|data loss|leak\w*|deadlock|unauthorized|double[- ]count\w*|silently|regression|timeout|duplicates?|incorrect\w*)\b',text)
   action=matches(r'\b(should|instead|need to|suggest|consider|recommend|otherwise|because|could we|what if|would|break\w*|fails?)\b',text)
   level=4 if risk and action else 3 if risk or action else 2
   reason='Resolved thread on @'+a['login']+'’s PR'+(' · '+risk[0] if risk else '')+(' · '+action[0] if action else '')
   pool[u['login']][3].append(dict(**item,level=level,reason=reason,group=a['login'],link=x['url']))
 people=[]
 for name,dims in sorted(pool.items()):
  picks=list(map(portfolio,dims))
  scores=[sum(w*e['level']/4 for w,e in zip([30,25,20,15,10],p)) for p in picks]
  if any(scores):people.append(dict(name=name,scores=scores,picks=picks))
 notes=load(P(__file__).with_name('notes.json')) if P(__file__).with_name('notes.json').exists() else {}
 for p in people:
  note=notes.get(p['name'])
  if note and set(note['refs'])<=set(e['id'] for picks in p['picks'] for e in picks):p.update(note)
 data=dict(last=max(r['mergedAt'] for r in rows),start=start.isoformat()+'Z',end=end.isoformat()+'Z',count=len(rows),excluded=excluded,authors=len(authors),threads=len(reviews),people=people)
 target.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
 print({k:v for k,v in data.items() if k!='people'})
 for p in sorted(people,key=lambda p:-sum(w*s for w,s in zip([35,30,20,15],p['scores'])))[:10]:print(p['name'],p['scores'])
if __name__=='__main__':build()
