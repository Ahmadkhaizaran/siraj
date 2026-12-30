"""Downloads Quran meaning translations from QuranEnc (free in apps when the source is named)
into public/quran/tr/{code}/{surah}.json, one string per ayah. Runs on GitHub Actions only.
KEYS maps Siraj's language code to a QuranEnc translation key; empty means: only list the keys."""
import json, os, sys, time, urllib.request
API = 'https://quranenc.com/api/v1'
LANGS = ['tr','fa','hi','id','fr','it','es','ru']
def get(url):
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Siraj-translations/1.0', 'Accept': 'application/json'}), timeout=60) as r: return json.load(r)
        except Exception as e:
            print('retry', url, e); time.sleep(3 + i * 3)
    sys.exit('failed ' + url)
lst = get(API + '/translations/list')['translations']
for t in lst:
    if t.get('language_iso_code') in LANGS or t['key'].split('_')[0] in ('italian','russian','persian'):
        print('KEY', t['language_iso_code'], t['key'], '|', t.get('title'), '|', t.get('version'), '|', t.get('last_update'))
keys = json.loads(os.environ.get('KEYS') or '{}')
for code, key in keys.items():
    out = f'public/quran/tr/{code}'
    os.makedirs(out, exist_ok=True)
    for s in range(1, 115):
        rows = get(f'{API}/translation/sura/{key}/{s}')['result']
        rows.sort(key=lambda r: int(r['aya']))
        with open(f'{out}/{s}.json', 'w', encoding='utf-8') as f:
            json.dump([r['translation'].strip() for r in rows], f, ensure_ascii=False, separators=(',', ':'))
    print('done', code, key)
