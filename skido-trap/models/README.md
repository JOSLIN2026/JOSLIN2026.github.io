# Local detector

The browser scanner works without this folder. To enable **Local YOLOv8 pilot** on your laptop, install the [optional packages](../backend/requirements.txt), then place the trusted V3 single-class detector here as `SKIDO-v3-best.pt`. The Windows launcher installs these packages when V3 is present. The older V2 `best.pt` is supported if V3 is absent. Restart the server. Never run an untrusted checkpoint.

This directory is excluded from publication except for this README. The FastAPI route accepts a photo only when you press **Check with YOLO**. It returns possible mark locations. A box cannot confirm a disease, and a missed box cannot rule one out.
