import json,sys,re,collections
sys.stdout.reconfigure(encoding='utf-8')
F=json.load(open('raw/fandom_items.json',encoding='utf-8'))
U=json.load(open('raw/uesc_equipment.json',encoding='utf-8'))['items']
RZ={'标准':'Standard','强化':'Enhanced','豪华':'Deluxe','卓越':'Superior','尊享':'Prestige','秘藏':'Contraband'}
def n(s): return re.sub(r'[^a-z0-9+]','',s.lower().replace('&','and'))
idx=collections.defaultdict(list)
for u in U: idx[(u['kind'],n(u['en']))].append(u)
KIND={'Weapons':'weapon','Implants':'implant','Shields':'implant','Weapon Mods':'mod','Cores':'core'}
stat=collections.Counter(); miss=collections.defaultdict(list)
for f in F:
    k=KIND.get(f['page'])
    if not k: continue
    c=idx.get((k,n(f['name'])),[])
    if k=='weapon': c=[u for u in c if u['tier']=='基础型']
    else:
        c2=[u for u in c if RZ.get(u['tier'])==f['rarity']]
        if not c2 and c: stat[f['page']+' name-only']+=1; miss[f['page']+'_rar'].append((f['name'],f['rarity'],[u['tier'] for u in c])); continue
        c=c2
    zs=set(u['name'] for u in c)
    if not c: stat[f['page']+' none']+=1; miss[f['page']].append((f['name'],f['rarity']))
    elif len(zs)>1: stat[f['page']+' ambig']+=1; miss[f['page']+'_amb'].append((f['name'],f['rarity'],zs))
    else: stat[f['page']+' ok'+('' if len(c)==1 else '-multi')]+=1
for k,v in sorted(stat.items()): print(k,v)
for k,v in miss.items(): print('##',k,len(v)); print(v[:60])
