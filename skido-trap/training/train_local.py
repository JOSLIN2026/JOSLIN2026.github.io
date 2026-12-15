"""Fine-tune YOLO on this laptop, keeping any installed model untouched."""
import argparse
import csv
import json
from pathlib import Path
import tempfile
import zipfile

import yaml
from ultralytics import YOLO

HERE = Path(__file__).resolve().parent


def unpack(dest):
    with zipfile.ZipFile(HERE/'SKIDO-Paddy-V2.zip') as zipped:
        if sum(i.file_size for i in zipped.infolist())>500_000_000:
            raise ValueError('Unexpected dataset size')
        for member in zipped.namelist():
            if not (dest/member).resolve().is_relative_to(dest):
                raise ValueError('Unsafe path')
        zipped.extractall(dest)
    data=dest/'data.yaml'
    cfg=yaml.safe_load(data.read_text())
    if cfg['names']!=['Brownspot'] or cfg['nc']!=1:
        raise ValueError('Use the single-class SKIDO dataset.')
    cfg['path']=str(dest)
    data.write_text(yaml.safe_dump(cfg))
    sources={}
    with (dest/'sources.csv').open() as file:
        records=list(csv.DictReader(file))
    for row in records:
        split=row['split']
        if sources.setdefault(row['source'],split)!=split:
            raise ValueError('A source was reused across splits.')
        image=dest/split/'images'/(row['crop']+'.jpg')
        labels=(dest/split/'labels'/(row['crop']+'.txt')).read_text().splitlines()
        if not image.exists() or len(labels)!=int(row['boxes']):
            raise ValueError('Image and label mismatch')
        for line in labels:
            k,x,y,w,h=map(float,line.split())
            if not (k==0 and 0<=x<=1 and 0<=y<=1 and 0<w<=1 and 0<h<=1):
                raise ValueError('Unexpected YOLO label')
    print(len(sources),'source photos,',len(records),'crops')
    return data


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--check',action='store_true',help='Validate the archive without training')
    cli.add_argument('--base',default='yolov8n.pt',help='Pretrained YOLOv8n checkpoint')
    cli.add_argument('--epochs',type=int,help='Optional override for small trial runs')
    args=cli.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        data=unpack(Path(tmp).resolve())
        if args.check:
            return
        opts=json.loads((HERE/'trainargs.json').read_text())
        if args.epochs:
            opts.update(epochs=args.epochs,close_mosaic=min(opts['close_mosaic'],args.epochs-1))
        detector=YOLO(args.base)
        detector.train(data=str(data),device='cpu',project=str(HERE/'runs'),name='paddy',**opts)
        best=Path(detector.trainer.best)
        print('Saved',best)
        metrics=YOLO(str(best)).val(data=str(data),imgsz=opts['imgsz'],device='cpu',
            split='test',batch=4,workers=0,plots=False,project=str(best.parent.parent),name='held-out')
        (best.parent.parent/'test.json').write_text(json.dumps(metrics.results_dict,indent=2))


if __name__=='__main__':
    main()
