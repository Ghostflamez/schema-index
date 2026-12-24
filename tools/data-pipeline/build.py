import json, sys, re, collections, urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
S = 'raw/'
OUT = sys.argv[1]  # data dir

F = json.load(open(S + 'fandom_items.json', encoding='utf-8'))
U = json.load(open(S + 'uesc_equipment.json', encoding='utf-8'))
UB, UC = U['build'], U['checked']
U = U['items']
IMG = json.load(open(S + 'fandom_imageinfo.json', encoding='utf-8'))
for p in json.load(open(S + 'fandom_nested_img.json', encoding='utf-8'))['query']['pages'].values():
    if p.get('imageinfo'):
        IMG[p['title'][5:]] = p['imageinfo'][0]
for p in json.load(open(S + 'fandom_aac_img.json', encoding='utf-8'))['query']['pages'].values():
    if p.get('imageinfo'): IMG[p['title'][5:]] = p['imageinfo'][0]
CON = json.load(open(S + 'uesc_contracts.json', encoding='utf-8'))['items']
FAC = json.load(open(S + 'uesc_factions.json', encoding='utf-8'))
CAT_PAIRS = json.load(open(S + 'gh_en_catalog.json', encoding='utf-8'))
INV = {}
for zk, ev in CAT_PAIRS.items(): INV.setdefault(ev.strip().lower(), []).append(zk)
for zk, ev in list(CAT_PAIRS.items()):
    if zk.endswith('方案') and ev.endswith(' Schema') and not zk.startswith('随机'):
        INV.setdefault(ev[:-7].strip().lower(), []).append(zk[:-2])
        CAT_PAIRS.setdefault(zk[:-2], ev[:-7].strip() + '（由 "' + zk + '" ↔ "' + ev + '" 推得）')
GH = 'https://github.com/Captain-Bridge/Captain-Bridge.github.io/blob/master/locales/en/catalog.json'
MDB = {k: json.load(open(S + f'api_{k}.json', encoding='utf-8'))['data'] for k in ('items', 'implants', 'mods', 'cores')}

RZ = {'标准': 'Standard', '强化': 'Enhanced', '豪华': 'Deluxe', '卓越': 'Superior', '尊享': 'Prestige', '秘藏': 'Contraband'}
ZR = {v: k for k, v in RZ.items()}
def n(s): return re.sub(r'[^a-z0-9+]', '', s.lower().replace('&', 'and'))
def slug(s): return re.sub(r'-+', '-', re.sub(r'[^a-z0-9+]+', '-', s.lower().replace('+', '-plus'))).strip('-')

# game-data schema items (contract rewards named "...方案")
schema_zh = {v['name'][:-2]: k for k, v in CON.items() if v['name'].endswith('方案') and not v['name'].startswith('随机')}
# zh names from faction rewards (zh only, with tier)
fac_items = {}
def walk(o):
    if isinstance(o, dict):
        if {'name', 'id', 'tier'} <= set(o): fac_items[o['id']] = o
        for v in o.values(): walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
walk(FAC['factions'])
zh_tier = {}
for o in fac_items.values(): zh_tier.setdefault(o['name'], o['tier'])
for k, v in CON.items(): zh_tier.setdefault(v['name'], None)

uidx = collections.defaultdict(list)
for u in U: uidx[(u['kind'], n(u['en']))].append(u)

KIND = {'Weapons': 'weapon', 'Implants': 'implant', 'Shields': 'implant', 'Weapon Mods': 'mod', 'Cores': 'core'}
CAT = {'Weapons': 'weapon', 'Implants': 'implant', 'Shields': 'shield', 'Weapon Mods': 'weapon_mod', 'Cores': 'core',
       'Backpacks': 'backpack', 'Consumables': 'consumable', 'Equipment': 'equipment', 'Keys': 'key'}
FANDOM_PAGE = 'https://marathonthegame.fandom.com/wiki/Valuables/Schema/'
UESC = 'https://marathon.uesc.top/equipment/'

# manual zh alignment for categories absent from uesc equipment.json
# (zh name, confidence, evidence)
CROSS = '对齐依据：uesc 游戏数据中植入物/核心效果的中英双语原文互相对照'
MANUAL = {
 'Cardio Kick': ('心肺复苏', 'high', CROSS + '（Lucky Looter: "Cardio Kick or Energy Amp" ↔ "心肺复苏或能量增幅"）；阵营奖励中"心肺复苏"品质为豪华，与 Deluxe 一致'),
 'Energy Amp': ('能量增幅', 'high', CROSS + '（Energy Reservoir: "Using an Energy Amp" ↔ "使用能量增幅时"）；阵营奖励品质豪华=Deluxe；游戏数据中存在"能量增幅方案"'),
 "Advanced Mechanic's Kit": ('高级机械包', 'high', CROSS + '（Overclocked Cooling: "Mechanic\'s Kit" ↔ "机械包"）+ Advanced→高级 的既有命名规律（Advanced Patch Kit→高级修补包）；阵营奖励品质强化=Enhanced'),
 'Advanced OS Debug': ('高级操作系统调试', 'high', CROSS + '（Overclocked Cooling: "OS Debug" ↔ "操作系统调试"）；阵营奖励品质强化=Enhanced'),
 'Anti-Virus Pack': ('杀毒包', 'medium', '仅凭字面与品质（阵营奖励"杀毒包"为强化=Enhanced）对齐，无双语原文直接佐证'),
 'Panacea Kit': ('万能药工具包', 'high', '阵营奖励"万能药工具包"品质卓越=Superior；游戏数据中存在"万能药工具包方案"；marathondb 描述"Fully restores health, recharges shields, removes status effects"与"万能药"语义一致'),
 'Self Revive': ('自我复活包', 'medium', CROSS + '（Triage Cloak: "Self-Revive" ↔ "自我复活包"）；但未在物品列表中直接见到该中文物品名'),
 'Advanced Patch Kit': ('高级修补包', 'high', CROSS + '（Neural Stabilizer: "Patch Kit" ↔ "修补包"）；阵营奖励"高级修补包"品质豪华=Deluxe；游戏数据中存在"高级修补包方案"'),
 'Advanced Shield Charge': ('高级护盾电池', 'high', CROSS + '（Efficient Curatives: "Shield Charge" ↔ "护盾电池"）；阵营奖励"高级护盾电池"品质豪华=Deluxe；游戏数据中存在"高级护盾电池方案"'),
 'Signal Jammer': ('信号干扰器', 'high', CROSS + '（Blindside: "Signal Jammer" ↔ "信号干扰器"）；阵营奖励品质强化=Enhanced；游戏数据中存在"信号干扰器方案"'),
 'EMP Grenade': ('电磁脉冲手雷', 'high', '阵营奖励"电磁脉冲手雷"品质豪华=Deluxe；EMP=电磁脉冲为固定术语；游戏数据中存在"电磁脉冲手雷方案"'),
 'Frag Grenade': ('破片手雷', 'medium', '游戏数据中存在"破片手雷方案"；Frag=破片 为通用译法；该条目无品质信息可交叉验证'),
 'Hack Grenade': ('骇入手雷', 'medium', '阵营奖励"骇入手雷"品质强化=Enhanced；1.3.0 新增装备，Hack=骇入 与游戏内"骇入"状态译法一致'),
 'Throwing Knife': ('飞刀', 'medium', '阵营奖励"飞刀"品质强化=Enhanced；1.3.0 新增装备'),
 'Flechette Grenade': ('飞镖手雷', 'medium', '阵营奖励"飞镖手雷"品质强化=Enhanced；Flechette(箭形弹)≈飞镖，按品质+语义推断'),
 'Vector Grenade': ('矢量手雷', 'medium', '契约奖励中出现"矢量手雷"；Vector=矢量 字面对应；无品质信息'),
 'Green Signal Flare': ('绿色信号弹', 'medium', '契约奖励中出现"绿色信号弹"；字面对应；无品质信息'),
}
for size, zh_size in (('24XS', '24XS'), ('16XS', '16XS'), ('8XS', '8XS')):
    for en_t, zh_t in (('Ammo Pack', '弹药包'), ('Med Pack', '医疗包'), ('Sneak Pack', '潜行包'), ('Base Pack', '基础包')):
        for plus in ('', '+'):
            MANUAL[f'{size} {en_t}{plus}'] = (f'{zh_size}{zh_t}{plus}', None, None)

def mdb_effect(page, name, rarity):
    nn = n(name); r = rarity.lower()
    if page in ('Implants', 'Shields'):
        c = [x for x in MDB['implants'] if n(x['name']) == nn]
        c2 = [x for x in c if x['rarity'] == r] or c
        return (c2[0]['trait'], 'marathondb implants') if c2 and c2[0].get('trait') else (None, None)
    if page == 'Weapon Mods':
        c = [x for x in MDB['mods'] if n(x['name']) == nn]
        c2 = [x for x in c if x['rarity'] == r] or c
        return (c2[0]['description'], 'marathondb mods') if c2 and c2[0].get('description') else (None, None)
    if page == 'Cores':
        c = [x for x in MDB['cores'] if n(x['name']) == nn]
        return (c[0]['description'], 'marathondb cores') if c and c[0].get('description') else (None, None)
    nk = re.sub(r'key$', '', nn)
    c = [x for x in MDB['items'] if n(x['name']) in (nn, nk) or n(x['name']).replace('mechanics', "mechanic's") == nn]
    if not c and nn == n("Advanced Mechanic's Kit"): c = [x for x in MDB['items'] if x['slug'] == 'advanced-mechanics-kit']
    if not c and nn == 'selfrevive': c = [x for x in MDB['items'] if x['slug'] == 'self-revive']
    if not c and nn == 'antiviruspack': c = []
    c2 = [x for x in c if x['rarity'] == r] or c
    if c2 and c2[0].get('description'): return (c2[0]['description'].strip(), 'marathondb items')
    return (None, None)

# rows: fandom Schema Row entries + nested-template consumables
rows = list(F)
for nm, rar in (('Panacea Kit', 'Superior'), ('Self Revive', 'Superior'), ('Advanced Patch Kit', 'Deluxe'),
                ('Advanced Shield Charge', 'Deluxe'), ('Signal Jammer', 'Enhanced')):
    rows.append({'page': 'Consumables', 'tab': None, 'name': nm, 'rarity': rar, 'type': 'Consumable',
                 'icon_file': nm + '.png', 'confirmed': 'no', 'nested': True})
rows.append({'page': 'Equipment', 'tab': None, 'name': 'Advanced Ammo Crate', 'rarity': 'Deluxe', 'type': 'Equipment',
             'icon_file': 'Advanced Ammo Crate.png', 'confirmed': 'no', 'gamedata_only': True})

out = []; seen = set()
for f in rows:
    page = f['page']; cat = CAT[page]; rar = f.get('rarity') or ''
    rar_out = '' if rar == 'Unknown' else rar
    rid = f"{cat}-{slug(f['name'])}" + ('' if cat == 'weapon' or not rar_out else '-' + rar_out.lower())
    if cat == 'implant' and f.get('tab'): rid = f"{cat}-{f['tab'].lower()}-{slug(f['name'])}-{rar_out.lower()}"
    if cat == 'core' and f.get('tab'): rid = f"{cat}-{f['tab'].lower()}-{slug(f['name'])}-{rar_out.lower()}"
    assert rid not in seen, rid; seen.add(rid)
    rec = {'id': rid, 'name_en': f['name'], 'name_zh': '', 'category': cat, 'rarity': rar_out,
           'effect_en': '', 'effect_zh': '', 'icon': '', 'icon_source_url': '', 'sources': [],
           'match_confidence': 'low', 'match_note': '',
           'subcategory': f.get('tab') or f.get('type') or '', 'game_hash': '',
           'schema_confirmed_symbiosis': (f.get('confirmed') == 'yes' or bool(f.get('updated'))),
           'schema_seen_in_game_data': False, 'in_current_game_data': None}
    rec['sources'].append(FANDOM_PAGE + urllib.parse.quote(page.replace(' ', '_')))
    notes = []
    if f.get('gamedata_only'):
        rec['sources'] = []
        notes.append('Fandom 方案列表未收录；但游戏数据契约奖励中存在"高级弹药箱方案"（Advanced Ammo Crate Schema，游戏文本对），品质取自阵营奖励"高级弹药箱"=豪华；图标取自 Fandom 同名文件')
    if f.get('nested'): notes.append('Fandom 页面以嵌套模板列出此方案，但模板页不存在，仅有名称；品质取自所在分组标题')
    k = KIND.get(page)
    if k:
        c = uidx.get((k, n(f['name'])), [])
        if k == 'weapon':
            c = [u for u in c if u['tier'] == '基础型']
            rec['in_current_game_data'] = bool(c)
            if c:
                u = c[0]; rec.update(name_zh=u['name'], effect_en=u['effectEn'], effect_zh=u['effect'], game_hash=u['id'], match_confidence='high')
                notes.append(f'uesc 游戏数据（build {UB}）同一条目同时含英文名"{u["en"]}"与中文名，英文名完全一致（基础型武器）')
                rec['sources'].append(UESC + '#' + u['id'])
        else:
            c2 = [u for u in c if RZ.get(u['tier']) == rar]
            rec['in_current_game_data'] = bool(c)
            if c2:
                zs = sorted(set(u['name'] for u in c2))
                u = c2[0]
                rec.update(name_zh=u['name'], effect_en=u.get('effectEn', ''), effect_zh=u.get('effect', ''), game_hash=u['id'])
                rec['sources'].append(UESC + '#' + u['id'])
                if len(zs) == 1:
                    rec['match_confidence'] = 'high'
                    notes.append(f'uesc 游戏数据（build {UB}）同一条目含英文名+中文名，英文名与品质（{rar}={u["tier"]}）完全一致')
                else:
                    rec['match_confidence'] = 'medium'
                    notes.append(f'同名同品质在游戏数据中有多个中文名：{"/".join(zs)}，暂取第一个')
            elif c:
                u = c[0]
                rec.update(name_zh=u['name'], effect_en=u.get('effectEn', ''), effect_zh=u.get('effect', ''), game_hash='')
                rec['match_confidence'] = 'medium'
                tiers = '/'.join(sorted(set(RZ.get(x['tier'], x['tier']) for x in c)))
                notes.append(f'英文名在 uesc 游戏数据中存在，但没有 {rar} 品质（uesc 只有：{tiers}；注意 uesc 芯片每种只列一个品质）；中文名按同名条目给出（同名不同品质中文名一致），效果文本取自同名其他品质，数值可能不同')
                rec['sources'].append(UESC + '#' + u['id'])
            else:
                h = INV.get(f['name'].lower())
                if h and len(set(h)) == 1:
                    rec.update(name_zh=h[0], match_confidence='medium'); rec['sources'].append(GH)
                    notes.append(f'uesc 装备图鉴（只收录在军械库/配装/奖励记录中有依据的条目）未收录；中文名取自游戏中英文本对 "{h[0]}" ↔ "{f["name"]}"，但无法确认对应品质')
                else:
                    notes.append(f'uesc 装备图鉴（build {UB}，只收录在军械库/配装/奖励记录中有依据的条目）与游戏文本对中都找不到该英文名：可能已在当前版本移除/改名，也可能只是未被收录；无中文名')
    else:
        variants = [f['name'], f['name'].replace('Self Revive', 'Self-Revive')]
        hit = next((INV[v.lower()] for v in variants if v.lower() in INV), None)
        SENT = {'Chem Grenade': ('化学手雷', '游戏文本对句子："Toxin damage includes Chem Grenades..." ↔ "毒素伤害的来源包括化学手雷..."'),
                'Heat Grenade': ('热量手雷', '游戏文本对句子："Incendiary damage can be caused by Heat Grenades..." ↔ "燃烧伤害可通过热量手雷..."'),
                'Trap Pack': ('陷阱包', '游戏文本对句子："Down a Runner with a Trap Pack." ↔ "用陷阱包击倒一名疾行者。"')}
        if hit and len(set(hit)) == 1:
            zh = hit[0]; t = zh_tier.get(zh)
            conf = 'high'
            ev = f'uesc 站仓库 locales/en/catalog.json（站点说明为“游戏中英文本对”）中物品名 "{zh}" ↔ "{CAT_PAIRS[zh]}" 精确对应'
            if t:
                if RZ.get(t) == rar: ev += f'；游戏数据阵营奖励中该物品品质{t}={rar}，一致'
                else: conf = 'medium'; ev += f'；但游戏数据中该物品品质为{t}，与 Fandom 的 {rar} 不一致'
            rec.update(name_zh=zh, match_confidence=conf); notes.append(ev); rec['sources'].append(GH)
        elif f['name'] in SENT:
            zh, ev = SENT[f['name']]
            rec.update(name_zh=zh, match_confidence='medium'); notes.append(ev + '（来自 uesc 仓库 catalog.json；仅句中出现，未见独立物品名条目）'); rec['sources'].append(GH)
        else:
            hint = ''
            if page == 'Keys':
                loc = re.sub(r'\s*Key$', '', f['name'])
                if loc.lower() in INV: hint = f'；地点名在游戏文本对中为 "{INV[loc.lower()][0]}"（{loc}），但钥匙物品本身的中文名未找到，未自行拼接'
            notes.append('未找到可靠中文来源（uesc 游戏数据/文本对中无此物品名）' + hint)
        rec['in_current_game_data'] = None
    # game-data schema evidence
    if rec['name_zh'] and rec['name_zh'] in schema_zh:
        rec['schema_seen_in_game_data'] = True
        notes.append(f'游戏数据契约奖励中存在"{rec["name_zh"]}方案"（id {schema_zh[rec["name_zh"]]}）')
        rec['sources'].append('https://marathon.uesc.top/contracts/data.json')
    if cat == 'shield' and f['name'] == 'Reinforced Shields V1' and rec['name_zh'] and ('强化' + rec['name_zh']) in schema_zh:
        rec['schema_seen_in_game_data'] = True
        notes.append(f'游戏数据契约奖励中存在"强化{rec["name_zh"]}方案"')
        rec['sources'].append('https://marathon.uesc.top/contracts/data.json')
    if not rec['effect_en']:
        e, src = mdb_effect(page, f['name'], rar)
        if e:
            rec['effect_en'] = e; notes.append(f'英文效果取自 {src}（数据约 2026-08，可能过时）')
            rec['sources'].append('https://api.marathondb.gg/api/' + src.split()[-1])
    # icon
    fn = (f.get('icon_file') or '').replace('_', ' ')
    ii = IMG.get(fn)
    if ii:
        rec['icon_source_url'] = ii['url'] + ('&' if '?' in ii['url'] else '?') + 'format=original'
        rec['icon'] = f'icons/{rid}.png'
    rec['match_note'] = '；'.join(x for x in notes if x)
    out.append(rec)

json.dump(out, open(OUT + '/items.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
# stats
st = collections.Counter((r['category'], r['match_confidence'], bool(r['name_zh'])) for r in out)
for k, v in sorted(st.items()): print(k, v)
print('total', len(out), 'confirmed', sum(r['schema_confirmed_symbiosis'] for r in out), 'gamedata-schema', sum(r['schema_seen_in_game_data'] for r in out))
print('in_current False', collections.Counter(r['category'] for r in out if r['in_current_game_data'] is False))
used = set(rec['name_zh'] for rec in out)
print('game-data schemas not in list:', [z for z in schema_zh if z not in used and '强化' + z not in used and z != '强化加固护盾V1'])
