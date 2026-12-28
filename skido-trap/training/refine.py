"""Fine-tune trusted V2 weights on the original source-separated training partition."""
import argparse, csv, os, tempfile, yaml
from pathlib import Path
os.environ['YOLO_OFFLINE']='true'
os.environ['YOLO_AUTOINSTALL']='false'
from ultralytics import YOLO
import torch
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('data',type=Path)
    parser.add_argument('checkpoint')
    parser.add_argument('--output',default='runs')
    args=parser.parse_args()
    data=args.data.resolve()
    source={}
    with open(data/'sources.csv') as f:
        for r in csv.DictReader(f):
            if source.setdefault(r['source'],r['split'])!=r['split']:
                raise ValueError('Photo crosses partitions')
            if not (data/r['split']/'images'/(r['crop']+'.jpg')).is_file():
                raise ValueError('Missing crop')
    torch.set_num_threads(min(torch.get_num_threads(),5))
    model=YOLO(args.checkpoint)
    if model.names!={0:'Brownspot'}: raise ValueError('Expected trusted V2 detector')
    with tempfile.TemporaryDirectory() as td:
        config=Path(td)/'data.yaml'
        config.write_text(yaml.safe_dump(dict(path=str(data),train='train/images',val='valid/images',
            test='test/images',nc=1,names=['Brownspot'])))
        model.train(data=str(config),epochs=20,imgsz=512,device='cpu',batch=8,workers=0,
                    seed=52,freeze=10,optimizer='AdamW',lr0=.00032,lrf=.1,patience=8,warmup_epochs=1,
                    mosaic=.13,close_mosaic=4,translate=.08,scale=.25,degrees=12,fliplr=.5,flipud=.4,
                    hsv_h=.015,hsv_v=.26,hsv_s=.3,amp=False,plots=False,save=True,cache=False,
                    project=str(Path(args.output).resolve()),name='refine',verbose=False)
if __name__=='__main__':main()
