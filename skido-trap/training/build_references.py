"""Pack labelled training photos and their visual descriptors for offline nearest-neighbour search."""
import argparse
import hashlib
import json
import struct
from pathlib import Path
import cv2
import numpy as np
import pyarrow.parquet as pq
import torch
from sklearn.cluster import KMeans
from threadpoolctl import threadpool_limits
from compare_leaves import KEYS, network, norm
from pack_comparison import pack


@torch.inference_mode()
def describe(model, rgb):
    x = torch.from_numpy(rgb).permute(0, 3, 1, 2)
    features = torch.cat([model.features(norm(batch)).mean((2, 3)) for batch in x.split(24)])
    vectors = torch.nn.functional.normalize(features).numpy()
    return vectors, model.classifier(features).softmax(1).numpy()


def choose(cache, vectors, probabilities):
    """One correctly classified example per appearance cluster, one per source group."""
    groups = cache['groups']
    for label, key in enumerate(KEYS):
        ids = np.flatnonzero((cache['folds'] >= 2) & (cache['y'] == label)
                             & (probabilities.argmax(1) == label) & (probabilities.max(1) > .70))
        reps = {}
        for i in ids:
            if groups[i] not in reps or probabilities[i, label] > probabilities[reps[groups[i]], label]:
                reps[groups[i]] = i
        ids = np.array(list(reps.values()))
        clusters = KMeans(n_clusters=20, n_init=5, random_state=123).fit(vectors[ids])
        for j, center in enumerate(clusters.cluster_centers_):
            members = ids[clusters.labels_ == j]
            yield int(members[np.argmax(vectors[members] @ center)]), key


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source', type=Path, help='Directory holding leaf.pth and cache.npz')
    cli.add_argument('parquet', type=Path, help='Rice Leaf Disease Classification BD')
    cli.add_argument('output', type=Path)
    args = cli.parse_args()
    if hashlib.sha256(args.parquet.read_bytes()).hexdigest() != '136517989ca4dfafb5e14a6358dac01cc4c9406cfd672c779e2d0bc326007e13':
        raise ValueError('Check public AgML BD version, order and licence before building')
    torch.set_num_threads(3)
    cv2.setNumThreads(1)
    model = network()
    model.load_state_dict(torch.load(args.source/'leaf.pth', map_location='cpu', weights_only=True))
    model.eval()
    pack(model)  # Same fused, quantized weights as leaf-v1.dat
    cache = np.load(args.source/'cache.npz')
    vectors, probs = describe(model, cache['x'])
    with threadpool_limits(limits=1):
        items = dict(choose(cache, vectors, probs))
    assert len(items) == 120 and all(cache['folds'][i] >= 2 for i in items)
    encoded, resized, sources = [], [], []
    for i, row in enumerate(pq.read_table(args.parquet).to_pylist()):
        if i not in items:
            continue
        assert KEYS[row['label']] == items[i]
        bgr = cv2.imdecode(np.frombuffer(row['image']['bytes'],np.uint8), cv2.IMREAD_COLOR)
        scale = 360 / max(bgr.shape[:2])
        image = cv2.resize(bgr, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        ok, buf = cv2.imencode('.webp', image, [cv2.IMWRITE_WEBP_QUALITY,76])
        if not ok:
            raise ValueError('Could not encode reference')
        encoded.append(buf.tobytes())
        decoded = cv2.imdecode(buf, cv2.IMREAD_COLOR)
        resized.append(cv2.cvtColor(cv2.resize(decoded, (192,192), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2RGB))
        sources.append(i)
    features, _ = describe(model, np.stack(resized))
    header = {'version':1, 'dim':576, 'entries':[]}
    data = bytearray()
    for i, vector, webp in zip(sources,features,encoded):
        header['entries'].append([i,items[i],len(webp)])
        data.extend(np.rint(127 * vector / np.abs(vector).max()).astype('i1').tobytes())
        data.extend(webp)
    meta = json.dumps(header,separators=(',',':')).encode()
    args.output.write_bytes(struct.pack('<I',len(meta)) + meta + data)
    print('Packed',len(sources),'training photos in',args.output.stat().st_size,'bytes')


if __name__ == '__main__':
    main()
