#!/usr/bin/env python3
"""Fill Kannada catalogue names (products, categories, stores, home tabs) for
the customer app's Kannada mode. Free and local: IndicTrans2 (AI4Bharat) for
translation, indic-transliteration for Kanglish search aliases. Only catalogue
names leave your machine's database; no user data, no paid API.

Rules
  * Never overwrites a human (admin) translation: rows with origin 'human' are
    skipped, and the database refuses machine writes over them anyway.
  * Brand names stay English: "Nandini Toned Milk 500 ml" -> "Nandini ... 500 ml".
    Brand = brands.name for products with a brand_id, else the longest prefix in
    packages/localization/brands.json.
  * Pack sizes and numbers stay exactly as written; a title that loses one is
    dropped (the app keeps showing English).
  * Default is a dry run that only writes a review CSV. --apply publishes.

Engines
  indictrans2  translate with ai4bharat/indictrans2-en-indic-dist-200M (needs
               requirements-indictrans2.txt; run locally or on Colab).
  drafts       reuse packages/localization/drafts/kn-product-names.json with the
               brand put back in English (no model needed).

Input
  --from-db    read the catalogue through Supabase REST (SUPABASE_URL +
               SUPABASE_SERVICE_ROLE_KEY in the environment; never committed).
  --input-csv  columns entity,id,english[,brand] instead of the database.

Examples
  python translate_catalogue.py --from-db --engine indictrans2 --out review.csv
  python translate_catalogue.py --from-db --engine indictrans2 --apply
  python translate_catalogue.py --input-csv names.csv --engine drafts --out review.csv
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOCALIZATION = ROOT / 'packages' / 'localization'
ACTOR = 'indictrans2'
KANNADA = re.compile('[ಀ-೿]')
NUMBER = re.compile(r'\d+(?:\.\d+)?')
# Trailing pack size kept verbatim: ", 500 ml", "1 kg Pouch", "(5 Slices)", "2 Ltr Pouch".
PACK = re.compile(r'(?:[,(]\s*|\s+)\d[\d.,]*\s*(?:ml|l|ltr|g|gm|kg|pc|pcs|sheets?|slices?)\b.*$', re.I)


@dataclass
class Row:
    entity: str
    id: str
    english: str
    brand: str = ''
    existing_origin: str | None = None
    existing_source: str | None = None
    revision: int = 0
    kannada: str = ''
    aliases: list[str] = field(default_factory=list)
    action: str = ''


def load_brands(rows: list[Row]) -> list[str]:
    listed = json.loads((LOCALIZATION / 'brands.json').read_text())['brands']
    from_db = [r.brand for r in rows if r.brand]
    return sorted(set(listed + from_db), key=len, reverse=True)


def split_brand(name: str, brand: str, brands: list[str]) -> tuple[str, str]:
    for candidate in ([brand] if brand else []) + brands:
        if candidate and name.lower().startswith(candidate.lower()) and (len(name) == len(candidate) or not name[len(candidate)].isalnum()):
            return name[:len(candidate)], name[len(candidate):].strip()
    return '', name


def split_pack(text: str) -> tuple[str, str]:
    match = PACK.search(text)
    return (text[:match.start()].strip(), text[match.start():].strip(' ,')) if match else (text, '')


def numbers(text: str) -> list[str]:
    return sorted(NUMBER.findall(text))


def valid(english: str, kannada: str) -> bool:
    return bool(kannada) and '\n' not in kannada and bool(KANNADA.search(kannada)) and numbers(english) == numbers(kannada)


def kanglish(kannada: str) -> str:
    """ಸಕ್ಕರೆ -> sakkare, the spelling people type."""
    from indic_transliteration import sanscript
    from indic_transliteration.sanscript import transliterate
    words = [w for w in kannada.split() if KANNADA.search(w)]
    latin = transliterate(' '.join(words), sanscript.KANNADA, sanscript.ITRANS)
    # ITRANS marks short e/o as è/ò and long vowels/retroflex in capitals; people type plain letters.
    latin = unicodedata.normalize('NFKD', latin).encode('ascii', 'ignore').decode().lower()
    latin = latin.replace('aa', 'a').replace('ii', 'i').replace('uu', 'u')
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z ]+', '', latin)).strip()


# ---------------------------------------------------------------- engines ---

class IndicTrans2:
    MODEL = 'ai4bharat/indictrans2-en-indic-dist-200M'

    def __init__(self) -> None:
        import torch
        from IndicTransToolkit.processor import IndicProcessor
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer
        self.torch = torch
        self.device = 'cuda' if torch.cuda.is_available() else 'cpu'
        self.tokenizer = AutoTokenizer.from_pretrained(self.MODEL, trust_remote_code=True)
        self.model = AutoModelForSeq2SeqLM.from_pretrained(self.MODEL, trust_remote_code=True).to(self.device).eval()
        self.processor = IndicProcessor(inference=True)

    def translate(self, texts: list[str]) -> list[str]:
        out: list[str] = []
        for start in range(0, len(texts), 32):
            batch = self.processor.preprocess_batch(texts[start:start + 32], src_lang='eng_Latn', tgt_lang='kan_Knda')
            enc = self.tokenizer(batch, truncation=True, padding='longest', return_tensors='pt').to(self.device)
            with self.torch.no_grad():
                gen = self.model.generate(**enc, num_beams=5, max_length=128, min_length=0)
            decoded = self.tokenizer.batch_decode(gen, skip_special_tokens=True, clean_up_tokenization_spaces=True)
            out += self.processor.postprocess_batch(decoded, lang='kan_Knda')
        return out


def translate_rows(rows: list[Row], engine: str, brands: list[str]) -> None:
    pending = []
    for row in rows:
        brand, rest = split_brand(row.english, row.brand, brands) if row.entity == 'product' else ('', row.english)
        body, pack = split_pack(rest)
        pending.append((row, brand, body, pack))
    if engine == 'drafts':
        drafts = json.loads((LOCALIZATION / 'drafts' / 'kn-product-names.json').read_text())['names']
        for row, brand, body, pack in pending:
            draft = drafts.get(row.english, '')
            if not draft:
                continue
            if brand:  # the draft spells the brand in Kannada: put the English brand back
                words = draft.split()
                draft = ' '.join([brand] + words[len(brand.split()):])
            row.kannada = draft
    else:
        model = IndicTrans2()
        bodies = [body for _, _, body, _ in pending if body]
        translated = iter(model.translate(bodies))
        for row, brand, body, pack in pending:
            kannada = next(translated) if body else ''
            row.kannada = ' '.join(part for part in (brand, kannada, pack) if part).strip()
    for row in rows:
        if not valid(row.english, row.kannada):
            row.kannada, row.action = '', row.action or 'skip: no valid Kannada (keeps English)'
            continue
        alias = kanglish(row.kannada)
        row.aliases = [alias] if len(alias) >= 2 else []


# ---------------------------------------------------------------- input -----

def rest_get(path: str) -> list[dict]:
    import requests
    url, key = os.environ['SUPABASE_URL'].rstrip('/'), os.environ['SUPABASE_SERVICE_ROLE_KEY']
    rows, start = [], 0
    while True:
        res = requests.get(f'{url}/rest/v1/{path}', headers={'apikey': key, 'Authorization': f'Bearer {key}', 'Range': f'{start}-{start + 999}'}, timeout=60)
        res.raise_for_status()
        page = res.json()
        rows += page
        if len(page) < 1000:
            return rows
        start += 1000


def read_db() -> list[Row]:
    brands = {b['id']: b['name'] for b in rest_get('brands?select=id,name')}
    rows = [Row('product', p['id'], p['name'], brands.get(p.get('brand_id'), ''))
            for p in rest_get('products?select=id,name,brand_id&approval_status=eq.approved&order=id')]
    rows += [Row('category', c['id'], c['name']) for c in rest_get('categories?select=id,name&order=id')]
    rows += [Row('store', s['id'], s['name']) for s in rest_get('stores?select=id,name&order=id')]
    rows += [Row('home_tab', t['id'], t['name']) for t in rest_get('home_tabs?select=id,name&order=id')]
    existing = {(t['entity'], t['entity_id']): t for t in rest_get(
        'localization_translations?select=entity,entity_id,source,origin,revision&locale=eq.kn&entity=in.(product,category,store,home_tab)')}
    for row in rows:
        saved = existing.get((row.entity, row.id))
        if saved:
            row.existing_origin = saved.get('origin')
            row.existing_source = (saved.get('source') or {}).get('name')
            row.revision = saved['revision']
    return rows


def read_csv(path: str) -> list[Row]:
    with open(path, newline='', encoding='utf-8') as f:
        return [Row(r['entity'], r['id'], r['english'], r.get('brand', '')) for r in csv.DictReader(f)]


# ---------------------------------------------------------------- main ------

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--from-db', action='store_true')
    source.add_argument('--input-csv')
    parser.add_argument('--engine', choices=['indictrans2', 'drafts'], default='indictrans2')
    parser.add_argument('--out', default='catalogue-kn-review.csv')
    parser.add_argument('--refresh', action='store_true', help='re-translate machine rows that are already current')
    parser.add_argument('--apply', action='store_true', help='publish (default is a dry run that only writes the CSV)')
    args = parser.parse_args()

    rows = read_db() if args.from_db else read_csv(args.input_csv)
    for row in rows:
        if row.existing_origin == 'human':
            row.action = 'skip: edited by admin'
        elif row.existing_source == row.english and not args.refresh:
            row.action = 'skip: already translated'
    todo = [r for r in rows if not r.action]
    translate_rows(todo, args.engine, load_brands(rows))
    for row in todo:
        row.action = row.action or ('publish' if args.apply else 'would publish')

    with open(args.out, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['entity', 'id', 'english', 'brand_kept_english', 'kannada', 'kanglish_alias', 'action'])
        brands = load_brands(rows)
        for r in rows:
            brand = split_brand(r.english, r.brand, brands)[0] if r.entity == 'product' else ''
            writer.writerow([r.entity, r.id, r.english, brand, r.kannada, ' | '.join(r.aliases), r.action])
    print(f'{len(rows)} rows -> {args.out} ({sum(1 for r in todo if r.kannada)} translated, {sum(1 for r in rows if r.action.startswith("skip"))} skipped)')

    if args.apply:
        import requests
        url, key = os.environ['SUPABASE_URL'].rstrip('/'), os.environ['SUPABASE_SERVICE_ROLE_KEY']
        ready = [r for r in todo if r.kannada]
        for start in range(0, len(ready), 100):
            records = [{'entity': r.entity, 'entityId': r.id, 'locale': 'kn', 'source': {'name': r.english}, 'text': {'name': r.kannada},
                        'synonyms': r.aliases, 'status': 'published', 'nativeReviewed': False, 'origin': 'machine',
                        'expectedRevision': r.revision} for r in ready[start:start + 100]]
            for record in records:  # one at a time: a human edit made meanwhile only skips that row
                res = requests.post(f'{url}/rest/v1/rpc/save_localization_batch', json={'p_actor': ACTOR, 'p_records': [record]},
                                    headers={'apikey': key, 'Authorization': f'Bearer {key}'}, timeout=60)
                if res.status_code >= 400 and 'P0431' not in res.text:
                    print('failed', record['entity'], record['entityId'], res.text[:200], file=sys.stderr)
        print(f'published {len(ready)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
