import json,sys,re,collections
sys.stdout.reconfigure(encoding='utf-8')
R=json.load(open('raw/fandom_rows.json',encoding='utf-8'))
def params(line):
    s=line.strip()[2:-2]
    # split on top-level |
    out=[];depth=0;cur='';i=0
    while i<len(s):
        if s[i:i+2] in('{{','[['): depth+=1;cur+=s[i:i+2];i+=2;continue
        if s[i:i+2] in('}}',']]'): depth-=1;cur+=s[i:i+2];i+=2;continue
        if s[i]=='|' and depth==0: out.append(cur);cur='';i+=1;continue
        cur+=s[i];i+=1
    out.append(cur)
    kv={}
    for x in out[1:]:
        if '=' in x: k,v=x.split('=',1);kv[k.strip()]=v.strip()
    return kv
items=[]
for page,tab,line in R['rows']:
    kv=params(line); kv['page']=page.split('/')[-1]; kv['tab']=tab
    m=re.search(r'\[\[File:([^|\]]+)',kv.get('icon',''))
    kv['icon_file']=m.group(1).strip() if m else None
    items.append(kv)
json.dump(items,open('raw/fandom_items.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
c=collections.Counter((i['page'],i.get('confirmed','(none)'),'upd' if i.get('updated') else '') for i in items)
for k,v in sorted(c.items()): print(k,v)
print(collections.Counter(i.get('rarity') for i in items))
names=collections.Counter((i['page'],i['name'],i.get('rarity')) for i in items); print('dups',[k for k,v in names.items() if v>1][:20])
for i in items:
    if i.get('confirmed')=='yes' or i.get('updated'): print('Y',i['page'],'|',i['tab'],'|',i['name'],'|',i.get('rarity'),'|',i.get('type'),'|',i['icon_file'])
