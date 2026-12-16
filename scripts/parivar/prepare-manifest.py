"""Match the supplied 104 image codes to the visually checked Parivar PDF.
No uploads or credentials. Source files are never modified.
"""
import argparse, hashlib, json, re
from pathlib import Path

PRICES = {
 'LC': [820,820,820,820,740,740,740,740,610,740,580,480,640,640,640,640,740,600,600,640,640,640,420,580,580,640,740,600,440,420,440,520,440,600,600,740,700,700,740,700,700],
 'KC': [1400,1500,1500,1500,1500,1500,1500,1500,1600,1500,1500,1500,1500,1500,1500,1500,1600],
 'SF': [1600,1400,920,1500,680],
 'BC': [40,45,45,45,45,45,600,600,580,580,50,50,600,600],
 'NK': [400,400,400,400,400,400,400,560,560,400,400,1,1,80,80,80,1,1500,1600,400,400,400,400,500],
 'AS': [780,820,600],
}
OVERRIDES = {'NK-012','NK-013','NK-017'}

def manifest(folder):
 files = {}
 for file in sorted(Path(folder).glob('*.png')):
  match = re.fullmatch(r'((LC|KC|SF|BC|NK|AS)-(\d{3}))-(.+)_[a-f0-9]+\.png', file.name)
  if not match: raise ValueError(f'Unexpected image filename: {file.name}')
  code, counter, index, name = match.groups()
  if code in files: raise ValueError(f'Duplicate image: {code}')
  files[code] = (file, counter, int(index), name.replace('-', ' '))
 expected = {f'{counter}-{i:03}' for counter, prices in PRICES.items() for i in range(1,len(prices)+1)}
 if set(files) != expected: raise ValueError(f'Code mismatch: missing {expected-set(files)}, extra {set(files)-expected}')
 return [dict(code=code, name=name, counter=counter, sourceFile=str(file.resolve()), sourceSha256=hashlib.sha256(file.read_bytes()).hexdigest(), price=PRICES[counter][index-1], priceSource='user override: missing PDF price' if code in OVERRIDES else 'parivar 1.pdf, page 1', unitType='kg', quantity=1, category='Sweets', subCategory='Indian Sweets') for code,(file,counter,index,name) in sorted(files.items())]

if __name__ == '__main__':
 parser=argparse.ArgumentParser();parser.add_argument('folder');parser.add_argument('output');args=parser.parse_args()
 rows=manifest(args.folder);Path(args.output).write_text(json.dumps(rows,indent=2)+'\n')
 print(f'Validated {len(rows)} products, unique codes/images, 1 kg each. Three explicit ₹1 overrides. No writes to database.')
