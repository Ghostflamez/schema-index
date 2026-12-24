import json,sys,glob,re,collections
sys.stdout.reconfigure(encoding='utf-8')
rows=[];nested=[]
for f in sorted(glob.glob('raw/fandom/*.json')):
    d=json.load(open(f,encoding='utf-8'))
    for p in d['query']['pages'].values():
        t=p['revisions'][0]['slots']['main']['*']
        tab=None
        for line in t.splitlines():
            m=re.match(r'^([A-Za-z ]+)=$',line.strip())
            if m: tab=m.group(1)
            if line.startswith('{{Schema Row'): rows.append((p['title'],tab,line))
            elif re.match(r'^\{\{[^|}]+/Schema\}\}$',line.strip()): nested.append((p['title'],tab,line.strip()[2:-2]))
print(len(rows),len(nested))
print(collections.Counter(r[0] for r in rows)); print(collections.Counter(n[0] for n in nested))
json.dump({'rows':rows,'nested':nested},open('raw/fandom_rows.json','w',encoding='utf-8'),ensure_ascii=False)
for n in nested[:200]: print(n)
