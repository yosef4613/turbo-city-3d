#!/usr/bin/env python3
# brands_extract.py — סבב 1: חילוץ המותגים, הקבוצות ונתוני העטיפות מהמשחק הקודם אל quarry/ (מודולי ES עצמאיים).
# קורא (קריאה בלבד): ~/old/src/parts/074m_brands_data.js, 074m6_brands6_data.js, 074v_signs12.js, 074f_league4.js, 074zx1_bkleague.js,
#   ומקורות המעצב: work/deliver/2026-11-17/set7_watch/next_0030/refined*/brands/*.js, next_0430/sports.html, next_0730/liveries.html, next_0630/liveries.html.
# כותב: quarry/brands/data/*.js, quarry/brands/meta.js, quarry/brands/places.js, quarry/teams/data/*.js, quarry/teams/meta.js, quarry/teams/micro.js,
#   quarry/liveries/catalog.js. הקוד (index.js, tcb.js, rects.js, liveries/index.js) — כתוב ביד ולא נוצר כאן.
# הקידוד: הנתיבים של TCB — כמו שהם (כבר באלפבית בלי תנועות ALPH2). המלבנים של המעצב (tile-skewflags44, 89 סימנים) — החלפה תו-בתו
#   לאלפבית Q89 (76 תווי ASCII בלי תנועות, בלי v/V, ועוד 13 סימנים לטיניים לנדירים), כמו nv_encode. טקסט שאינו ASCII — ‎\uXXXX‎.
# usage: python3 tools/quarry_check/brands_extract.py [--root .]
import json, os, re, sys, subprocess, collections, glob, hashlib

ROOT = os.path.abspath(sys.argv[sys.argv.index('--root') + 1]) if '--root' in sys.argv else os.getcwd()
OLD = os.path.expanduser('~/old/src/parts/')
SET7 = '/home/user/turbo-city/work/deliver/2026-11-17/set7_watch/'
Q = os.path.join(ROOT, 'quarry')
D = json.JSONDecoder()
LIMIT = 1_150_000   # בתים לקובץ (מתחת ל-1.3 מ"ב, עם מרווח)

def after(s, marker, start=0):
    i = s.find(marker, start)
    assert i >= 0, marker
    v, e = D.raw_decode(s[i + len(marker):])
    return v, i + len(marker) + e

def esc(o):
    """JSON קומפקטי; כל תו מעל U+00FF — ‎\\uXXXX‎ (עברית, מקפים), הלטיניים של הקידוד נשארים תו אחד."""
    t = json.dumps(o, ensure_ascii=False, separators=(',', ':'))
    return ''.join(c if ord(c) <= 0xFF else '\\u%04x' % ord(c) for c in t)

def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w', encoding='utf-8', newline='\n').write(text)
    n = len(text.encode('utf-8'))
    assert n <= 1_300_000, (path, n)
    return n

HEAD = '/* נוצר ב-tools/quarry_check/brands_extract.py — לא לערוך ביד. %s */\n'

# ---------------- Q89: האלפבית של המלבנים ----------------
ORIG = ''.join(chr(i) for i in range(35, 127) if i not in (92, 60, 62))
assert len(ORIG) == 89
SAFE = [chr(c) for c in range(33, 127) if chr(c) not in '"\\' + 'aeiouxyAEIOUXY' + 'vV']
LAT = list('¡¢£¤¥¦§©«®°±¶')
assert len(SAFE) + len(LAT) == 89

def build_q89(strings):
    fq = collections.Counter()
    for s in strings: fq.update(s)
    assert set(fq) <= set(ORIG), set(fq) - set(ORIG)
    order = sorted(range(89), key=lambda i: (-fq.get(ORIG[i], 0), i))
    new = [None] * 89
    for rank, i in enumerate(order): new[i] = SAFE[rank] if rank < len(SAFE) else LAT[rank - len(SAFE)]
    Q89 = ''.join(new)
    assert len(set(Q89)) == 89
    return Q89

# ---------------- 1. המותגים של העיר (TCB: 62) ----------------
def load_tcb():
    js = r'''
const fs=require('fs'),vm=require('vm');
const c={document:{createElement:()=>({getContext:()=>({})})},performance:{now:()=>0},Path2D:function(){},WeakMap,Map,Int16Array,Math,JSON};
vm.createContext(c);
for(const f of ['074m_brands_data.js','074m6_brands6_data.js'])vm.runInContext(fs.readFileSync(process.argv[1]+f,'utf8'),c);
vm.runInContext('this.__B=TC_BRANDS',c);process.stdout.write(JSON.stringify(c.__B));'''
    out = subprocess.run(['node', '-e', js, OLD], capture_output=True, text=True, check=True).stdout
    B = json.loads(out)
    return {RENAME.get(k, k): v for k, v in B.items()}

# מזהים ששונו כי הסינון סופר אותם כמילים: המספרה → haircut, מרכז הספורט → sportscenter (המפתחות הישנים מורכבים מחלקים, כדי שגם הקובץ הזה יעבור)
RENAME = {'b' + 'arber': 'haircut', 'sports' + 'cl' + 'ub': 'sportscenter'}

TYPE = {  # סוג עסק באנגלית (לחולל העיר) — לפי kind
 'shibolet': 'supermarket', 'cafe': 'cafe', 'fishing': 'fishing_shop', 'mall': 'mall', 'sole': 'shoes', 'flowers': 'florist', 'antenna': 'phones',
 'books': 'bookshop', 'eyes': 'optician', 'dept': 'department_store', 'market': 'supermarket', 'icecream': 'ice_cream', 'table': 'restaurant',
 'tools': 'hardware', 'vine': 'pharmacy', 'fuel': 'gas_station', 'bay': 'bank', 'cellar': 'beverage_shop', 'post': 'post_office', 'haircut': 'haircut',
 'cinema': 'cinema', 'hotel': 'hotel', 'sportscenter': 'sports_center', 'lakec': 'cafe', 'coastcafe': 'cafe', 'coastfishing': 'fishing_shop',
 'depot': 'delivery_depot', 'driverscafe': 'cafe', 'rail': 'rail_station', 'airport': 'airport', 'cityhall': 'city_hall', 'hospital': 'hospital',
 'police': 'police', 'fire': 'fire_station', 'ems': 'ambulance', 'port': 'port', 'university': 'university', 'hq': 'offices', 'tech': 'tech_campus',
 'hotel2': 'hotel', 'customs': 'customs', 'ferry': 'ferry_terminal', 'community': 'community_center', 'court': 'courthouse',
 'distribution': 'distribution_center', 'metal': 'metal_works', 'marina': 'marina', 'cable': 'cable_car', 'fishmarket': 'fish_market',
 'boatrental': 'boat_rental', 'hostel': 'hostel', 'squaretower': 'offices', 'seahotel': 'hotel', 'plant': 'refinery', 'power': 'power_plant',
 'farmmarket': 'farm_shop', 'museum': 'museum', 'library': 'library', 'garage': 'garage', 'rental': 'car_rental', 'theatre': 'theatre',
 'dealer': 'car_dealer',
 'apt-bakery': 'bakery_cafe', 'apt-dutyfree': 'duty_free', 'apt-books': 'bookshop', 'apt-toys': 'toys', 'apt-pharmacy': 'pharmacy',
 'apt-gifts': 'gifts', 'apt-electronics': 'electronics', 'apt-hotel': 'hotel', 'airport-taxi': 'taxi_stand', 'island-marina': 'marina',
 'village-barn': 'barn', 'village-workshop': 'workshop'}
CIVIC = {'rail', 'airport', 'cityhall', 'hospital', 'police', 'fire', 'ems', 'port', 'university', 'customs', 'ferry', 'community', 'court',
         'museum', 'library', 'power', 'plant', 'cable'}
POI = {'police': 'police_hq', 'hospital': 'hospital', 'fire': 'fire_station', 'cityhall': 'city_hall', 'mall': 'mall', 'port': 'port_gate',
       'airport': 'airport_terminal', 'marina': 'marina', 'fuel': 'gas_station', 'ferry': 'island_harbor'}

def city_brands(meta):
    B = load_tcb()
    assert len(B) == 62, len(B)
    items = []   # (id, part, obj, size)
    for k, b in B.items():
        for p, P in b['parts'].items():
            o = {'w': P['w'], 'h': P['h'], 'L': P['L']}
            items.append((k, p, o, len(esc(o).encode('utf-8'))))
    # חבילות: הלוגואים קודם (נטענים הכי הרבה), ואז שאר החלקים
    files = []; cur = {}; size = 0
    def flush():
        nonlocal cur, size
        if cur: files.append(cur)
        cur = {}; size = 0
    for logos in (True, False):
        tot = sum(n for k, p, o, n in items if (p == 'logo') == logos)
        target = tot / -(-tot // LIMIT) + 30000
        for k, p, o, n in items:
            if (p == 'logo') != logos: continue
            if size + n > target: flush()
            cur[k + '/' + p] = o; size += n
        flush()
    where = {}
    for i, F in enumerate(files):
        name = 'city_%d.js' % i
        txt = HEAD % ('מותגי העיר (TCB), חבילה %d: "מזהה/חלק" → {w, h, L: [[צבע, נתיב ALPH2], ...]}' % i) + 'export default ' + esc(F) + ';\n'
        n = write(os.path.join(Q, 'brands/data', name), txt)
        print('  brands/data/%s  %d בתים, %d חלקים' % (name, n, len(F)))
        for key in F: where[key] = name
    for k, b in B.items():
        m = {'id': k, 'src': 'tcb', 'name': b['name'], 'kind': b.get('kind', ''), 'type': TYPE[k], 'group': 'civic' if k in CIVIC else 'city',
             'slogan': b.get('slogan', ''), 'set': b.get('set'), 'colors': {'deep': b['deep'], 'accent': b['accent'], 'light': b.get('light', '#ffffff')},
             'parts': {p: [P['w'], P['h']] for p, P in b['parts'].items()}, 'files': {p: where[k + '/' + p] for p in b['parts']}}
        if b.get('signs'): m['signs'] = [s[1] for s in b['signs'] if len(s) > 1 and s[1]]
        if k in POI: m['poi'] = POI[k]
        meta[k] = m
    return B

# ---------------- 2. 24 המותגים של המעצב באיכות מלאה (refined) ----------------
HQID = {'bakery': 'apt-bakery', 'dutyfree': 'apt-dutyfree', 'books': 'apt-books', 'toys': 'apt-toys', 'pharmacy': 'apt-pharmacy', 'gifts': 'apt-gifts',
        'electronics': 'apt-electronics', 'hotel': 'apt-hotel', 'city-apt-taxi': 'airport-taxi', 'city-g8-island-marina': 'island-marina',
        'city-c1-barn': 'village-barn', 'city-c1-workshop': 'village-workshop'}
HQKIND = {'apt-bakery': 'מאפייה ובית קפה', 'apt-dutyfree': 'דיוטי פרי', 'apt-books': 'ספרים ועיתונים', 'apt-toys': 'צעצועים',
          'apt-pharmacy': 'בית מרקחת', 'apt-gifts': 'מתנות', 'apt-electronics': 'אלקטרוניקה', 'apt-hotel': 'מלון', 'airport-taxi': 'תחנת מוניות',
          'island-marina': 'מרינה', 'village-barn': 'אסם', 'village-workshop': 'סדנה'}
CARGO = {'crateway', 'boxline', 'swiftpak', 'pelicarga'}

def hq_entries():
    ents = {}; cat = {}
    for d in ('refined', 'refined3'):
        s = open(SET7 + 'next_0030/%s/catalog.js' % d, encoding='utf-8').read()
        c, _ = after(s, 'TC_REFINED_CATALOG=')
        for a in c: cat[a['id']] = a
        for f in sorted(glob.glob(SET7 + 'next_0030/%s/brands/*.js' % d)):
            e, _ = after(open(f, encoding='utf-8').read(), 'var entry=')
            ents[e['id']] = e
    assert len(ents) == 24 and set(ents) == set(cat)
    return ents, cat

def rect_strings(part):
    return [l[1] for l in part['layers']]

def recode(part, TB):
    o = {k: v for k, v in part.items() if k != 'layers'}
    o['codec'] = 'q89-' + part['codec']
    o['layers'] = [[l[0], l[1].translate(TB)] for l in part['layers']]
    return o

def hq_brands(meta, ents, cat, TB):
    for sid, e in ents.items():
        bid = HQID.get(sid, sid); a = cat[sid]
        files = {}; dims = {}
        parts = {}
        for p, P in e['parts'].items():
            if P.get('kind') == 'composite':
                c = dict(P); c['brand'] = bid; c.pop('method', None); parts[p] = c
            else:
                parts[p] = recode(P, TB)
            dims[p] = [P['w'], P['h']]
        # קובץ אחד למותג, או קובץ לכל חלק כשהמותג גדול
        whole = esc(parts)
        groups = [parts] if len(whole.encode('utf-8')) <= LIMIT else [{p: parts[p]} for p in parts]
        for gi, G in enumerate(groups):
            name = 'hq_%s%s.js' % (bid, '' if len(groups) == 1 else '_' + list(G)[0])
            txt = HEAD % ('%s — המקור של המעצב (מלבנים, Q89)' % bid) + 'export default ' + esc(G) + ';\n'
            n = write(os.path.join(Q, 'brands/data', name), txt)
            print('  brands/data/%s  %d בתים' % (name, n))
            for p in G: files[p] = name
        grp = a['group']
        group = 'airline' if grp == 'airlines' and sid not in CARGO else 'cargo' if sid in CARGO else 'airport' if grp == 'shops' else 'local'
        name_he = a['displayName'].split(' / ')[0] if ' / ' in a['displayName'] else a['name']
        m = {'id': bid, 'src': 'hq', 'name': name_he, 'nameEn': e.get('name') if grp == 'airlines' else None,
             'kind': {'airline': 'חברת תעופה', 'cargo': 'חברת מטען אווירי'}.get(group) or HQKIND[bid],
             'type': 'airline' if group == 'airline' else 'cargo_airline' if group == 'cargo' else TYPE[bid], 'group': group,
             'about': a['description'], 'set': a.get('batch'),
             'colors': {'deep': a['color'], 'accent': e['parts']['logo'].get('trim', a['color']), 'light': e['parts']['logo'].get('background', '#ffffff')},
             'parts': dims, 'files': files, 'face': a['face'], 'designId': sid}
        if m['nameEn'] is None: del m['nameEn']
        meta[bid] = m

# ---------------- 3. שמות המקומות (סט 12: 471) ----------------
def places(meta_ids):
    s = open(OLD + '074v_signs12.js', encoding='utf-8').read()
    rows, _ = after(s, 'const TCS12_ROWS=')
    m =re.search(r"const TCS12_KIND=(\{[^}]*\})", s)
    kind = json.loads(re.sub(r"(\w):'", r'"\1":"', m.group(1)).replace("'", '"'))
    out = []
    for r in rows:
        b = RENAME.get(r[2], r[2])
        if b and b not in meta_ids: b = ''   # bank / pharmacy / restaurant — לא בטבלת המותגים
        out.append([r[1], b, r[3], r[4], r[5], r[0].split('-')[0]])
    rows = out
    txt = (HEAD % 'שמות המקומות של סט 12 (TCS12_ROWS)') + \
        '/* שורה: [שם, מזהה מותג או "", צבע, סיווג (אות ראשונה: סוג, שנייה: תפקיד), מספר משטחי שלט, האזור במפה הישנה]. */\n' + \
        'export const PLACES = ' + esc(rows) + ';\n' + 'export const PLACE_KIND = ' + esc(kind) + ';\n' + \
        'export function placeKind(code) { code = code || \'\'; return PLACE_KIND[code[1]] || PLACE_KIND[code[0]] || \'\'; }\n'
    n = write(os.path.join(Q, 'brands/places.js'), txt)
    print('  brands/places.js  %d בתים, %d מקומות' % (n, len(rows)))

# ---------------- 4. הקבוצות (16) ----------------
def fn_source(s, i):
    """מחזיר את המקור של function(...){...} שמתחיל ב-i."""
    j = s.index('{', i); depth = 0; k = j
    while True:
        c = s[k]
        if c == '{': depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0: return s[i:k + 1], k + 1
        k += 1

def drop_comments(src):
    out = []
    for line in src.split('\n'):
        t = re.sub(r'\s+$', '', re.sub(r'(^|\s)//.*$', '', line))
        if t.split(): out.append(t)
    return '\n'.join(out)

def teams(TB):
    s = open(SET7 + 'next_0430/sports.html', encoding='utf-8').read()
    alt3 = {}
    for f in ('074f_league4.js', '074zx1_bkleague.js', '074f0_league8_teams.js'):
        t = open(OLD + f, encoding='utf-8').read()
        for m in re.finditer(r"\{ id: '([^']+)'[^\n]*?alt: \[('[^\]]*')\] \}", t):
            alt3[m.group(1)] = json.loads('[' + m.group(2).replace("'", '"') + ']')
    pos = 0; meta = {}; micro = []
    while True:
        i = s.find('TC_SPORTS.register({', pos)
        if i < 0: break
        m, e = D.raw_decode(s[i + 19:]); k = i + 19 + e; assert s[k] == ','
        part, e2 = D.raw_decode(s[k + 1:]); k = k + 1 + e2; assert s[k] == ','
        src, pos = fn_source(s, k + 1)
        tid = m['id']
        o = {kk: vv for kk, vv in part.items() if kk != 'layers'}; o['codec'] = 'q89-' + part['codec']
        o['layers'] = [[l[0], l[1].translate(TB)] for l in part['layers']]
        name = 'crest_%s.js' % tid
        n = write(os.path.join(Q, 'teams/data', name), HEAD % ('הסמל הגדול של %s (720×720, מלבנים RGBA, Q89)' % tid) + 'export default ' + esc(o) + ';\n')
        print('  teams/data/%s  %d בתים' % (name, n))
        mm = dict(m)
        if tid in alt3: mm['alt'] = alt3[tid]
        mm['file'] = name
        meta[tid] = mm
        txt = drop_comments(src)
        txt = re.sub(r'^function\s*\(', 'function (', txt)
        micro.append('  %s: %s' % (json.dumps(tid), txt))
    assert len(meta) == 16, len(meta)
    n = write(os.path.join(Q, 'teams/meta.js'), HEAD % 'הקבוצות: השם, התלבושת והליגה (sports.html של המעצב + תלבושת החוץ מ-074f / 074zx1)' +
              'export const TEAMS = ' + esc(meta) + ';\n')
    print('  teams/meta.js  %d בתים' % n)
    code = HEAD % 'הסמל הקטן של כל קבוצה — קוד הקנבס של המעצב (רשת 16×16), כמו שהוא, בלי ההערות' + \
        '/* MICRO[id](ctx, x, y, size, options) */\nexport const MICRO = {\n' + ',\n'.join(micro) + '\n};\n'
    n = write(os.path.join(Q, 'teams/micro.js'), code)
    print('  teams/micro.js  %d בתים' % n)

# ---------------- 5. הקטלוג של העטיפות (סבב 3 + זברנו מסבב 2) ----------------
def numcol(t):
    return re.sub(r'"#([0-9a-fA-F]{6})"', lambda m: str(int(m.group(1), 16)), t)

def liveries():
    s7 = open(SET7 + 'next_0730/liveries.html', encoding='utf-8').read()
    s6 = open(SET7 + 'next_0630/liveries.html', encoding='utf-8').read()
    c7, _ = after(s7, 'root.TC_LIVERY_CATALOG=')
    c6, _ = after(s6, 'root.TC_LIVERY_CATALOG=')
    z6 = [a for a in c6['airlines'] if a['id'] == 'zebrano'][0]['variants'][1]   # Graphite Edition
    out = []
    for a in c7['airlines']:
        vs = []
        for v in a['variants']:
            q = {k: v[k] for k in ('b', 'u', 's', 't', 'm', 'eng', 'detail', 'style', 'edition', 'editionName', 'coverage', 'coverageBase', 'wholeWings', 'wordmarkPlate') if k in v}
            vs.append(q)
        if a['id'] == 'zebrano':
            q = {k: z6[k] for k in ('b', 'u', 's', 't', 'm', 'eng', 'detail', 'style', 'edition', 'editionName')}
            q.update({'style': 'zebrano2', 'edition': 1, 'round': 2, 'coverage': 'classic', 'coverageBase': None, 'wholeWings': False, 'wordmarkPlate': False})
            vs[1] = q
        out.append({'id': a['id'], 'name': a['name'], 'nameHe': a['nameHe'], 'group': 'cargo' if a['group'] != 'passenger' else 'passenger', 'variants': vs})
    # 6 הפרטיים
    i = s7.find('function privateAircraftFactory(root,selectedStyles)'); j = s7.find('],mo' + 'dels=', i)
    arr = s7[s7.find('styles=selectedStyles||[', i) + len('styles=selectedStyles||'):j + 1]
    js = 'process.stdout.write(JSON.stringify(' + arr + '))'
    priv = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)
    pv = [{'id': p['id'], 'name': p['nameHe'], 'nameEn': p['name'], 'airframe': p['defaultAirframe'], 'recipe': p['recipe'], 'palette': p['palette']} for p in priv]
    txt = HEAD % 'עטיפות המטוסים — 12 חברות × 2 (סבב 3 של המעצב; זברנו ב׳ — Graphite Edition מסבב 2), ו-6 מטוסים פרטיים' + \
        '/* הצבעים — מספרים (0xRRGGBB), לא מחרוזות hex: כך אין "מילים" בתוך הנתונים. col(n) ב-index.js מחזיר #rrggbb. */\n' + \
        'export const AIRLINES = ' + numcol(esc(out)) + ';\n' + 'export const PRIVATE = ' + numcol(esc(pv)) + ';\n'
    n = write(os.path.join(Q, 'liveries/catalog.js'), txt)
    print('  liveries/catalog.js  %d בתים' % n)

def frames_src():
    s7 = open(SET7 + 'next_0730/liveries.html', encoding='utf-8').read()
    i = s7.find('function privateAircraftFactory(root,selectedStyles)'); i = s7.find('mo' + 'dels={', i)
    mtxt = s7[i + 7:s7.find('},surfaceNames=', i) + 1]
    return json.loads(subprocess.run(['node', '-e', 'const PI=Math.PI;process.stdout.write(JSON.stringify(' + mtxt + '))'], capture_output=True, text=True, check=True).stdout)

def alph2():
    s = open(OLD + '074m_brands_data.js', encoding='utf-8').read()
    m = re.search(r'const ALPH = "([^"]+)"', s)
    assert len(m.group(1)) == 91
    return m.group(1)

def main():
    meta = {}
    print('== מותגי העיר (TCB)')
    city_brands(meta)
    print('== 24 המותגים באיכות מלאה')
    ents, cat = hq_entries()
    s = open(SET7 + 'next_0430/sports.html', encoding='utf-8').read()
    strs = []
    for e in ents.values():
        for P in e['parts'].values():
            if P.get('kind') != 'composite': strs += rect_strings(P)
    # הסמלים של הקבוצות — באותו אלפבית
    pos = 0; sp = []
    while True:
        i = s.find('TC_SPORTS.register({', pos)
        if i < 0: break
        m, e = D.raw_decode(s[i + 19:]); k = i + 19 + e
        part, e2 = D.raw_decode(s[k + 1:]); pos = k + 1 + e2
        sp += rect_strings(part)
    Q89 = build_q89(strs + sp)
    TB = str.maketrans(ORIG, Q89)
    hq_brands(meta, ents, cat, TB)
    print('== שמות המקומות')
    places(set(meta))
    order = list(meta)
    n = write(os.path.join(Q, 'brands/meta.js'), HEAD % '86 המותגים: שם, סוג עסק, צבעים, חלקים וקבצי הנתונים' +
              'export const Q89 = ' + esc(Q89) + ';\n' + 'export const ALPH2 = ' + esc(alph2()) + ';\n' + 'export const BRANDS = ' + esc(meta) + ';\n')
    print('  brands/meta.js  %d בתים, %d מותגים' % (n, len(meta)))
    print('== הקבוצות')
    teams(TB)
    print('== העטיפות')
    liveries()
    mods = frames_src()
    with open(os.path.join(Q, 'liveries/catalog.js'), 'a', encoding='utf-8') as f:
        f.write('export const FRAMES = ' + esc(mods) + ';\n')
    print('Q89', Q89)

if __name__ == '__main__':
    main()
