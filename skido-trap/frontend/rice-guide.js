// Field observations. Stage filters suggest an inspection focus, not a diagnosis.
const crops = 'https://agritech.tnau.ac.in/crop_protection/rice_diseases/';
const insects = 'https://www.agritech.tnau.ac.in/expert_system/paddy/';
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
    stages: [3, 4, 5],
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
// 0 pest, 1 fungal, 2 bacterial, 3 reference. Stages are navigation aids only.
const tn='https://agritech.tnau.ac.in/expert_system/paddy/';
const px='https://plantix.net/en/library/plant-diseases/';
const irri='https://www.knowledgebank.irri.org/training/fact-sheets/pest-management/diseases/item/';
function add(key,name,type,stages,aliases,look,next,source){
  entries.push({key,name,type,stages,aliases,look,next,source,img:'guide/'+key});
}
add('blast',['Rice blast','നെല്ലിലെ ബ്ലാസ്റ്റ്'],1,[1,2,3,4],'blast of rice leaf blast neck blast',
 ['Check for a pale, spindle-shaped patch with pointed ends and a brown edge.','രണ്ടറ്റവും കൂർത്തതും നടുവിൽ ചാരനിറവും അരികിൽ തവിട്ടുനിറവുമുള്ള പാടുകൾ നോക്കൂ.'],
 ['Take a close-up and a photo of the full leaf. Compare with brown spot.','പാടിന്റെ അടുത്ത ചിത്രവും ഇല മുഴുവനായുള്ള ചിത്രവും എടുക്കൂ. തവിട്ടുപുള്ളിയുമായി താരതമ്യം ചെയ്യൂ.'],
 irri+'blast-leaf-collar');
add('sheath-blight',['Rice sheath blight','പോള കരിച്ചിൽ'],1,[2,3,4],'sheath blight of rice',
 ['Look for oval grey-green patches on the lower sheath just above the water.','വെള്ളത്തിനടുത്ത് പുറത്തെ പോളയിൽ ചാരപ്പച്ച നിറത്തിലുള്ള വട്ടപ്പാടുകൾ നോക്കൂ.'],
 ['Photograph the lower sheath and check the next tiller.','താഴത്തെ പോളയുടെ ചിത്രമെടുക്കൂ. അടുത്ത ചിനപ്പിലും പാടുണ്ടോ എന്ന് നോക്കൂ.'],
 irri+'sheath-blight');
add('scald',['Leaf scald of rice','ഇല പൊള്ളൽ'],1,[2,3,4,5],'rice leaf scald',
 ['Check dry tips and edges for alternating bands of light and dark brown.','ഇലയുടെ അറ്റത്തോ വക്കിലോ ഇളം തവിട്ടും കടും തവിട്ടും കലർന്ന വരകൾ കാണാം.'],
 ['Include the transition from green to dry tissue in the photo.','പച്ചയും ഉണങ്ങിയ ഭാഗവും ചേരുന്ന സ്ഥലം ചിത്രത്തിൽ ഉൾപ്പെടുത്തൂ.'],
 tn+'cpdisleafscald.html');
add('narrow',['Narrow brown leaf spot','ഇടുങ്ങിയ തവിട്ടുപുള്ളി'],1,[2,3,4,5],'cercospora narrow brown spot',
 ['Thin, elongated brown marks may run along the leaf veins.','ഇലയുടെ ഞരമ്പുകൾക്ക് സമാന്തരമായി നേർത്ത തവിട്ടുവരകൾ കാണാം.'],
 ['Compare several marks with the wider, rounder lesions of brown spot.','പാടുകളുടെ വീതിയും ദിശയും നോക്കൂ. വട്ടത്തിലുള്ള തവിട്ടുപുള്ളികളുമായി താരതമ്യം ചെയ്യൂ.'],
 'https://www.lsuagcenter.com/~/media/system/c/6/4/1/c6412227e749ab7faabcc781d758f812/pub3105narrowbrownleafspotlowres.pdf');
add('panicle',['Bacterial panicle blight','ബാക്ടീരിയൽ കതിർ കരിച്ചിൽ'],2,[3,4,5],'grain rot bacterial panicle blight of rice',
 ['Look for patches of upright heads with discoloured or poorly filled grains.','നിറം മാറിയതോ പതിരായതോ ആയ മണികളുള്ള കതിരുകൾ കൂട്ടമായി നിവർന്നു നിൽക്കുന്നുണ്ടോ എന്ന് നോക്കൂ.'],
 ['Compare upright heads with bending, filled heads. Ask an expert to check other causes of empty grains.','കതിരുകളിലെ മണികൾ താരതമ്യം ചെയ്യൂ. പതിരാകാൻ പല കാരണങ്ങളുള്ളതിനാൽ സ്ഥിരീകരണം തേടൂ.'],
 px+'300032/bacterial-panicle-blight/');
add('stemrot',['Stem rot of rice','തണ്ടുചീയൽ'],1,[2,3,4,5],'rice stem rot',
 ['Black marks can appear on the outer sheath at water level. Stems can weaken and bend.','ജലനിരപ്പിൽ പുറത്തെ പോളയിൽ ചെറിയ കറുത്ത പാടുകൾ കാണാം. തണ്ട് ദുർബലമായി ചായാം.'],
 ['Photograph the base and note whether nearby stems have fallen.','ചുവടിന്റെ ചിത്രമെടുക്കൂ. അടുത്ത തണ്ടുകൾ വീണിട്ടുണ്ടോ എന്ന് രേഖപ്പെടുത്തൂ.'],
 tn+'cpdisstemrot.html');
add('sheath-rot',['Sheath rot of rice','പോള ചീയൽ'],1,[3,4,5],'rice sheath rot',
 ['Check the upper sheath around the emerging head for blotches. The head may only emerge partly.','കതിർ പുറത്തുവരുന്ന മുകളിലെ പോളയിൽ പാടുണ്ടോ എന്ന് നോക്കൂ. കതിർ പൂർണമായി പുറത്തുവരാതിരിക്കാം.'],
 ['Photograph the upper sheath and emerging head together.','കതിരും അതിനെ പൊതിയുന്ന പോളയും ഒരുമിച്ച് ചിത്രമെടുക്കൂ.'],
 tn+'cpdissrsb.html');
add('bakanae',['Bakanae and foot rot','ബക്കാനേ രോഗം'],1,[1,2,3],'bakanae disease foolish seedling',
 ['An unusually tall, pale, thin seedling may stand above the row.','മറ്റുള്ളവയെക്കാൾ ഉയരമുള്ളതും നേർത്തതും വിളറിയതുമായ ഞാറുകൾ ശ്രദ്ധിക്കൂ.'],
 ['Compare plants of the same age and variety from the side.','ഒരേ പ്രായവും ഇനവുമുള്ള ചെടികളെ താരതമ്യം ചെയ്യൂ. ഉയരം കാണുന്നവിധം ചിത്രമെടുക്കൂ.'],
 crops+'rice_9.html');
add('collar',['Foot and collar rot','ചുവടും കഴുത്തും ചീയൽ'],1,[1,2,3,4,5],'collar rot foot rot',
 ['Check for a discoloured stem base, wilting and white threads near the soil.','തണ്ടിന്റെ ചുവട്ടിലെ നിറമാറ്റം, വാട്ടം, മണ്ണിനടുത്ത് വെളുത്ത നാരുകൾ എന്നിവ നോക്കൂ.'],
 ['This reference covers several crops. Show the rice plant and its base to a local adviser.','പല വിളകളിലും കാണുന്ന ലക്ഷണങ്ങളാണിവ. നെൽച്ചെടിയും ചുവടും കൃഷി ഉദ്യോഗസ്ഥനെ കാണിക്കൂ.'],
 px+'100132/foot-and-collar-rot/');
add('udbatta',['Udbatta disease of rice','ഉദ്ബട്ട രോഗം'],1,[3,4,5],'incense stick agarbatti udbatta',
 ['Branches of a rice head stay together in a narrow upright rod.','കതിരിന്റെ ശാഖകൾ വേർപിരിയാതെ നേർത്ത കോൽപോലെ നിവർന്നു നിൽക്കും.'],
 ['Photograph the full head beside a normally branched head.','സാധാരണ കതിരിനൊപ്പം ഈ കതിരും വച്ച് ചിത്രമെടുക്കൂ.'],
 tn+'cpdisudbtta.html');
add('stackburn',['Stackburn of rice','നെല്ലിലെ സ്റ്റാക്ക്ബേൺ'],1,[1,2,4,5],'stack burn',
 ['Look for oval marks with pale centres dotted with smaller specks.','ഇളം നിറമുള്ള നടുവിൽ ചെറിയ കുത്തുകളുള്ള വട്ടപ്പാടുകൾ ശ്രദ്ധിക്കൂ.'],
 ['Photograph one clear mark and check ripening grains for discolouration.','പാട് വ്യക്തമായി ചിത്രമെടുക്കൂ. മണികളിൽ നിറമാറ്റമുണ്ടോ എന്നും നോക്കൂ.'],
 px+'100287/stackburn-of-rice/');
add('rice-bug',['Rice bug','ചാഴി'],0,[3,4,5],'gundhi ear head bug rice earhead bug',
 ['Look for slim, long-legged bugs on developing grains. The small field photo shows the crop.','പാൽപ്പരുവത്തിലുള്ള കതിരിൽ നീണ്ട കാലുള്ള മെലിഞ്ഞ ചാഴികളെ നോക്കൂ. ചിത്രത്തിൽ കാണുന്നത് വിളയാണ്.'],
 ['Take a close photo of the insect on the panicle and note the grain stage.','കതിരിലെ കീടത്തിന്റെ അടുത്ത ചിത്രമെടുക്കൂ. മണിയുടെ വളർച്ചാഘട്ടം കുറിക്കൂ.'],
 tn+'cppests_earheadbug.html');
add('whiteback',['Whitebacked planthopper','വെള്ളമുതുകൻ മുഞ്ഞ'],0,[1,2,3,4],'white backed planthopper WBPH',
 ['Look low on stems for small hoppers with a pale stripe down the back.','തണ്ടിന്റെ താഴെ മുതുകിൽ വെളുത്ത വരയുള്ള ചെറിയ മുഞ്ഞകളെ നോക്കൂ.'],
 ['Take side and top views to compare with brown planthopper.','തവിട്ടു മുഞ്ഞയുമായി താരതമ്യം ചെയ്യാൻ മുകളിൽനിന്നും വശത്തുനിന്നും അടുത്ത ചിത്രമെടുക്കൂ.'],
 tn+'cppests_WBPH.html');
add('caseworm',['Rice case worm','കുഴൽപ്പുഴു'],0,[1,2],'caseworm',
 ['Look for cut leaf tips and tiny tubes of leaf pieces floating on the water.','മുറിച്ച ഇലത്തുമ്പുകളും വെള്ളത്തിൽ പൊങ്ങിക്കിടക്കുന്ന ചെറിയ ഇലക്കുഴലുകളും ശ്രദ്ധിക്കൂ.'],
 ['Photograph a floating case beside a damaged leaf.','വെള്ളത്തിലെ ഇലക്കുഴലും കേടായ ഇലയും ചിത്രമെടുക്കൂ.'],
 'https://www.agritech.tnau.ac.in/crop_protection/rice/crop_prot_crop_insectpest%20_cereals_paddy_3.html');
add('aphids',['Aphids','ഇലപ്പേൻ'],0,[1,2],'aphid',
 ['Check soft shoots and leaf undersides for clusters of tiny insects.','തളിരിലും ഇലയുടെ അടിയിലും കൂട്ടമായിരിക്കുന്ന ചെറുകീടങ്ങളെ നോക്കൂ.'],
 ['Photograph a cluster and a single insect in focus.','കൂട്ടത്തെയും ഒരു കീടത്തെയും വ്യക്തമായി ചിത്രമെടുക്കൂ.'],
 px+'600002/aphids/');
add('termites',['Termites','ചിതൽ'],0,[1,2,5],'termite',
 ['In dry areas, check wilted plants for insects around damaged roots.','വരണ്ട ഭാഗത്ത് വാടിയ ചെടികളും കേടായ വേരിനടുത്തുള്ള കീടങ്ങളും ശ്രദ്ധിക്കൂ.'],
 ['Check for insects before attributing wilting to termites.','വാട്ടം കണ്ടാൽ ചിതൽ ഉണ്ടോ എന്ന് ആദ്യം നോക്കൂ.'],
 px+'600232/termites/');
add('armyworm',['Fall armyworm','ഫാൾ ആർമിവോം'],0,[1,2,3,4,5],'fall army worm caterpillar',
 ['Check young leaves for ragged holes. Other caterpillars can cause similar damage.','ഇളം ഇലകളിൽ ക്രമമില്ലാത്ത തുളകൾ നോക്കൂ. മറ്റു പുഴുക്കളും ഇങ്ങനെ തുളയിടാം.'],
 ['Photograph the head and back of the caterpillar for identification.','തിരിച്ചറിയാൻ പുഴുവിന്റെ തലയും പുറവും വ്യക്തമായി ചിത്രമെടുക്കൂ.'],
 px+'600039/fall-armyworm/');
add('froghopper',['Demerara froghopper','ഡെമറാറ ഫ്രോഗ്ഹോപ്പർ'],0,[1,2],'spittlebug frog hopper',
 ['Young froghoppers can hide in white foam. The presence of this species in your district is unconfirmed.','വെളുത്ത പതയ്ക്കുള്ളിൽ കുഞ്ഞുങ്ങളുണ്ടാകാം. ഈ ഇനം നിങ്ങളുടെ ജില്ലയിൽ ഉണ്ടെന്ന് സ്ഥിരീകരിച്ചിട്ടില്ല.'],
 ['Photograph the foam and insect separately. Seek local identification.','പതയും കീടവും പ്രത്യേകം ചിത്രമെടുക്കൂ. ഇനം തിരിച്ചറിയാൻ കൃഷി ഉദ്യോഗസ്ഥനെ സമീപിക്കൂ.'],
 px+'600130/demerara-froghopper/');
add('healthy',['Healthy-looking rice leaf','ആരോഗ്യമുള്ളതായി തോന്നുന്ന ഇല'],3,[1,2,3,4,5],'healthy plant normal',
 ['Compare with a leaf of similar age showing even colour and no obvious damage.','ഒരേ പ്രായത്തിലുള്ള, നിറം ഒരുപോലെയുള്ളതും പ്രകടമായ കേടില്ലാത്തതുമായ ഇലയുമായി താരതമ്യം ചെയ്യൂ.'],
 ['Early damage can be hard to see. Check both sides and nearby plants.','തുടക്കത്തിലെ കേടുകൾ കാണാൻ ബുദ്ധിമുട്ടാണ്. ഇരുവശവും അടുത്ത ചെടികളും നോക്കൂ.'],
 'https://www.knowledgebank.irri.org/step-by-step-production/growth/pests-and-diseases');
for (const e of entries) {
  const extra={brown_spot:'spot', bph:'bph', blight:'leaf-blight', smut:'smut'}[e.key];
  if(extra)e.altImg='guide/'+extra;
  const alias={brown_spot:'brown spot of rice',bph:'BPH brown plant hopper',blight:'bacterial blight of rice BLB bacterial leaf blight',folder:'rice leaffolder leaf roller',borer:'stem borer',smut:'rice false smut'};
  e.aliases ||= alias[e.key] || '';
}
