# Field guide photos

The guide displays resized WebP copies of these Wikimedia Commons photos. Each copy remains available under its listed license. The interface crops thumbnails for display. Open a topic to see the whole image.

| Photo | Creator | License |
| --- | --- | --- |
| [brown-spot](https://commons.wikimedia.org/wiki/File:Helminthosporium_oryzae_at_Oryza_sativa_(01).jpg) | William M. Brown Jr., Bugwood.org | [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/) |
| [planthopper](https://commons.wikimedia.org/wiki/File:Nilaparvata_lugens_439634058.jpg) | portioid | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [leaf-folder](https://commons.wikimedia.org/wiki/File:Rice_leaf_folder.jpg) | Badal Chandra Sarker | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [stem-borer](https://commons.wikimedia.org/wiki/File:Rice_yellow_stem_borer.jpg) | Md.Farhan Nabil | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [blight](https://commons.wikimedia.org/wiki/File:Bacterial_blight_of_rice.jpeg) | Donald Groth, Louisiana State University AgCenter, Bugwood.org | [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/) |
| [false-smut](https://commons.wikimedia.org/wiki/File:Rice_false_smut.jpg) | Aciculo | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

## Additional rice references

[Plantix, plant disease and pest library](https://plantix.net/en/library/plant-diseases/) supplied the subject of 21 thumbnail crops from the contributor's rice catalogue screenshots. The contributor confirmed permission to republish the thumbnails with attribution. The files were cropped to the individual photo and converted to WebP. Existing embedded image markings are retained. The full screenshots are private. The images serve as guide references only.

The Plantix filenames under `assets/guide/` are listed below, without the WebP extension.

- Disease photographs include `bakanae`, `blast`, `collar`, `leaf-blight`, `panicle`, `scald`, `sheath-blight`, `sheath-rot`, `smut`, `spot`, `stackburn`, `stemrot` and `udbatta`.
- Pest photographs include `aphids`, `armyworm`, `bph`, `caseworm`, `froghopper`, `termites` and `whiteback`.
- The `rice-bug` image shows the crop setting. It does not show enough detail to identify a bug.

The `healthy` and `narrow` WebP examples are resized training-partition photos from Masud, Zihad, Shuvo, Jannat, Uddin and Ali, *IoT-RiceMobileNet*, via [Project AgML, Rice Leaf Disease Classification BD](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Reusing those examples to check the interface does not measure model accuracy.

## Scanner reference photos

The 120 photographs in `assets/leaf-bank-v1.dat` come from Khawja Imran Masud, Md Yasin Zihad, Mehedi Hasan Shuvo, Mst Raonik Jannat, Jia Uddin and Sahara Ali, *IoT-RiceMobileNet* (2026), via [Project AgML, Rice Leaf Disease Classification BD](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd). The photos retain their [CC BY 4.0 licence](https://creativecommons.org/licenses/by/4.0/). The exporter resizes each photo proportionally, re-encodes it as WebP and records a numerical feature vector. Each entry includes the zero-based source row number in the published parquet file. See the [exporter](../training/build_references.py) for the dataset version and selection procedure. The app does not add user photos to this collection.
