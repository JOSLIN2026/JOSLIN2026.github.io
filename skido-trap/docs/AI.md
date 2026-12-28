# What the SKIDO leaf scanner can tell you

Photograph a single rice leaf in daylight. Fill the frame with the leaf and include the edge of the affected area. In **Scan a leaf**, take or choose the photo. Comparison starts automatically. Tap either picture to enlarge it. If there are other close examples, use the thumbnails to change the reference. Tap the reference name to open its guide entry. If the result is unclear, take a second photo from another angle or consult a local agricultural adviser.

The 25 guide topics include diseases and pests that neither model can identify. A healthy-looking match cannot rule out damage. Do not choose a pesticide based on a scan.

## Phone and browser

The public app runs a MobileNetV3 Small model on your device. It compares bacterial leaf blight, brown spot, a healthy-looking leaf, leaf blast, leaf scald and narrow brown leaf spot. It cannot locate an insect or verify the cause of a mark. Sensor readings do not change the photo result.

The training collection comprises 773 labelled images from Bangladesh via [Project AgML](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd). See [photo and dataset credits](Photos.md). No private field photos or Plantix screenshots went into this classifier. A perceptual hash grouped likely near-duplicates across rotations and flips into 728 groups. The split used 515 training, 130 validation and 128 test images. Similar backgrounds or plants can still appear across groups. The model was selected on validation balanced accuracy after epoch 10 of 15. Its packed browser weights use signed 8-bit convolution kernels with separate scales per output channel.

These results measure the classifier by itself, before reference retrieval and image quality checks.

| Test set | Top choice correct | Suggestions at score ≥ 0.60 | Correct suggestions | No suggestion |
| --- | ---: | ---: | ---: | ---: |
| Held-out Bangladesh photos | 88 / 128 | 96 | 77 / 96 | 32 |
| Separate three-label collection | 102 / 192 | 124 | 81 / 124 | 68 |

The second check used the [192-image test split](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_2) of a separate collection covering blight, brown spot and blast. It is a stress test. Augmentations and overlap across collections cannot be excluded. Neither check establishes performance on Kerala farms.

The cutoff was selected on validation data. A score is a ranking signal, not the probability of disease. These counts reflect the packed model. The browser also checks size, colour and contrast, so some photos may be declined before scoring. Unsupported subjects can still receive a confident match.

### How the side-by-side comparison works

The gallery uses 20 distinct training photos per class, all drawn from the training partition of the open BD collection. We group the correctly classified examples with a class score above 0.70 by visual similarity, choosing one representative from each cluster. No validation or test images enter the gallery. The sample button uses a separate training example. It is a demonstration, not an accuracy test.

The app extracts a 576-value description of the original image in the same model pass that computes the class scores. It ranks all 120 stored vectors by cosine similarity. To show a name, the closest reference and classifier must agree on the class. The classifier score and cosine must each reach 0.60. A detailed photo that only clears the similarity threshold gets an unlabelled visual comparison. If the spot checker says a closer view is needed, the minimum cosine rises to 0.70 and both outputs must agree to display any reference. Up to two more images that meet the similarity threshold are available. For a named result they must belong to that same class. These are heuristics. Both outputs share the same neural network and are not independent evidence. The app does not display similarity as the probability of disease.

The reference bank is cached with the site for offline use. Pictures are compared locally. A new photo clears the previous result. The separate laptop YOLO option still requires an explicit button press.

### Reproduce the browser model

Use Python 3.12 in a separate environment. The CPU run used torch 2.7.1, torchvision 0.22.1, numpy 2.3.5, opencv-python 5.1.0.95, pyarrow 25.0.1 and scikit-learn 1.8.0. Download the [dataset parquet](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd/resolve/main/data/train-00000-of-00001.parquet) as `bd.parquet` and the [torchvision starting weights](https://download.pytorch.org/models/mobilenet_v3_small-047dcff4.pth) as `mobile.pth`. Run from the project directory.

```sh
python training/compare_leaves.py bd.parquet mobile.pth
python training/pack_comparison.py comparison comparison/leaf-v1.dat
python training/build_references.py comparison bd.parquet comparison/leaf-bank-v1.dat
```

Review `comparison/report.json` before deploying new weights. Replace both assets together, update the service worker cache version and update the reference output in the offline test together. The existing `tests/leaf_check.py` checks the shipped model against a fixed Python output.

## Laptop detector

The private YOLOv8n V3 checkpoint looks for brown marks. The single label `Brownspot` describes a visual appearance. An expert has not verified a disease diagnosis for each box.

The 200-photo register contains 23 sources with marked regions, 24 contributing background regions and 153 excluded photos. The exclusions comprise 62 plant views, 61 field views, 14 focus issues, nine similar views and seven uncertain examples. Background regions do not make an entire photo healthy.

| Split | Original photos | Crops |
| --- | ---: | ---: |
| Training | 27 | 119 |
| Validation | 10 | 11 |
| Test | 10 | 13 |

V3 continued from the V2 detector at 512 pixels with Ultralytics 8.3.228. Training stopped at epoch 14 and selected epoch 6. The model saw only training crops during gradient updates. The validation split determined the checkpoint and a dashboard score cutoff of 0.15. On validation crops, this cutoff matched seven of eight labelled marks with one extra box. The matching rule pairs each prediction to at most one label with intersection over union of at least 0.50.

| Test measure | V2 | V3 |
| --- | ---: | ---: |
| mAP at 0.50 overlap | 0.176 | 0.252 |
| mAP averaged from 0.50 to 0.95 overlap | 0.076 | 0.073 |

With the dashboard settings, V3 found **2 of 8** marked regions in the 13 test crops. It missed six and drew six extra boxes. The test reuses the small V2 benchmark for comparison. It cannot establish reliability on full field photos. The next evaluation needs new, independently checked photos from different farms and dates.

See [training instructions](../training/README.md) to repeat the detector checks. The public site never downloads the private checkpoint.
