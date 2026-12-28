# Optional YOLOv8 training

The browser scanner, field guide and station can run without the training environment. This folder contains the code for the separate single-class brown spot experiment. The public repo excludes the private crop archive, detector weights and credentials. See [the AI report](../docs/AI.md) for the separate six-category browser model.

1. Use Python 3.11 or 3.12 in a separate virtual environment. From the project folder run `python -m pip install -r backend/requirements.txt`. Training requires PyTorch, Ultralytics and enough disk space for the dependencies.
2. Supply your own trusted archive in this directory as `SKIDO-Paddy-V2.zip`. Use the private SKIDO crop format. The archive root must contain `data.yaml` with one class named `Brownspot`, relative image paths, directories `train`, `valid` and `test` with `images` (JPG) and `labels` (YOLO box text), and `sources.csv` with columns `source,split,crop,boxes`. Use the crop filename without its extension. All crops from a single source photo belong to one split.
3. Run `python training/train_local.py --check`. Then use `python training/train_local.py` for CPU training. The default pretrained base may download on first use. You can supply a trusted local checkpoint with `--base`. Hyperparameters are in [trainargs.json](trainargs.json).
4. Evaluate on separate fields before relying on a prediction. Put the best checkpoint from `training/runs/paddy*/weights/` into [models](../models) as `best.pt` and restart SKIDO. Use `python training/check_scanner.py` to run the tiled scanner on validation and test crops.
5. For an optional cloud run, open [SKIDO-YOLOv8-V2.ipynb](SKIDO-YOLOv8-V2.ipynb) in Colab. Only upload files you have permission to share with that service. Keep private data out of GitHub.

## V3 refinement

The 25 guide entries are visual references. For the single-class detector, use the same private V2 split and start from the trusted V2 checkpoint. V3 has priority over best.pt when both are present. Only copy a new checkpoint into models after you review the run.

```sh
python -m zipfile -e training/SKIDO-Paddy-V2.zip datasets/paddy
python training/refine.py datasets/paddy models/best.pt
```

To evaluate the installed V3 checkpoint with the same private dataset, use the following commands. The first reports whole-crop metrics. The second counts one-to-one matches using the dashboard's tiling and suppression rules.

```sh
python training/evaluate_v3.py datasets/paddy
python training/check_scanner.py
```

Keep training data, inspection contact sheets and checkpoints private. Always start a new evaluation set for another round of model selection.
