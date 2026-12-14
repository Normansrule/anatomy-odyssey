# Asset credits

Every shipped asset gets one row in the table at the end of this file: file, what it is, author or source, license, and link. `tools/zanatomy_export_blender.py` appends rows automatically when it exports anatomy meshes. CI fails if `assets/manifest.json` is out of date.

## Rules

- **Anatomy** (`assets/anatomy/`): derived from BodyParts3D (CC BY-SA 2.1 Japan), directly or through Z-Anatomy (CC BY-SA 4.0). Derivatives stay CC BY-SA and credit every project they come through. ShareAlike applies to these files, not to the code.
- **Molecular** (`assets/molecular/`): prefer CC0 or public-domain files from NIH 3D, RCSB PDB and PubChem. Record each file's license individually, and cite every PDB ID.
- **Never** add a NonCommercial (NC) asset, such as many AnatomyTOOL models or the CC BY-NC-SA copies of BodyParts3D.

## Data references (not redistributed)

| Item | Used for | Source | License / terms | Link |
|---|---|---|---|---|
| Generated small molecules (`src/library/data/molecules.json`) | 3D geometry for the 20 amino acids, 8 nucleotides, ATP, ADP, phosphate, POPC, water, carbonic acid, bicarbonate and hydronium, generated from SMILES by `tools/gen_molecules.py` | RDKit (BSD-3-Clause), ETKDG v3, MMFF94 | Output covered by this project's MIT license | https://www.rdkit.org/ |
| PDB 1AOI (nucleosome core particle) | Dimensions of the nucleosome scene (superhelix radius, pitch, turns); no coordinates used | Luger et al., 1997; RCSB PDB | CC0 1.0 (PDB archive data) | https://www.rcsb.org/structure/1AOI |
| PubChem CID 33032 (glutamate), 977 (O₂), 280 (CO₂) | Formulas and bonding checked for the glutamate and gas scenes; geometry is built from idealized bond lengths | National Library of Medicine | Public domain (U.S. government work) | https://pubchem.ncbi.nlm.nih.gov/ |
| Carbonic anhydrase II (human) | Outline (about 40 × 42 × 55 Å), cleft depth, zinc ligands (His94, His96, His119) and proton shuttle (His64) for the enzyme scene; bead positions are generated, not crystal coordinates | Bertini et al., Bioinorganic Chemistry; Lindskog, 1997 | Facts only | https://doi.org/10.1016/S0163-7258(96)00198-2 |
| PDB 1BNA (Dickerson dodecamer) | Sequence shown in the DNA scene; geometry follows standard B-DNA dimensions, not these coordinates | Drew et al., 1981; RCSB PDB | CC0 1.0 (PDB archive data) | https://www.rcsb.org/structure/1BNA |

## Software and fonts

| Item | License | Link |
|---|---|---|
| three.js | MIT | https://github.com/mrdoob/three.js |
| anime.js (presentation motion) | MIT | https://github.com/juliangarnier/anime |
| Tauri (desktop shell) | MIT or Apache-2.0 | https://github.com/tauri-apps/tauri |
| Atkinson Hyperlegible Next (Braille Institute) | SIL Open Font License 1.1 | https://www.brailleinstitute.org/freefont/ |
| Literata (TypeTogether for Google) | SIL Open Font License 1.1 | https://github.com/googlefonts/literata |
| axe-core (accessibility audit, development only; never shipped) | MPL-2.0 | https://github.com/dequelabs/axe-core |

## Shipped assets

The whole-body anatomy is the one downloaded 3D asset. Every other scene's geometry is generated in code (`src/scenes/`, `src/library/`), and tissue textures are generated in code from seeded noise (`src/engine/textures/`); both are covered by the MIT license.

| File | Description | Source / author | License | Link |
|---|---|---|---|---|
| `anatomy/body.glb` | 390 labeled meshes: BodyParts3D parts (skin, muscles, heart, vessels, lungs, brain, gut, kidneys, glands) smoothed, simplified, moved into the app's frame and quantized by `tools/build_body_meshes.py`, and Z-Anatomy's 258 bones and teeth (`tools/zanatomy_skeleton.py`: decimated, fitted onto the BodyParts3D skeleton with a similarity transform, mean error about 1 mm, with baked ambient occlusion in a vertex color). `src/data/bodyLandmarks.json` holds positions measured from the same meshes. | BodyParts3D release 3.0, © The Database Center for Life Science (DBCLS), Japan; Mitsuhashi et al., Nucleic Acids Research 2009; via the mirror by Kevin Mattheus Moerman. Z-Anatomy by Lluís Vinent and Gauthier Kervyn. | CC BY-SA 2.1 Japan (BodyParts3D parts); CC BY-SA 4.0 (Z-Anatomy bones, and the bundle as a whole) | https://lifesciencedb.jp/bp3d/ , https://github.com/Kevin-Mattheus-Moerman/BodyParts3D , https://github.com/Z-Anatomy/Models-of-human-anatomy |
