"""Export MobileNet weights per output channel, set a cutoff on validation and test."""
import argparse,json,struct
from pathlib import Path
import torch,numpy as np
from torch import nn
from torch.nn.utils.fusion import fuse_conv_bn_eval
from compare_leaves import network, KEYS, SIDE, norm

def pack(net):
    parts=[]
    def put(t,typ):
        parts.append(t.detach().cpu().numpy().astype(typ).tobytes())
    def conv(layer,act=None):
        w=layer.weight.detach()
        scale=w.flatten(1).abs().amax(1).clamp_min(1.e-8)/127
        q=torch.round(w/scale[:,None,None,None]).clamp(-127,127)
        put(scale,'<f4');put(layer.bias,'<f4');put(q,'i1')
        layer.weight.data.copy_(q*scale[:,None,None,None])
        return {'shape':list(w.shape),'stride':layer.stride[0],'pad':layer.padding[0],'dw':layer.groups!=1,
                'act':'swish' if isinstance(act,nn.Hardswish) else 'relu' if isinstance(act,nn.ReLU) else ''}
    def op(block):
        if hasattr(block,'block'):
            return {'skip':bool(block.use_res_connect),'ops':[op(a) for a in block.block]}
        if hasattr(block,'fc1'):
            return {'se':[conv(block.fc1,nn.ReLU()),conv(block.fc2)]}
        if isinstance(block,nn.Sequential) and isinstance(block[0],nn.Conv2d):
            layer=fuse_conv_bn_eval(block[0],block[1])
            block[0],block[1]=layer,nn.Identity()
            return conv(layer,block[2] if len(block)>2 else None)
        raise TypeError(type(block))
    ops=[op(b) for b in net.features]
    put(net.classifier[1].weight,'<f4');put(net.classifier[1].bias,'<f4')
    return ops,b''.join(parts)

@torch.inference_mode()
def score(net,x):
    return torch.cat([net(norm(t)) for t in x.split(24)]).softmax(1)

def report(scores,labels,cut):
    conf,idx=scores.max(1); match=idx==labels; mask=conf>=cut
    return {'size':len(idx),'correct':int(match.sum()),'shown':int(mask.sum()),
            'shown_correct':int((match & mask).sum()),'matrix':torch.bincount(6*labels+idx,minlength=36).reshape(6,6).tolist(),
            'shown_per_class':torch.bincount(idx[mask],minlength=6).tolist(),
            'correct_shown_per_class':torch.bincount(idx[mask & match],minlength=6).tolist()}

def export(src,output):
    torch.set_num_threads(4)
    net=network()
    net.load_state_dict(torch.load(src/'leaf.pth',weights_only=True,map_location='cpu'))
    net.eval()
    ops,weights=pack(net)
    cache=np.load(src/'cache.npz')
    x=torch.from_numpy(cache['x']).permute(0,3,1,2)
    y=torch.tensor(cache['y'],dtype=torch.long)
    valid=cache['folds']==1; test=cache['folds']==0
    probs=score(net,x[valid])
    cutoff=1.
    for t in [.60,.65,.70,.75,.80,.85,.90,.95]:
        res=report(probs,y[valid],t)
        if res['shown']>=20 and res['shown_correct']/res['shown']>=.85:
            cutoff=t;break
    config={'version':1,'labels':KEYS,'cutoff':cutoff,'size':SIDE,'ops':ops}
    header=json.dumps(config,separators=(',',':')).encode()
    output.parent.mkdir(exist_ok=True,parents=True)
    output.write_bytes(struct.pack('<I',len(header))+header+weights)
    result={'keys':KEYS,'cutoff':cutoff,'validation':report(probs,y[valid],cutoff),
        'test':report(score(net,x[test]),y[test],cutoff)}
    (src/'report.json').write_text(json.dumps(result,indent=2))
    sample=torch.arange(3*SIDE*SIDE).remainder(229).byte().view(1,SIDE,SIDE,3).permute(0,3,1,2)
    result['fixture']=score(net,sample)[0].tolist()
    print(json.dumps(result))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('src',type=Path)
    parser.add_argument('output',type=Path)
    opt=parser.parse_args()
    export(opt.src,opt.output)
