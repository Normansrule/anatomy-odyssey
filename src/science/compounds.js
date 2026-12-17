// The chemistry printed beside each molecule: its molecular formula, its
// IUPAC name and the balanced reactions it takes part in in the body.
//
// formula       the neutral molecule (or the ion, for ions such as HCO₃⁻),
//               matching the IUPAC name, in Hill order
// modelFormula  the form the 3D model draws, as it exists at body pH (7.4),
//               when that differs (e.g. ATP⁴⁻, the zwitterion of an amino acid)
// model         the id in src/library/data/molecules.json the model is built
//               from; tests check modelFormula against its atoms
// iupac         the systematic (IUPAC) name, as PubChem prints it; proteins
//               have none, so `iupacNote` explains instead
//
// Every reaction is checked for balance (atoms and charge) in
// tests/compounds.test.js.
import { ATP_DELTA_G0 } from './equations.js';
import { pretty, prettyReaction } from './formula.js';

export const COMPOUNDS = {
  glucose: { name: 'β-D-Glucose', formula: 'C6H12O6', model: 'glucose', iupac: '(2R,3R,4S,5S,6R)-6-(hydroxymethyl)oxane-2,3,4,5-tetrol' },
  atp: { name: 'Adenosine triphosphate (ATP)', formula: 'C10H16N5O13P3', modelFormula: 'C10H12N5O13P3^4-', model: 'atp', iupac: '[[(2R,3S,4R,5R)-5-(6-aminopurin-9-yl)-3,4-dihydroxyoxolan-2-yl]methoxy-hydroxyphosphoryl] phosphono hydrogen phosphate' },
  adp: { name: 'Adenosine diphosphate (ADP)', formula: 'C10H15N5O10P2', modelFormula: 'C10H12N5O10P2^3-', model: 'adp', iupac: '[(2R,3S,4R,5R)-5-(6-aminopurin-9-yl)-3,4-dihydroxyoxolan-2-yl]methyl phosphono hydrogen phosphate' },
  pi: { name: 'Hydrogen phosphate (Pᵢ)', formula: 'HPO4^2-', model: 'pi', iupac: 'hydrogen phosphate' },
  water: { name: 'Water', formula: 'H2O', model: 'water', iupac: 'oxidane' },
  h2co3: { name: 'Carbonic acid', formula: 'H2CO3', model: 'h2co3', iupac: 'carbonic acid' },
  hco3: { name: 'Bicarbonate', formula: 'HCO3^-', model: 'hco3', iupac: 'hydrogen carbonate' },
  h3o: { name: 'Hydronium', formula: 'H3O^+', model: 'h3o', iupac: 'oxidanium' },
  o2: { name: 'Oxygen', formula: 'O2', iupac: 'dioxygen' },
  co2: { name: 'Carbon dioxide', formula: 'CO2', iupac: 'carbon dioxide' },
  n2: { name: 'Nitrogen', formula: 'N2', iupac: 'dinitrogen' },
  glutamate: { name: 'L-Glutamate', formula: 'C5H9NO4', modelFormula: 'C5H8NO4^-', iupac: '(2S)-2-aminopentanedioic acid' },
  acetylcholine: { name: 'Acetylcholine', formula: 'C7H16NO2^+', model: 'acetylcholine', iupac: '2-acetyloxy-N,N,N-trimethylethan-1-aminium' },
  histamine: { name: 'Histamine', formula: 'C5H9N3', modelFormula: 'C5H10N3^+', model: 'histamine', iupac: '2-(1H-imidazol-5-yl)ethan-1-amine' },
  urea: { name: 'Urea', formula: 'CH4N2O', model: 'urea', iupac: 'urea (carbonic diamide)' },
  thyroxine: { name: 'Thyroxine (T₄)', formula: 'C15H11I4NO4', model: 'thyroxine', iupac: '(2S)-2-amino-3-[4-(4-hydroxy-3,5-diiodophenoxy)-3,5-diiodophenyl]propanoic acid' },
  t3: { name: 'Triiodothyronine (T₃)', formula: 'C15H12I3NO4', model: 't3', iupac: '(2S)-2-amino-3-[4-(4-hydroxy-3-iodophenoxy)-3,5-diiodophenyl]propanoic acid' },
  'vitamin-d3': { name: 'Vitamin D₃ (cholecalciferol)', formula: 'C27H44O', model: 'vitamin-d3', iupac: '(1S,3Z)-3-[(2E)-2-[(1R,3aS,7aR)-7a-methyl-1-[(2R)-6-methylheptan-2-yl]-2,3,3a,5,6,7-hexahydro-1H-inden-4-ylidene]ethylidene]-4-methylidenecyclohexan-1-ol' },
  'retinal-11-cis': { name: '11-cis-Retinal', formula: 'C20H28O', model: 'retinal-11-cis', iupac: '(2E,4Z,6E,8E)-3,7-dimethyl-9-(2,6,6-trimethylcyclohex-1-en-1-yl)nona-2,4,6,8-tetraenal' },
  'retinal-all-trans': { name: 'all-trans-Retinal', formula: 'C20H28O', model: 'retinal-all-trans', iupac: '(2E,4E,6E,8E)-3,7-dimethyl-9-(2,6,6-trimethylcyclohex-1-en-1-yl)nona-2,4,6,8-tetraenal' },
  bilirubin: { name: 'Bilirubin', formula: 'C33H36N4O6', model: 'bilirubin', iupac: '3-[2-[[3-(2-carboxyethyl)-5-[(Z)-(3-ethenyl-4-methyl-5-oxopyrrol-2-ylidene)methyl]-4-methyl-1H-pyrrol-2-yl]methyl]-5-[(Z)-(4-ethenyl-3-methyl-5-oxopyrrol-2-ylidene)methyl]-4-methyl-1H-pyrrol-3-yl]propanoic acid' },
  vanillin: { name: 'Vanillin', formula: 'C8H8O3', model: 'vanillin', iupac: '4-hydroxy-3-methoxybenzaldehyde' },
  popc: { name: 'POPC (a phosphatidylcholine)', formula: 'C42H82NO8P', model: 'popc', iupac: '[(2R)-3-hexadecanoyloxy-2-[(Z)-octadec-9-enoyl]oxypropyl] 2-(trimethylazaniumyl)ethyl phosphate' },
  cholesterol: { name: 'Cholesterol', formula: 'C27H46O', iupac: '(3S,8S,9S,10R,13R,14S,17R)-10,13-dimethyl-17-[(2R)-6-methylheptan-2-yl]-2,3,4,7,8,9,11,12,14,15,16,17-dodecahydro-1H-cyclopenta[a]phenanthren-3-ol' },
  cgmp: { name: 'Cyclic GMP (cGMP)', formula: 'C10H12N5O7P', iupac: '2-amino-9-[(4aR,6R,7R,7aS)-2,7-dihydroxy-2-oxo-4a,6,7,7a-tetrahydro-4H-furo[3,2-d][1,3,2]dioxaphosphinin-6-yl]-1H-purin-6-one' },
  heme: { name: 'Heme b', formula: 'C34H32FeN4O4', iupac: '3-[18-(2-carboxyethyl)-8,13-bis(ethenyl)-3,7,12,17-tetramethylporphyrin-21,23-diid-2-yl]propanoic acid;iron(2+)' },
  hemoglobin: { name: 'Hemoglobin A (α₂β₂)', formula: 'C2952H4664N812O832S8Fe4', iupac: null, iupacNote: 'A protein has no IUPAC name: it is named for its chains, two α and two β, each holding one heme.' },
  insulin: { name: 'Human insulin', formula: 'C257H383N65O77S6', iupac: null, iupacNote: 'A protein has no IUPAC name: insulin is two chains (A, 21 amino acids; B, 30) joined by two disulfide bridges.' },

  // The 20 amino acids, drawn as zwitterions (NH₃⁺ and COO⁻), as they are in water at pH 7.4.
  gly: { name: 'Glycine', formula: 'C2H5NO2', model: 'gly', iupac: '2-aminoacetic acid' },
  ala: { name: 'Alanine', formula: 'C3H7NO2', model: 'ala', iupac: '(2S)-2-aminopropanoic acid' },
  val: { name: 'Valine', formula: 'C5H11NO2', model: 'val', iupac: '(2S)-2-amino-3-methylbutanoic acid' },
  leu: { name: 'Leucine', formula: 'C6H13NO2', model: 'leu', iupac: '(2S)-2-amino-4-methylpentanoic acid' },
  ile: { name: 'Isoleucine', formula: 'C6H13NO2', model: 'ile', iupac: '(2S,3S)-2-amino-3-methylpentanoic acid' },
  pro: { name: 'Proline', formula: 'C5H9NO2', model: 'pro', iupac: '(2S)-pyrrolidine-2-carboxylic acid' },
  phe: { name: 'Phenylalanine', formula: 'C9H11NO2', model: 'phe', iupac: '(2S)-2-amino-3-phenylpropanoic acid' },
  trp: { name: 'Tryptophan', formula: 'C11H12N2O2', model: 'trp', iupac: '(2S)-2-amino-3-(1H-indol-3-yl)propanoic acid' },
  met: { name: 'Methionine', formula: 'C5H11NO2S', model: 'met', iupac: '(2S)-2-amino-4-(methylsulfanyl)butanoic acid' },
  ser: { name: 'Serine', formula: 'C3H7NO3', model: 'ser', iupac: '(2S)-2-amino-3-hydroxypropanoic acid' },
  thr: { name: 'Threonine', formula: 'C4H9NO3', model: 'thr', iupac: '(2S,3R)-2-amino-3-hydroxybutanoic acid' },
  cys: { name: 'Cysteine', formula: 'C3H7NO2S', model: 'cys', iupac: '(2R)-2-amino-3-sulfanylpropanoic acid' },
  tyr: { name: 'Tyrosine', formula: 'C9H11NO3', model: 'tyr', iupac: '(2S)-2-amino-3-(4-hydroxyphenyl)propanoic acid' },
  asn: { name: 'Asparagine', formula: 'C4H8N2O3', model: 'asn', iupac: '(2S)-2,4-diamino-4-oxobutanoic acid' },
  gln: { name: 'Glutamine', formula: 'C5H10N2O3', model: 'gln', iupac: '(2S)-2,5-diamino-5-oxopentanoic acid' },
  asp: { name: 'Aspartate', formula: 'C4H7NO4', modelFormula: 'C4H6NO4^-', model: 'asp', iupac: '(2S)-2-aminobutanedioic acid' },
  glu: { name: 'Glutamate', formula: 'C5H9NO4', modelFormula: 'C5H8NO4^-', model: 'glu', iupac: '(2S)-2-aminopentanedioic acid' },
  lys: { name: 'Lysine', formula: 'C6H14N2O2', modelFormula: 'C6H15N2O2^+', model: 'lys', iupac: '(2S)-2,6-diaminohexanoic acid' },
  arg: { name: 'Arginine', formula: 'C6H14N4O2', modelFormula: 'C6H15N4O2^+', model: 'arg', iupac: '(2S)-2-amino-5-(diaminomethylideneamino)pentanoic acid' },
  his: { name: 'Histidine', formula: 'C6H9N3O2', model: 'his', iupac: '(2S)-2-amino-3-(1H-imidazol-5-yl)propanoic acid' },

  // The eight nucleotides, drawn with the phosphate's two charges (−2) as at pH 7.4.
  damp: { name: 'dAMP', formula: 'C10H14N5O6P', modelFormula: 'C10H12N5O6P^2-', model: 'damp', iupac: '[(2R,3S,5R)-5-(6-aminopurin-9-yl)-3-hydroxyoxolan-2-yl]methyl dihydrogen phosphate' },
  dtmp: { name: 'dTMP', formula: 'C10H15N2O8P', modelFormula: 'C10H13N2O8P^2-', model: 'dtmp', iupac: '[(2R,3S,5R)-3-hydroxy-5-(5-methyl-2,4-dioxopyrimidin-1-yl)oxolan-2-yl]methyl dihydrogen phosphate' },
  dgmp: { name: 'dGMP', formula: 'C10H14N5O7P', modelFormula: 'C10H12N5O7P^2-', model: 'dgmp', iupac: '[(2R,3S,5R)-5-(2-amino-6-oxo-1H-purin-9-yl)-3-hydroxyoxolan-2-yl]methyl dihydrogen phosphate' },
  dcmp: { name: 'dCMP', formula: 'C9H14N3O7P', modelFormula: 'C9H12N3O7P^2-', model: 'dcmp', iupac: '[(2R,3S,5R)-5-(4-amino-2-oxopyrimidin-1-yl)-3-hydroxyoxolan-2-yl]methyl dihydrogen phosphate' },
  amp: { name: 'AMP', formula: 'C10H14N5O7P', modelFormula: 'C10H12N5O7P^2-', model: 'amp', iupac: '[(2R,3S,4R,5R)-5-(6-aminopurin-9-yl)-3,4-dihydroxyoxolan-2-yl]methyl dihydrogen phosphate' },
  ump: { name: 'UMP', formula: 'C9H13N2O9P', modelFormula: 'C9H11N2O9P^2-', model: 'ump', iupac: '[(2R,3S,4R,5R)-5-(2,4-dioxopyrimidin-1-yl)-3,4-dihydroxyoxolan-2-yl]methyl dihydrogen phosphate' },
  gmp: { name: 'GMP', formula: 'C10H14N5O8P', modelFormula: 'C10H12N5O8P^2-', model: 'gmp', iupac: '[(2R,3S,4R,5R)-5-(2-amino-6-oxo-1H-purin-9-yl)-3,4-dihydroxyoxolan-2-yl]methyl dihydrogen phosphate' },
  cmp: { name: 'CMP', formula: 'C9H14N3O8P', modelFormula: 'C9H12N3O8P^2-', model: 'cmp', iupac: '[(2R,3S,4R,5R)-5-(4-amino-2-oxopyrimidin-1-yl)-3,4-dihydroxyoxolan-2-yl]methyl dihydrogen phosphate' },
};

/**
 * Reactions, each written as stages (a side is a list of species) joined by
 * arrows. `names` is the same reaction in words; `where` says where and
 * what drives it in the body.
 */
export const REACTIONS = {
  respiration: {
    label: 'Cellular respiration (overall)',
    stages: [['C6H12O6', '6 O2'], ['6 CO2', '6 H2O']],
    arrows: ['→'],
    names: 'glucose + oxygen → carbon dioxide + water',
    where: 'In the cytosol and mitochondria, in many enzyme steps. It releases about 2,870 kJ per mole of glucose, about a third of it caught as 30–32 ATP.',
  },
  'atp-hydrolysis': {
    label: 'ATP hydrolysis',
    stages: [['C10H12N5O13P3^4-', 'H2O'], ['C10H12N5O10P2^3-', 'HPO4^2-', 'H+']],
    arrows: ['→'],
    names: 'ATP⁴⁻ + water → ADP³⁻ + hydrogen phosphate + H⁺',
    where: `Wherever work is done: muscle myosin, ion pumps, building molecules. ΔG°′ ≈ ${ATP_DELTA_G0} kJ/mol; nearer −50 to −60 kJ/mol at the concentrations inside a cell.`,
  },
  'atp-synthesis': {
    label: 'ATP synthesis',
    stages: [['C10H12N5O10P2^3-', 'HPO4^2-', 'H+'], ['C10H12N5O13P3^4-', 'H2O']],
    arrows: ['→'],
    names: 'ADP³⁻ + hydrogen phosphate + H⁺ → ATP⁴⁻ + water',
    where: 'ATP synthase in the inner mitochondrial membrane, turned like a turbine by protons flowing back in.',
  },
  'hb-oxygen': {
    label: 'Hemoglobin loads oxygen',
    stages: [['Hb', '4 O2'], ['Hb(O2)4']],
    arrows: ['⇌'],
    names: 'deoxyhemoglobin + 4 oxygen ⇌ oxyhemoglobin',
    where: 'In the lungs (high O₂) it runs to the right; in working tissue (low O₂, more CO₂ and H⁺) it runs back to the left and lets oxygen go: the Bohr effect.',
  },
  'heme-oxygen': {
    label: 'One heme binds one oxygen',
    stages: [['C34H32FeN4O4', 'O2'], ['C34H32FeN4O6']],
    arrows: ['⇌'],
    names: 'heme (Fe²⁺) + oxygen ⇌ oxyheme',
    where: 'The iron stays Fe²⁺: O₂ sits on it without rusting it, held in a pocket of the globin chain.',
  },
  'co2-hydration': {
    label: 'Carbon dioxide meets water',
    stages: [['CO2', 'H2O'], ['H2CO3'], ['HCO3-', 'H+']],
    arrows: ['⇌', '⇌'],
    names: 'carbon dioxide + water ⇌ carbonic acid ⇌ bicarbonate + H⁺',
    where: 'Carbonic anhydrase in red blood cells speeds the first step about a million times. Blood carries most of its CO₂ this way, as bicarbonate, and the same balance holds blood pH near 7.4.',
  },
  'water-acid': {
    label: 'Water takes a proton',
    stages: [['H2O', 'H+'], ['H3O+']],
    arrows: ['⇌'],
    names: 'water + H⁺ ⇌ hydronium',
    where: 'A bare proton never floats free in water: it rides on a water molecule as H₃O⁺.',
  },
  'ach-hydrolysis': {
    label: 'Acetylcholine is cleared',
    stages: [['C7H16NO2+', 'H2O'], ['C2H3O2-', 'C5H14NO+', 'H+']],
    arrows: ['→'],
    names: 'acetylcholine + water → acetate + choline + H⁺',
    where: 'Acetylcholinesterase in the synaptic cleft, about 10,000 molecules a second per enzyme, so each signal is brief.',
  },
  'urea-net': {
    label: 'Urea is made (net)',
    stages: [['2 NH3', 'CO2'], ['CH4N2O', 'H2O']],
    arrows: ['→'],
    names: 'ammonia + carbon dioxide → urea + water',
    where: 'The net result of the urea cycle in liver cells, which spends 3 ATP per urea; the kidneys then filter it out.',
  },
  'histamine-made': {
    label: 'Histamine is made',
    stages: [['C6H9N3O2'], ['C5H9N3', 'CO2']],
    arrows: ['→'],
    names: 'histidine → histamine + carbon dioxide',
    where: 'Histidine decarboxylase in mast cells and basophils, which store the histamine in granules.',
  },
  't4-to-t3': {
    label: 'T₄ becomes T₃',
    stages: [['C15H11I4NO4', '2 e-', 'H+'], ['C15H12I3NO4', 'I-']],
    arrows: ['→'],
    names: 'thyroxine + 2 e⁻ + H⁺ → triiodothyronine + iodide',
    where: 'Deiodinase enzymes in the liver, kidney and target tissues strip one iodine from the outer ring, turning T₄ into the more active T₃.',
  },
  'vitamin-d': {
    label: 'Sunlight makes vitamin D₃',
    stages: [['C27H44O'], ['C27H44O'], ['C27H44O']],
    arrows: ['→', '→'],
    // The atoms never change, so the formula alone would read X → X → X: name each shape instead.
    display: '7-DHC → pre-D₃ → D₃  (all C₂₇H₄₄O)',
    names: '7-dehydrocholesterol → previtamin D₃ → vitamin D₃',
    where: 'In the skin: UVB light breaks one ring open (step 1), then body warmth shifts a hydrogen over hours (step 2). The atoms are the same; only the shape changes.',
  },
  'retinal-flip': {
    label: 'Light flips retinal',
    stages: [['C20H28O'], ['C20H28O']],
    arrows: ['→'],
    display: '11-cis + hν → all-trans  (both C₂₀H₂₈O)',
    names: '11-cis-retinal + light (hν) → all-trans-retinal',
    where: 'Inside rhodopsin, one photon twists the bond between carbons 11 and 12 straight in about 200 femtoseconds: the first step of seeing.',
  },
  'cgmp-break': {
    label: 'cGMP is broken down',
    stages: [['C10H12N5O7P', 'H2O'], ['C10H14N5O8P']],
    arrows: ['→'],
    names: 'cGMP + water → GMP',
    where: 'Phosphodiesterase in the rod, switched on by light; as cGMP falls, the channels close and the rod signals.',
  },
  'bilirubin-made': {
    label: 'Bilirubin is made',
    stages: [['C33H34N4O6', 'NADPH', 'H+'], ['C33H36N4O6', 'NADP+']],
    arrows: ['→'],
    names: 'biliverdin + NADPH + H⁺ → bilirubin + NADP⁺',
    where: 'Biliverdin reductase, after heme oxygenase opens the heme ring of old red cells (in the spleen and liver).',
  },
  'vanillin-made': {
    label: 'Vanillin is made',
    stages: [['C10H10O4', 'H2O'], ['C8H8O3', 'C2H4O2']],
    arrows: ['→'],
    names: 'ferulic acid + water → vanillin + acetic acid',
    where: 'Vanillin synthase in the cured pod of the vanilla orchid. Your nose only detects it.',
  },
  'glutamate-made': {
    label: 'Glutamate is made',
    stages: [['C5H10N2O3', 'H2O'], ['C5H8NO4-', 'NH4+']],
    arrows: ['→'],
    names: 'glutamine + water → glutamate + ammonium',
    where: 'Glutaminase in nerve terminals refills the vesicles; neighboring glial cells turn used glutamate back into glutamine.',
  },
  'peptide-bond': {
    label: 'Two amino acids join',
    stages: [['2 C2H5NO2'], ['C4H8N2O3', 'H2O']],
    arrows: ['→'],
    names: 'glycine + glycine → glycylglycine + water',
    where: 'On the ribosome: the amine of one amino acid bonds to the carboxyl of the last, releasing water and forming a peptide bond.',
  },
  phosphodiester: {
    label: 'Two nucleotides join',
    stages: [['2 C10H14N5O6P'], ['C20H26N10O11P2', 'H2O']],
    arrows: ['→'],
    names: 'dAMP + dAMP → dinucleotide + water',
    where: 'The net bond in the DNA backbone: a phosphate links one sugar’s 5′ carbon to the next one’s 3′ carbon. Polymerase actually feeds in dATP and releases pyrophosphate.',
  },
  'popc-split': {
    label: 'A phospholipid is split',
    stages: [['C42H82NO8P', 'H2O'], ['C24H50NO7P', 'C18H34O2']],
    arrows: ['→'],
    names: 'POPC + water → lysophosphatidylcholine + oleic acid',
    where: 'Phospholipase A₂ cuts the tail off the middle carbon, freeing fatty acids that cells turn into inflammation signals.',
  },
};

/** Which compound and which reactions each card shows. */
export const CARD_CHEM = {
  glucose: { compound: 'glucose', reactions: ['respiration'] },
  'living-cell': { reactions: ['respiration', 'atp-hydrolysis'] },
  cytosol: { reactions: ['atp-hydrolysis'] },
  mitochondrion: { reactions: ['respiration', 'atp-synthesis'] },
  atp: { compound: 'atp', reactions: ['atp-hydrolysis', 'atp-synthesis'] },
  'atp-hydrolysis': { compound: 'atp', reactions: ['atp-hydrolysis'] },
  'phosphoanhydride-bond': { compound: 'atp', reactions: ['atp-hydrolysis'] },
  'atp-cycle': { compound: 'atp', reactions: ['atp-hydrolysis'] },
  'myosin-head': { reactions: ['atp-hydrolysis'] },
  'phosphate-group': { compound: 'pi', reactions: ['phosphodiester'] },
  hemoglobin: { compound: 'hemoglobin', reactions: ['hb-oxygen'] },
  'oxygen-binding': { compound: 'hemoglobin', reactions: ['hb-oxygen', 'heme-oxygen'] },
  globin: { compound: 'hemoglobin', reactions: ['hb-oxygen'] },
  heme: { compound: 'heme', reactions: ['heme-oxygen'] },
  'heme-iron': { compound: 'heme', reactions: ['heme-oxygen'] },
  porphyrin: { compound: 'heme', reactions: ['heme-oxygen'] },
  blood: { reactions: ['hb-oxygen', 'co2-hydration'] },
  'red-blood-cell': { compound: 'hemoglobin', reactions: ['hb-oxygen', 'co2-hydration'] },
  'carbonic-anhydrase': { reactions: ['co2-hydration'] },
  'enzyme-active-site': { reactions: ['co2-hydration'] },
  'bicarbonate-buffer': { compound: 'hco3', reactions: ['co2-hydration', 'water-acid'] },
  bicarbonate: { compound: 'hco3', reactions: ['co2-hydration'] },
  'carbonic-acid': { compound: 'h2co3', reactions: ['co2-hydration'] },
  hydronium: { compound: 'h3o', reactions: ['water-acid'] },
  'water-molecule': { compound: 'water', reactions: ['water-acid', 'co2-hydration'] },
  'o2-co2': { reactions: ['respiration', 'hb-oxygen'] },
  'oxygen-molecule': { compound: 'o2', reactions: ['respiration', 'hb-oxygen'] },
  'carbon-dioxide': { compound: 'co2', reactions: ['respiration', 'co2-hydration'] },
  'nitrogen-molecule': { compound: 'n2', reactions: [] },
  acetylcholine: { compound: 'acetylcholine', reactions: ['ach-hydrolysis'] },
  acetylcholinesterase: { compound: 'acetylcholine', reactions: ['ach-hydrolysis'] },
  histamine: { compound: 'histamine', reactions: ['histamine-made'] },
  urea: { compound: 'urea', reactions: ['urea-net'] },
  thyroxine: { compound: 'thyroxine', reactions: ['t4-to-t3'] },
  'vitamin-d3': { compound: 'vitamin-d3', reactions: ['vitamin-d'] },
  ultraviolet: { reactions: ['vitamin-d'] },
  retinal: { compound: 'retinal-11-cis', reactions: ['retinal-flip'] },
  rhodopsin: { compound: 'retinal-11-cis', reactions: ['retinal-flip'] },
  cgmp: { compound: 'cgmp', reactions: ['cgmp-break'] },
  phosphodiesterase: { compound: 'cgmp', reactions: ['cgmp-break'] },
  bilirubin: { compound: 'bilirubin', reactions: ['bilirubin-made'] },
  vanillin: { compound: 'vanillin', reactions: ['vanillin-made'] },
  neurotransmitter: { compound: 'glutamate', reactions: ['glutamate-made'] },
  phospholipids: { compound: 'popc', reactions: ['popc-split'] },
  phospholipid: { compound: 'popc', reactions: ['popc-split'] },
  cholesterol: { compound: 'cholesterol', reactions: [] },
  insulin: { compound: 'insulin', reactions: [] },
  'amino-acids': { reactions: ['peptide-bond'] },
  polypeptide: { reactions: ['peptide-bond'] },
  nucleotides: { reactions: ['phosphodiester'] },
};

/** The card that answers a search for a compound's formula or IUPAC name. */
const HOME_CARD = {
  hco3: 'bicarbonate', h2co3: 'carbonic-acid', h3o: 'hydronium', water: 'water-molecule', o2: 'oxygen-molecule',
  co2: 'carbon-dioxide', n2: 'nitrogen-molecule', pi: 'phosphate-group', popc: 'phospholipids', glutamate: 'neurotransmitter',
  'retinal-11-cis': 'retinal',
};

/** Search words for a card: its compound's formula (as typed, "c6h12o6"), name and IUPAC name. */
export function chemTerms(cardId) {
  const entry = CARD_CHEM[cardId];
  if (!entry?.compound || (HOME_CARD[entry.compound] ?? entry.compound) !== cardId) return [];
  const c = COMPOUNDS[entry.compound];
  const plain = (f) => f.replace(/\^.*$|[+-]$/, '');
  return [...new Set([plain(c.formula), plain(drawnFormula(c)), c.name, c.iupac].filter(Boolean))];
}

/** The formula a compound's model draws (its body-pH form), else its formula. */
export const drawnFormula = (c) => c.modelFormula ?? c.formula;

/** Everything a card prints about its chemistry, or null. */
export function chemFor(cardId) {
  const entry = CARD_CHEM[cardId];
  if (!entry) return null;
  const compound = entry.compound ? { id: entry.compound, ...COMPOUNDS[entry.compound] } : null;
  return { compound, reactions: entry.reactions.map((id) => ({ id, ...REACTIONS[id], text: REACTIONS[id].display ?? prettyReaction(REACTIONS[id]) })) };
}

/** One line for a compound: its formula set in type, and the drawn ion when it differs. */
export function formulaLine(c) {
  return c.modelFormula ? `${pretty(c.formula)} (drawn as ${pretty(c.modelFormula)} at body pH)` : pretty(c.formula);
}
