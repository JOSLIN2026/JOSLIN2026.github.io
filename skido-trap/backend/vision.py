"""Local-only tiled detection for the small paddy leaf marks."""
import io
import os
from pathlib import Path
from threading import Lock
from PIL import Image, ImageOps

MODEL_DIR = Path(__file__).resolve().parents[1] / 'models'
REFINED = MODEL_DIR / 'SKIDO-v3-best.pt'
WEIGHTS = REFINED if REFINED.is_file() else MODEL_DIR / 'best.pt'
IMAGE_SIZE = 512 if WEIGHTS == REFINED else 416
model = None
lock = Lock()
MIN_CONFIDENCE = 0.15 if WEIGHTS == REFINED else 0.30


def image_from_bytes(data):
    with Image.open(io.BytesIO(data), formats=('JPEG','PNG','WEBP')) as im:
        w,h = im.size
        if w*h > 20000000 or min(w,h)<80 or getattr(im,'n_frames',1)!=1:
            raise ValueError('Use a single photo up to 20 megapixels.')
        return ImageOps.exif_transpose(im).convert('RGB')


def starts(total, side):
    stop = total-side
    if stop <= 0:
        return [0]
    step = max(1,int(side*0.80))
    count = (stop+step-1)//step
    return [round(i*stop/count) for i in range(count+1)]


def overlap(a,b):
    x = max(0,min(a[2],b[2])-max(a[0],b[0]))
    y = max(0,min(a[3],b[3])-max(a[1],b[1]))
    return x*y/max(1e-12, (a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-x*y)


def detect(image, confidence=MIN_CONFIDENCE):
    global model
    w,h = image.size
    side = min(max(w,h), max(800, round(max(w,h)/4)))
    tiles = [(x,y) for y in starts(h,side) for x in starts(w,side)]
    candidates = []
    with lock:
        if model is None:
            os.environ.setdefault('YOLO_AUTOINSTALL','false')
            import torch
            torch.set_num_threads(min(torch.get_num_threads(), 4))
            from ultralytics import YOLO
            model = YOLO(str(WEIGHTS))
            if model.names != {0:'Brownspot'}:
                model = None
                raise RuntimeError('This dashboard expects the single class Brownspot.')
        for i in range(0,len(tiles),6):
            part = tiles[i:i+6]
            crops = [image.crop((x,y,min(w,x+side),min(h,y+side))) for x,y in part]
            predictions = model.predict(crops, imgsz=IMAGE_SIZE, conf=confidence, iou=.45, device='cpu',
                                        max_det=25, verbose=False, save=False)
            for (x,y), pred in zip(part,predictions):
                for l,t,r,b,conf,_ in pred.boxes.data.tolist():
                    candidates.append((l+x,t+y,r+x,b+y,conf))
    selected = []
    for box in sorted(candidates, key=lambda b:-b[4]):
        if all(overlap(box,old)<.35 for old in selected):
            selected.append(box)
        if len(selected) == 60:
            break
    return [dict(x=round(l/w,6), y=round(t/h,6), w=round((r-l)/w,6),
                 h=round((b-t)/h,6),confidence=round(conf,4),label='Brownspot')
            for l,t,r,b,conf in selected]
