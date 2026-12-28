"""Reproduce the open six-category leaf comparison from the AgML BD parquet."""
from pathlib import Path
import argparse,json,random
import numpy as np
import torch
from torch import nn
from torchvision import models
from torchvision.transforms import v2 as aug

KEYS=['blight','brown_spot','healthy','blast','scald','narrow']
SIDE=192

def prepare(parquet, dest):
    import cv2 as cv
    import pyarrow.parquet as pq
    from sklearn.model_selection import StratifiedGroupKFold
    cv.setNumThreads(1)
    images,labels,hashes=[],[],[]
    for batch in pq.ParquetFile(parquet).iter_batches(batch_size=32):
        for s in batch.to_pylist():
            image=cv.imdecode(np.frombuffer(s['image']['bytes'],np.uint8),1)
            rgb=cv.cvtColor(cv.resize(image,(SIDE,SIDE),interpolation=cv.INTER_AREA),cv.COLOR_BGR2RGB)
            images.append(rgb);labels.append(s['label'])
            small=cv.resize(cv.cvtColor(rgb,cv.COLOR_RGB2GRAY),(32,32)).astype('float32')
            variants=[]
            for im in (small,small[:,::-1]):
                for k in range(4):
                    freq=cv.dct(np.ascontiguousarray(np.rot90(im,k)))[:8,:8].ravel()[1:]
                    variants.append(int.from_bytes(np.packbits(freq>np.median(freq)).tobytes(),'big'))
            hashes.append(variants)
    group=np.arange(len(images))
    for i,h in enumerate(hashes):
        for j in range(i):
            if any((h[0]^v).bit_count()<=6 for v in hashes[j]):
                group[group==group[i]]=group[j]
    y=np.array(labels);folds=np.empty(len(y),int)
    for i,(_,rows) in enumerate(StratifiedGroupKFold(n_splits=6,shuffle=True,random_state=2026).split(y,y,group)):
        folds[rows]=i
    print('Groups',len(set(group)),{i:np.bincount(y[folds==i]).tolist() for i in range(6)},flush=True)
    np.savez(dest,x=np.stack(images),y=y,folds=folds,groups=group)

def network(init=None):
    net=models.mobilenet_v3_small(weights=None)
    if init:net.load_state_dict(torch.load(init,weights_only=True,map_location='cpu'))
    net.classifier=nn.Sequential(nn.Dropout(.25),nn.Linear(576,len(KEYS)))
    return net

def norm(x):
    return (x.float()/255-torch.tensor([.485,.456,.406])[None,:,None,None])/torch.tensor([.229,.224,.225])[None,:,None,None]

def train(args):
    torch.set_num_threads(5);torch.manual_seed(2026);np.random.seed(2026);random.seed(2026)
    dest=args.output;dest.mkdir(exist_ok=True,parents=True)
    prepare(args.parquet,dest/'cache.npz')
    data=np.load(dest/'cache.npz')
    x=torch.from_numpy(data['x']).permute(0,3,1,2);y=torch.tensor(data['y'],dtype=torch.long)
    train=np.where(data['folds']>=2)[0];valid=np.where(data['folds']==1)[0]
    assert len(x)==773 and len(set(y.tolist()))==len(KEYS)
    net=network(args.pretrained)
    for layer in net.features[:5]:layer.requires_grad_(False)
    net.to(memory_format=torch.channels_last)
    optimizer=torch.optim.AdamW([{'params':net.features.parameters(),'lr':.0005},
                                 {'params':net.classifier.parameters(),'lr':.004}],weight_decay=.012)
    scheduler=torch.optim.lr_scheduler.CosineAnnealingLR(optimizer,T_max=args.epochs,eta_min=1e-5)
    criterion=nn.CrossEntropyLoss(weight=torch.bincount(y[train]).float().rsqrt(),label_smoothing=.04)
    randomize=aug.Compose([aug.RandomResizedCrop(SIDE,scale=(.7,1.0),ratio=(.82,1.22)),
        aug.RandomHorizontalFlip(),aug.RandomVerticalFlip(),aug.ColorJitter(.15,.16,.15,.025)])
    best=-1; history=[]
    for ep in range(1,args.epochs+1):
        net.train()
        for layer in net.features[:5]:layer.eval()
        for ids in np.array_split(np.random.permutation(train),max(1,len(train)//24)):
            xb=norm(torch.stack([randomize(x[i]) for i in ids])).contiguous(memory_format=torch.channels_last)
            optimizer.zero_grad(set_to_none=True)
            loss=criterion(net(xb),y[ids]);loss.backward();optimizer.step()
        scheduler.step()
        net.eval()
        with torch.no_grad():
            scores=torch.cat([net(norm(xx)) for xx in x[valid].split(24)])
            cls=y[valid];correct=(scores.argmax(1)==cls)
            balanced=float((torch.bincount(cls[correct],minlength=6)/torch.bincount(cls)).mean())
            rec={'epoch':ep,'balanced_accuracy':balanced,'cross_entropy':float(nn.functional.cross_entropy(scores,cls))}
            print(rec,flush=True);history.append(rec)
            if balanced>best:
                torch.save(net.state_dict(),dest/'leaf.pth');best=balanced
                (dest/'selected.json').write_text(json.dumps(rec))
        (dest/'history.json').write_text(json.dumps(history,indent=2))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('parquet');p.add_argument('pretrained');p.add_argument('--output',type=Path,default=Path('comparison'))
    p.add_argument('--epochs',type=int,default=15)
    train(p.parse_args())
