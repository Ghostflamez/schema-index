import json, sys, time, os, urllib.request
sys.stdout.reconfigure(encoding='utf-8')
DATA = sys.argv[1]
items = json.load(open(os.path.join(DATA, 'items.json'), encoding='utf-8'))
UA = 'MarathonPersonalTracker/0.1 (personal non-commercial research)'
cache = {}
ok = fail = 0
failed = []
for r in items:
    url = r.get('icon_source_url')
    if not url:
        continue
    dest = os.path.join(DATA, r['icon'].replace('/', os.sep))
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        ok += 1
        continue
    if url not in cache:
        data = None
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'image/png'})
                with urllib.request.urlopen(req, timeout=60) as resp:
                    data = resp.read()
                break
            except Exception as e:
                time.sleep(3 * (attempt + 1))
        time.sleep(0.4)
        # only accept real PNG bytes; never execute or interpret content
        cache[url] = data if (data and data[:8] == b'\x89PNG\r\n\x1a\n') else None
    data = cache[url]
    if data:
        with open(dest, 'wb') as fh:
            fh.write(data)
        ok += 1
    else:
        fail += 1
        failed.append(r['id'])
print('ok', ok, 'fail', fail, 'unique downloads', len(cache))
print('failed', failed)
