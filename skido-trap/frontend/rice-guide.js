// Field observations. Stage filters suggest an inspection focus, not a diagnosis.
const crops = 'https://agritech.tnau.ac.in/crop_protection/rice_diseases/';
const insects = 'https://www.agritech.tnau.ac.in/expert_system/paddy/';
const about = 'https://commons.wikimedia.org/wiki/File:';
export const entries = [
  {
    key: 'brown_spot',
    name: ['Brown spot', 'തവിട്ടുപുള്ളി'],
    type: 1,
    stages: [1, 2, 3, 4],
    img: 'brown-spot',
    credit: [
      'Helminthosporium_oryzae_at_Oryza_sativa_(01).jpg',
      'William M. Brown Jr., Bugwood.org',
      'by/3.0/us',
    ],
    look: [
      'Look for round or oval brown spots on the leaf. Larger spots can have a grey centre with a darker edge.',
      'ഇലയിൽ വൃത്താകൃതിയിലോ നീണ്ട വട്ടത്തിലോ തവിട്ടുപുള്ളികൾ ഉണ്ടോ? വലിയ പുള്ളികളുടെ നടുവിൽ ചാരനിറം കാണാം.',
    ],
    next: [
      'Photograph one affected leaf up close. Compare it with a nearby plant and check whether the marks spread.',
      'പാടുള്ള ഇലയുടെ അടുത്ത ചിത്രം എടുക്കൂ. അടുത്ത ചെടിയുമായി താരതമ്യം ചെയ്ത് പാടുകൾ പടരുന്നുണ്ടോ എന്ന് നോക്കൂ.',
    ],
    source:
      'https://www.knowledgebank.irri.org/training/fact-sheets/pest-management/diseases/item/brown-spot',
  },
  {
    key: 'bph',
    name: ['Brown planthopper', 'തവിട്ടു മുഞ്ഞ'],
    type: 0,
    stages: [2, 3, 4],
    img: 'planthopper',
    credit: ['Nilaparvata_lugens_439634058.jpg', 'portioid', 'by/4.0'],
    look: [
      'Part the stems just above the waterline. Look for groups of tiny brown insects on the lower sheaths.',
      'വെള്ളത്തിന്റെ തൊട്ടുമുകളിൽ നെൽച്ചുവടുകൾ അകത്തി നോക്കൂ. തണ്ടിന്റെ താഴെ ചെറിയ തവിട്ടുനിറമുള്ള കീടങ്ങൾ കൂട്ടമായുണ്ടോ?',
    ],
    next: [
      'Check several clumps along the edge of a yellow patch. Photograph the insects and the wider area.',
      'മഞ്ഞനിറം കണ്ട ഭാഗത്തിന്റെ അരികിൽ പല ചുവടുകളും പരിശോധിക്കൂ. കീടത്തിന്റെയും പാടത്തിന്റെയും ചിത്രം എടുക്കൂ.',
    ],
    source: insects + 'cppests_BPH.html',
  },
  {
    key: 'folder',
    name: ['Rice leaf folder', 'ഇലചുരുട്ടിപ്പുഴു'],
    type: 0,
    stages: [1, 2, 3],
    img: 'leaf-folder',
    credit: ['Rice_leaf_folder.jpg', 'Badal Chandra Sarker', 'by-sa/4.0'],
    look: [
      'Look for rice leaves folded lengthwise, with pale streaks where the surface has been scraped.',
      'നീളത്തിൽ മടങ്ങിയ ഇലകളും അതിൽ വെളുത്ത വരകളും ഉണ്ടോ എന്ന് നോക്കൂ.',
    ],
    next: [
      'Gently unfold a damaged leaf and look inside for a caterpillar. Record how many nearby leaves are folded.',
      'മടങ്ങിയ ഇല മെല്ലെ തുറന്ന് പുഴുവുണ്ടോ എന്ന് നോക്കൂ. സമീപത്തെ ചെടികളിൽ എത്ര ഇലകൾ മടങ്ങിയിട്ടുണ്ടെന്ന് കുറിക്കൂ.',
    ],
    source: insects + 'cppests_lf.html',
  },
  {
    key: 'borer',
    name: ['Yellow stem borer', 'മഞ്ഞ തണ്ടുതുരപ്പൻ'],
    type: 0,
    stages: [2, 3, 4],
    img: 'stem-borer',
    credit: ['Rice_yellow_stem_borer.jpg', 'Md.Farhan Nabil', 'by-sa/4.0'],
    look: [
      'The photo shows the adult moth. In young rice, look for a dry central shoot. After heading, look for pale, empty panicles.',
      'ചിത്രത്തിൽ കാണുന്നത് ശലഭമാണ്. ചെറുചെടികളിൽ നടുനാമ്പ് ഉണങ്ങുന്നുണ്ടോ എന്നും പിന്നീട് വെളുത്ത ഒഴിഞ്ഞ കതിരുകൾ ഉണ്ടോ എന്നും നോക്കൂ.',
    ],
    next: [
      'Check the stem for small holes. Photograph the affected tiller alongside a healthy one.',
      'തണ്ടിൽ ചെറിയ തുളകൾ ഉണ്ടോ എന്ന് നോക്കൂ. കേടുള്ള തണ്ടും നല്ല തണ്ടും ഒരുമിച്ച് ചിത്രമെടുക്കൂ.',
    ],
    source:
      'https://www.agritech.tnau.ac.in/crop_protection/rice/crop_prot_crop_insectpest%20_cereals_paddy_4.html',
  },
  {
    key: 'blight',
    name: ['Bacterial leaf blight', 'ബാക്ടീരിയൽ ഇലകരിച്ചിൽ'],
    type: 2,
    stages: [1, 2, 3],
    img: 'blight',
    credit: [
      'Bacterial_blight_of_rice.jpeg',
      'Donald Groth, Louisiana State University AgCenter, Bugwood.org',
      'by/3.0/us',
    ],
    look: [
      'Check for yellow streaks spreading from the leaf tip or edge. Look closely for a wavy boundary between green and drying tissue.',
      'ഇലയുടെ അറ്റത്തോ അരികിലോ നിന്ന് മഞ്ഞനിറം പടരുന്നുണ്ടോ എന്ന് നോക്കൂ. പച്ചയും ഉണങ്ങിയ ഭാഗവും ചേരുന്നിടത്ത് തരംഗം പോലുള്ള അതിർ കാണാം.',
    ],
    next: [
      'Photograph the full leaf and the edge of the streak. Compare older and younger leaves before seeking confirmation.',
      'ഇല മുഴുവനും മഞ്ഞപ്പാടിന്റെ അരികും ചിത്രമെടുക്കൂ. പുതിയതും പഴയതുമായ ഇലകൾ താരതമ്യം ചെയ്യൂ.',
    ],
    source: crops + 'rice_3.html',
  },
  {
    key: 'smut',
    name: ['False smut', 'ലക്ഷ്മി രോഗം'],
    type: 1,
    stages: [4],
    img: 'false-smut',
    credit: ['Rice_false_smut.jpg', 'Aciculo', 'by-sa/3.0'],
    look: [
      'Inspect the rice panicle. Individual grains can turn into yellow balls that darken to greenish black as they mature.',
      'കതിരിൽ ചില നെൽമണികൾ മഞ്ഞനിറമുള്ള ഉരുളകളായി മാറുന്നുണ്ടോ? മൂക്കുമ്പോൾ നിറം ഇരുണ്ട പച്ചയാകാം.',
    ],
    next: [
      'Photograph the affected grains and the full panicle. Check how many nearby panicles show the same change.',
      'ബാധിച്ച മണികളുടെയും കതിരിന്റെയും ചിത്രമെടുക്കൂ. അടുത്ത കതിരുകളിലും ഇത് കാണുന്നുണ്ടോ എന്ന് നോക്കൂ.',
    ],
    source: crops + 'rice_7.html',
  },
];
export function attribution(entry) {
  const [file, author, code] = entry.credit;
  return (
    '<a target="_blank" rel="noopener" href="' +
    about +
    file +
    '">' +
    author +
    '</a> · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/' +
    code +
    '/">CC ' +
    code.toUpperCase().replaceAll('/', ' ') +
    '</a>'
  );
}
