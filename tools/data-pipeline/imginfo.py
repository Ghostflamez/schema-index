import json,sys,time,urllib.request,urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
F=json.load(open('raw/fandom_items.json',encoding='utf-8'))
files=sorted(set(f['icon_file'].replace('_',' ') for f in F if f['icon_file']))
print('unique files',len(files))
UA='MarathonPersonalTracker/0.1 (personal non-commercial research)'
out={}
for i in range(0,len(files),50):
    batch=files[i:i+50]
    q=urllib.parse.urlencode({'action':'query','titles':'|'.join('File:'+x for x in batch),'prop':'imageinfo','iiprop':'url|mime|size','format':'json'})
    req=urllib.request.Request('https://marathonthegame.fandom.com/api.php?'+q,headers={'User-Agent':UA})
    d=json.load(urllib.request.urlopen(req,timeout=60))
    norm={x['to']:x['from'] for x in d['query'].get('normalized',[])}
    for p in d['query']['pages'].values():
        t=p['title']; ii=p.get('imageinfo')
        out[t[5:]]=ii[0] if ii else None
    time.sleep(1.5)
json.dump(out,open('raw/fandom_imageinfo.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
print(len(out), sum(1 for v in out.values() if v), set(v['mime'] for v in out.values() if v))
print([k for k,v in out.items() if not v][:30])
