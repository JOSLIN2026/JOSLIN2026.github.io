"""Measure the current laptop checkpoint on source-separated test crops."""
import argparse
import json
import os
from pathlib import Path
import sys
import tempfile

import yaml
os.environ.setdefault('YOLO_OFFLINE','true')
os.environ.setdefault('YOLO_AUTOINSTALL','false')
from ultralytics import YOLO
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend import vision

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('data', type=Path, help='Extracted SKIDO-Paddy-V2 directory')
    args = parser.parse_args()
    data = args.data.resolve()
    config = yaml.safe_load((data / 'data.yaml').read_text())
    config['path'] = str(data)
    if vision.WEIGHTS != vision.REFINED:
        raise FileNotFoundError('Place SKIDO-v3-best.pt in models first.')
    with tempfile.TemporaryDirectory() as scratch:
        source = Path(scratch) / 'data.yaml'
        source.write_text(yaml.safe_dump(config))
        metrics = YOLO(str(vision.WEIGHTS)).val(
            data=str(source), split='test', imgsz=vision.IMAGE_SIZE, batch=8,
            workers=0, plots=False, device='cpu', project=str(Path(scratch)/'eval'))
    result = dict(model=vision.WEIGHTS.name, image_size=vision.IMAGE_SIZE,
                  test_images=len(list((data/'test/images').glob('*.jpg'))),
                  mAP50=float(metrics.box.map50), mAP50_95=float(metrics.box.map))
    print(result)
    Path(__file__).with_name('v3-test.json').write_text(json.dumps(result, indent=2))

if __name__ == '__main__':
    main()
