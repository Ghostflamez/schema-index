import json,sys,collections
for f in sys.argv[1:]:
    d=json.load(open(f,encoding='utf-8'))['data']
    print('==',f,len(d)); print(sorted(set(k for w in d for k in w)))
    for k in ('item_type','rarity','slot','slot_type','runner_type','category_name'):
        c=collections.Counter(str(w.get(k)) for w in d if k in w)
        if c: print(k,dict(c))
    print(json.dumps(d[0],ensure_ascii=False)[:800])
    print(max(str(w.get('updated_at')) for w in d))
