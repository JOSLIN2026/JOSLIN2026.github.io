# Local detector

The browser scanner works without this folder. To enable **Local YOLOv8 pilot** on your laptop, install the [optional packages](../backend/requirements.txt), then put your own trusted single-class Brownspot checkpoint here as `best.pt`. Restart the server. Never run an untrusted checkpoint.

This directory is excluded from publication except for this README. The FastAPI route accepts a photo only when you press **Check with YOLO**. It returns possible mark locations. A box cannot confirm a disease, and a missed box cannot rule one out.
