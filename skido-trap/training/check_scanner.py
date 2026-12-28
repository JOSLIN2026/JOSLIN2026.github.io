from pathlib import Path
import sys,json
import zipfile,tempfile
folder=Path(__file__).resolve().parent
sys.path.insert(0,str(folder.parent))
tmp=tempfile.TemporaryDirectory()
with zipfile.ZipFile(folder/'SKIDO-Paddy-V2.zip') as z:
 z.extractall(tmp.name)
from backend.vision import detect, overlap
from PIL import Image
result={}
for folder in ['valid','test']:
 boxes={}
 for image in sorted(Path(tmp.name,folder,'images').glob('*.jpg')):
  raw=(image.parent.parent/'labels'/(image.stem+'.txt')).read_text().splitlines()
  refs=[]
  for line in raw:
   c,x,y,w,h=map(float,line.split())
   refs.append((x-w/2,y-h/2,x+w/2,y+h/2))
  # Use exactly the tiled dashboard prediction, including adjoining crops.
  found=detect(Image.open(image).convert('RGB'),.02)
  boxes[image.stem]=(refs,found)
 for cutoff in ([.02,.05,.10,.15,.20,.25,.30,.40,.50] if folder=='valid' else [.02,.15,.30]):
  tp=fp=fn=0
  for refs,found in boxes.values():
   left=refs.copy()
   for f in found:
    if f['confidence']<cutoff:continue
    box=(f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])
    ious=[overlap(box,b) for b in left]
    if ious and max(ious)>=.5:
     tp+=1;left.pop(ious.index(max(ious)))
    else: fp+=1
   fn+=len(left)
  result[folder+'_'+str(cutoff)]={'matched':tp,'extra_predictions':fp,'misses':fn}
print(result)
Path(__file__).with_name('scanner-check.json').write_text(json.dumps(result,indent=2))
