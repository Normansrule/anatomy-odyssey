# Changelog

## 0.51.0

- **Every molecule shows its chemistry.** Each molecule's card now has a Chemistry section with its molecular formula, its IUPAC name and the balanced reactions it takes part in, each written out in formulas and in words, with where it happens in the body. Glucose shows cellular respiration (C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O), ATP its hydrolysis and synthesis, hemoglobin and blood how oxygen loads (Hb + 4 O₂ ⇌ Hb(O₂)₄) and how CO₂ becomes bicarbonate. Acetylcholine, histamine, urea, thyroxine, vitamin D₃, retinal, cGMP, bilirubin, vanillin, glutamate and the phospholipid each get theirs too, 20 reactions in all. Where the model draws the form found at body pH (ATP⁴⁻, an amino acid's zwitterion), the card gives both formulas. Every reaction is checked by the tests to balance in atoms and in charge, and every model's formula is checked against the atoms it draws.
- **The plate heading carries the formula.** Under the plate's figure, a molecule's formula decodes out of element letters and its main reaction sweeps in.
- **Atoms and groups are labeled on the models.** Every atom carries its element letter (C, H, O, N, P, S, I), and tags mark the functional groups: hydroxyl –OH, phosphate –PO₄, carboxylate –COO⁻, amine –NH₂, ester, aldehyde, benzene and imidazole rings and more, found from the bonds themselves. Pointing at an atom names it in full, such as "Oxygen atom (O), hydroxyl group". A Labels row switches between atoms and groups, either one, or none.
- **The amino acid and nucleotide pickers** give the formula and IUPAC name of the one shown.
- **The cell lab shows the chemistry inside**: respiration, ATP synthesis and ATP hydrolysis, under the forecast chart.
- **Search by formula.** Type C6H12O6, H2O, HCO3 or an IUPAC name such as 4-hydroxy-3-methoxybenzaldehyde to fly to that molecule.

## 0.50.0

- **Type that springs, after animejs.com.** Plate headings now move with anime.js. Each new title springs up out of its baseline a letter at a time, the kicker above it decodes from noise into "Plate 2 of 7 · System tier", the dive's name slides in, and the plate's headline figure counts up to its value (a figure that is not a plain number decodes instead). A scene's control buttons step in one after another when its controls appear. With reduced motion everything simply appears, as before.

## 0.49.0

- **The README poster shows the app as it is.** Its lead tile is now the whole body exactly as the app opens on it, glass skin over the measured skeleton, organs, vessels and nerves, standing on its plinth beside the measuring rod, in place of an older bare skeleton. The wide tile shows the MRI scanner. Both posters, light and dark, are shot fresh from the current build by `tools/shoot-readme-hero.py`, and the version badge is up to date.

## 0.48.0

- **Diffusion scan.** The MRI scanner's Weighting row gains DWI, the scan doctors look at first when someone may be having a stroke. It measures how freely water wanders: where swollen or crowded cells hold it still, the picture shines, and free water goes dark. The stroke glows white where on T2 it was hard to tell from the fluid round the brain, the lung mass stays bright, and the cysts turn black. Like the real scan it is fast, coarse and grainy. Each finding says how it looks on diffusion, and the mystery case can use it too.

## 0.47.0

- **MR angiogram.** The MRI scanner's Weighting row gains MRA: the arteries alone, glowing white on black, the whole tree in one picture as a maximum intensity projection shows it. The aorta runs down the middle with its branches to the neck, arms, lungs, gut, kidneys and pelvis, and the kidneys show faintly behind. Drag the slice bar to turn the tree round, up to a quarter turn either way, as a doctor spins an angiogram to look for a narrowing or a bulge; the side letters follow the turn. The 3D body stands whole while it shows.

## 0.46.0

- **Contrast dye.** The MRI scanner's Weighting row gains T1+C: a T1 scan a minute after gadolinium dye, with the fat signal switched off, as hospitals take one after the plain scans. The dye rides the blood, so the vessels shine and each organ brightens as much as its blood supply, the kidneys most. The fat goes dark, so the organs stand out against it.
- **Cyst or mass?** With dye, a cyst stays black because it is only fluid, while the lung mass lights up because it is living tissue with its own blood supply: the question a radiologist asks of every lump. Each finding says how it takes the dye, and the mystery case can now be solved with it too.

## 0.45.0

- **Measure a finding.** Practice now has Measure: tap two points on the MRI picture and the scanner draws calipers between them and says the distance in centimeters, and what lies between them, as a radiologist sizes a finding for the report so the next scan can show whether it has grown. The liver cyst measures about 4.8 cm across, the stroke about 3.6 cm. Tap again to start a new measurement; the calipers stay while you change the weighting and clear when you move to another slice.
- **A tap on a finding names the finding.** A finding is painted over the organ it sits in, so tapping it in Find it or Measure now names the finding rather than the brain or liver under it.

## 0.44.0

- **Findings on the scan.** The MRI scanner can draw in four things a radiologist looks for: a stroke a day or two old (swollen, watery brain tissue, bright on T2), a simple liver cyst and a kidney cyst (clear fluid, black on T1 and white on T2), and a mass in the left lung (solid grey where there should be only black air). Pick one under Finding and the slice moves through it; switch between T1 and T2 to see why radiologists take both. Each finding is a small ball placed in the measured organ, so it shows on every plane and grows and shrinks as you scroll through it. These are teaching drawings, not real cases.
- **A mystery case.** Practice now has Mystery case: the scanner draws one finding without its name and moves to it, and you press the Finding you think it is. It says whether you were right and what it was.

## 0.43.0

- **A scout on every picture.** Each MRI picture now carries its scout in the top right corner, as a scanner prints it: a small picture down the middle of the body on another plane (from the front for slices across or from the side, from the side for slices from the front), with a yellow line where this slice lies. Drag through the slices and the line walks up the body or across it, so you always know where you are.
- **The whole body, upright.** Turned to a slice from the front or from the side, the body now stands a little smaller and lower, clear of the plate's title, with its head and feet inside the frame.

## 0.42.0

- **The heart beats on the scanner.** A third weighting, Cine, shows the MRI that cardiologists use to watch a heart work: a fast bright-blood scan timed from the ECG and played as a film. Blood shines white and the heart wall is dark, so on the heart's slice you watch the chambers empty as the wall thickens and squeezes, then fill again, at a resting 64 beats a minute. An ECG runs across the top of the picture with a cursor at this moment of the beat, and says whether the heart is squeezing or filling. The small vessels in the lungs light up too, as they do on a real cine. With reduced motion the film holds still on the relaxed, full heart.

## 0.41.0

- **Find it: read a scan like a radiologist.** The MRI scanner has a practice round. Press Find it and the scanner moves to a slice, hides the names and letters three or four structures on the picture, then asks for one: find the liver. Tap it on the light box, or press its letter under Answer. Right or wrong, the answer is outlined in green and every letter says what it was, then the next slice comes up. Six questions make a round, scored at the end; turning the plane or moving the slice mid-question asks about the new slice instead.
- **Names sit inside what they name.** On every slice a structure's name now sits well inside its outline, where before a curved organ's name could land just outside it.

## 0.40.0

- **An MRI scanner.** A new module, MRI scan, slices the measured body the way a scanner does. Drag through 200 slices and the body opens at that slice, the cut picture lying in its place, while a light box beside it shows the slice as a scanner prints it: the plane and the sequence with its TR and TE, the slice number and height, the side letters and a 10 cm bar.
- **T1 and T2, as radiologists read them.** Every tissue shows the grey it does on a real scan. On T1 fat shines and water is dark; on T2 water shines too, so the fluid round the brain and the urine in the bladder light up. The lungs and the airway stay black, flowing blood leaves a dark flow void in the heart and the aorta, each bone is white marrow in a black shell, and the brain is grey folds over white matter in a rim of fluid. The picture has a scanner's softness, grain and brighter edges near the coils.
- **Three planes.** Axial cuts across the body, closing in on whatever it crosses, from the head to the knees; coronal cuts from the front and sagittal from the side, with the body turning to show the cut. Presets jump to the brain, heart, liver, kidneys, pelvis and knees in each plane, and the names can be switched off to read the slice yourself.

## 0.39.0

- **A win you can see.** Reach a mission's goal and the cell answers: a burst of gold and teal flakes breaks out from it and drifts away, and its membrane glows gold at the rim before settling. With reduced motion the rim glows softly and nothing flies.
- **Racking into focus.** Opening the Living cell lab, the camera swings in from afar and settles on the cell, as a microscope racks into focus. Touch the view or scroll and the camera is yours at once; with reduced motion it starts in place.

## 0.38.0

- **Closer to the real cell.** Each mitochondrion now has a see-through outer membrane with its folded inner membrane (the cristae) inside, shelves reaching in from alternate sides as in a cutaway drawing, and it is the folds that glow as the mitochondrion works. Chromatin winds through the nucleus as beaded fibres, DNA wrapped round histones, instead of loose beads, and the nuclear pores sit flush in the envelope as small rings.
- **Energy you can see.** Sparks of fresh ATP stream out of the mitochondria into the cytosol, faster and brighter the harder they work; cut the oxygen and they stop. With reduced motion there are no sparks.
- **The slide keeps its edges.** Zoomed in on the cell, everything stays inside the dark microscope field instead of spilling onto the paper around it. On the welcome panel the scale bar no longer pokes into the corner of the card.

## 0.37.0

- **A living cell you can play.** A new module, the Living cell lab, puts a whole human cell on the plate and runs it. Underneath is a small simulation of how a cell keeps itself alive: it takes glucose in through its transporters, burns it in glycolysis and, with oxygen, in its mitochondria (2 ATP from glycolysis, about 28 more from the mitochondria); it spends ATP on its sodium-potassium pump, on making proteins, on copying DNA and on repair; water follows salt across its membrane; calcium floods in when it is pressed; lactic acid builds up without oxygen. It can grow and divide, and it can die three ways, each as it happens in the body: it bursts, it dies of energy failure (necrosis), or it takes itself apart (apoptosis). Everything you see follows the numbers: the membrane swells and shrinks, mitochondria glow as hard as they work, vesicles stream from the ER through the Golgi to the surface as fast as the cell can afford, lysosomes light up when a starving cell eats its own parts, and in mitosis the chromatin condenses into chromosomes that line up, are pulled apart along the spindle and pinch off into two cells. Human cells have no wall, and the cards say so.
- **Six missions, prediction first.** Each mission gives a brief, then asks you to predict what the cell will do before you touch it: switch its power on, feel a touch, survive a blocked artery, save it from too much water, make two cells, repair sunburned DNA. Then you run the experiment with the lab's controls toward a goal, with a progress bar and a clock. A mission is worth three stars: one for the goal, one for predicting right, one for doing it cleanly, and stars are kept in this browser. Free play leaves the cell to you.
- **See the future before you act.** The lab's chart draws the cell's ATP and volume over the past minute and runs on past now as a dashed forecast of the next 40 seconds, with a cross where the cell would die, and says it in words ("ATP falls from 91% to 0%, the cell swells by 19%, it bursts in about 9 s"). Point at any control first and the forecast redraws for the setting you are about to choose.
- **Lab controls and hands.** Sliders for the glucose, oxygen and salt of the bath (each marked at the body's own value), switches for insulin, a growth signal and cyanide, a UV flash, a fresh cell, and the clock (pause, 1×, 3×, 8×). Three hands work on the cell itself: Look turns it and opens cards, Poke presses the membrane and sends a green calcium wave across it, and Grab drags a mitochondrion, which motor proteins then walk back along the microtubules. Along the bottom of the plate the cell's vital signs read live: ATP, volume, membrane voltage, calcium, pH, DNA damage and the cycle phase, turning amber and red when they are in trouble.
- **A microscope's dark field and a lens glow.** The cell is seen as through a fluorescence microscope: the plate goes dark behind it, the chart's labels turn to slate, and a bloom pass lets what shines (working mitochondria, a calcium flash, stained chromosomes) spill light around itself. The glow runs on capable devices and the high quality setting, and stays off on the low setting.
- **Easier to find and to drive.** The welcome panel has a new game tile, and the menu marks the lab as a game. Press ? anywhere for a card of every keyboard shortcut; in the lab, 1, 2 and 3 pick a hand and P pokes.

## 0.36.0

- **A heart scan trainer.** The Heart scan step now teaches what trainee doctors learn to spot on an echo. Under Finding, choose Fluid, Thick wall or Large, weak and the scanner screen draws it onto the slice of the real heart: fluid in the sac round the heart (pericardial effusion) as a black, echo-free band with the bright sac pushed away and the chest grey beyond it; a thick wall (left ventricular hypertrophy) growing into a small, hard-squeezing left ventricle; and a large, weak heart (dilated cardiomyopathy) ballooned, thin-walled and barely moving. Calipers measure the left ventricle across its middle as it beats, with its width and wall thickness and the ejection fraction on screen, and the text says what to look for and why. The 3D heart beside the screen stays healthy, for comparison.
- **Practice.** Names off hides the chamber labels so you name them yourself. Mystery scan draws a finding without saying which: turn the probe through the views, then press the finding you think it is, and the trainer says whether you were right and shows what it was.
- **The body as an X-ray.** A new X-ray button (or press X) on the whole body shows it as the shadow it casts on a film: each bone white and brightest along its hard outer shell, overlapping bones adding up as on a real film, the soft tissue a grey outline, the lungs dark with air and the heart's shadow between them, on a dark film with its R side marker. Vessels, nerves and muscle leave no shadow of their own, as without contrast dye. The new X-ray card explains how a film is read. Taking the body apart leaves the X-ray.

## 0.35.0

- **It looks at you.** The eyes now turn to meet the camera. Orbit round the figure and its gaze follows you, up to about 30 degrees to either side and 20 up or down, as far as eyes turn before the head would have to; go round behind it and they settle straight ahead. Each eye aims on its own, so close up they converge on you. They move the way real eyes do, in quick jumps (saccades) rather than a smooth slide, and a fixed gaze is never quite still: every second or two it shifts by about a degree. The glint of the light stays where the light is as the eye turns under it. With reduced motion the eyes still meet you but make no small shifts.
- **A lit case in a dark gallery.** On the dark slate the figure now stands in a warm, upright oval of spotlight glow, brightest at the chest and fading out round it, as a lit exhibit reads in a darkened room. It fades in and out as you switch themes, and goes with the stage when the body is taken apart. The light sheet is unchanged.

## 0.34.0

- **Eyes that look back.** Each eye used to end in a flat blue button. It now has a painted iris: slate-blue fibres running out from a ragged hazel collarette round the pupil, small dark crypts in between, and the dark limbal ring at the rim where the iris meets the white. A black pupil sits in the middle, and over both lies the clear dome of the cornea, which catches the studio light as a small glint up and to the right of the pupil, where the key light sits. Clicking the iris opens the iris and pupil card; clicking the cornea opens its own.
- **Pupils that answer the light.** The page is the room the figure stands in. On the pale sheet the pupils narrow to about 3 mm; switch to the dark slate and they widen to about 6 mm, as yours do walking into a dim room. They narrow in well under a second and widen over a few, as real pupils do (the full range is roughly 2 to 8 mm). The iris card says how to try it. With reduced motion they change at once.

## 0.33.0

- **A cast shadow.** The figure used to stand on a soft round smudge. It now casts its own shadow across the plinth from the light above and in front, darkest and sharpest at the heels and paler as it reaches back toward the rim, the way a figure on its stand in a lit museum case does. The studio light rides with your view, so seen from behind the shadow falls toward you, crossing over as you come round the side. The silhouette is worked out once when the plate opens and painted on the plinth, so it costs nothing to draw however detailed the body is. Taking the body apart takes the shadow away with the stage.
- **It stands like a person.** No one stands quite still: the body sways over its ankles in slow, irregular drifts, mostly forward and back. The figure now does too, under half a degree, so the top of the head wanders less than a centimeter. With reduced motion it stands still, and taken apart into a row each system stands still.
- **The label from behind.** The museum label now has a wooden back, the same wood as the measuring rod, so from behind it reads as a label stand rather than a black slab.

## 0.32.0

- **A glass figure.** The see-through skin used to be an even film, so on the pale page the body's outline all but vanished. It now thickens toward the outline, the way a glass anatomical figure in a museum looks denser at its edges because you see through more of it there, and deepens there toward a warm flesh tone. The front of the body stays clear, so the skeleton, heart and lungs still show through, while the shoulders, arms and legs read as one figure, in the light theme and the dark. Taken apart, the skin still fills in to an even, solid figure.
- **A museum label.** A cream specimen card in a dark frame leans on the front of the plinth, as in a museum case, naming what stands there: *Homo sapiens*, adult, with the height the measuring rod reads and the 206 bones of the adult skeleton. It fades away with the rest of the stage when the body is taken apart.

## 0.31.0

- **A stage for the body.** The whole body used to float on a soft shadow. It now stands on a low turntable plinth, like an anatomical model on its stand in a museum case, with a dial engraved round the rim (a tick every 5 degrees, a long one every 30) that shows the turn when you see the back. Beside it stands a stadiometer, the measuring rod a clinic stands you against: a centimeter scale numbered every 10 cm, with its headboard resting on the crown at 1.64 m. Taking the body apart fades the stage away, so the row has the floor to itself, and the skeleton dive's own plate keeps its bare floor.
- **It breathes.** The lungs fill and empty about 14 times a minute, in for two parts and out for three, swelling most at the base as the diaphragm pulls them down. With reduced motion they stay still.
- **A clearer outline.** The see-through skin catches a soft sheen at its edges, so the body's outline reads like a glass figure while what is inside still shows through.

## 0.30.0

- **Sound you can turn on.** A new Sound button in the top bar (or the S key) turns on quiet sound cues; it is off until you ask for it, and remembers your choice in this browser. A toggle ticks, a card opens with a soft pop, the body coming apart or turning round moves a breath of air (rising as it opens, falling as it closes), and lifting a figure out of the row clicks. Each new plate rings a chime whose pitch falls as you go down the scale, from a high A for the whole body to an F♯ an octave and more below for the molecule, so you can hear how deep you are. Every sound is synthesized in the browser with the Web Audio API: the app ships no sound files and still makes no network requests.

## 0.29.0

- **The nerves you learn by name.** The whole body had a spinal cord, one sciatic nerve and a single arm nerve per side. It now draws the nerves an anatomy course names first, each with its own card from OpenStax's chapter on the peripheral nervous system: the **sciatic nerve** behind the thigh, splitting above the knee into the **tibial** nerve (on behind the calf to the sole) and the **common fibular** nerve (round the neck of the fibula to the front of the leg: foot drop); the **femoral nerve** under the groin crease just outside the femoral artery (nerve, artery, vein: NAVeL) into the front of the thigh, with its saphenous branch down the inside of the leg; the **brachial plexus** from the neck over the first rib to the armpit (Erb's palsy); the **median** nerve through the crook of the elbow to the carpal tunnel; the **ulnar** nerve behind the elbow's inner knob, the funny bone; the **radial** nerve round the back of the humerus in its spiral groove (wrist drop); and both **vagus** nerves from the brainstem down the neck beside the carotid, behind the heart and through the diaphragm to the stomach. Each card has its headline figures, and the front and back charts label the ones seen from that side.
- **Nerves in atlas yellow.** A living nerve is a creamy cord, almost the color of bone, so on the whole body the nerves disappeared against the skeleton. They now take the yellow anatomy atlases print them in.

## 0.28.0

- **The skin stands as a figure of its own.** Over the body the skin is a see-through film so you can look at what it holds; taken apart, it has nothing inside to show, so it fills in to a solid, sculpted figure, the surface-anatomy plate an atlas opens with. Solid, it drops the mottled tint made for the film (which read as blotches) and keeps its pores and creases on an even skin tone. Put together, it turns see-through again.
- **Two new keys.** A takes the whole body apart or puts it together; B turns it round to see the back or the front. The About page lists them with the others, and the buttons announce them to screen readers.

## 0.27.0

- **Pick a system out of the row.** With the body taken apart, pointing at any part of a system lifts that whole figure a few centimeters off the floor on a quick spring, its shadow spreading and paling under it the way a model lifted off a table casts a softer shadow, and its caption turns red. Pointing at a caption (or tabbing to it) does the same, and clicking it opens that system's card. A part still opens its own card.
- **A figure under every name.** Each caption in the row now carries the system's headline number: skin 2 m², skeleton 206 bones, muscles 600, nerves 86 billion neurons, blood 5 L, lungs 11,000 L of air a day, the immune system's 600 lymph nodes. The plate's own big figure steps aside while the systems are apart so it no longer sits on the skin. On narrow windows the numbers drop and the names stagger.
- **By the numbers for every system.** The muscular, circulatory, nervous, respiratory, immune and endocrine system cards now open on three figures each, like the others (92 cards).

## 0.26.0

- **Take the body apart.** A new "Take apart" button under the whole body lifts each system out and stands them side by side, outside in: skin, muscles, skeleton, nerves, heart and vessels, lungs, gut, kidneys and bladder, glands and the immune system, only those switched on. Each figure steps out on a damped spring, a beat after its neighbor, and settles on its own soft floor shadow with its name in capitals underneath, like the exploded plates of an anatomy atlas or an engineer's exploded view. The camera turns square-on and steps back just far enough to fit the row inside the plate; "Put together" brings them back in reverse order, and with reduced motion they move at once. The plate's heading reads "systems apart", the row turns round with "See the back" (captions stay on your side), and switching a system on or off while apart closes up the gap. Chart lines are left off while apart so they do not cross the row; pointing at a part still names it.
- **Captions that fit.** On a narrow window the system names stagger onto two rows, and on a phone they give way to the colored system buttons, which act as the legend.

## 0.25.0

- **See the back.** A wall chart of the body comes as a front plate and a back plate; the whole body now has both. "See the back", beside the system buttons, swings the camera half a turn round the body (instantly with reduced motion), and the plate's heading reads "seen from behind". Dragging the body round past side-on does the same. Each side labels what you can see from it: cards seen from one side only (`seen: 'front'` or `'back'`) are labeled on that side's chart and kept in the key on the other, so the back plate names the trapezius, latissimus dorsi, deep back muscles, rotator cuff, triceps, gluteus maximus, deep hip muscles and hamstrings, and the front plate the face, pectoralis major, biceps, rectus abdominis, quadriceps and shin. Muscles buried under others (psoas, the intercostals, the deep calf) stay in the key but no longer pin labels through the skin.
- **Dots on the surface you see.** A part's dot used to sit on whichever of its points was nearest the middle of its bounds, sometimes on its far side. It now sits on the near surface, on the line of sight through the middle, and is worked out for each side.
- **The quadriceps and hamstrings belong to the muscular system**, so the muscular dive's charts rank them with the other muscles.

## 0.24.0

- **Every muscle opens a card.** 178 of the body's measured muscles still opened only the general "Muscular system" card. They are now filed in 20 groups, the way an atlas's regional plates name them, each with a card on what the group does, its size and the clinical facts students meet first, from OpenStax's chapter on the muscular system: the muscles of facial expression (Bell's palsy), of chewing (bite force, which one opens the jaw), of the hyoid, the deep neck (the scalene gap and thoracic outlet), the deep back (erector spinae, multifidus), the intercostals (why a chest drain goes above a rib), the deep belly wall, the rotator cuff, the shoulder blade (a winged scapula), brachialis, the forearm flexors (the carpal tunnel, a missing palmaris longus) and extensors (tennis elbow, the snuffbox), the hand, the deep hip (Trendelenburg's sign, piriformis), the thigh adductors (groin strain), psoas, the deep calf (adult flat foot), the long toe extensors (foot drop), the fibularis muscles (rolled ankles) and the foot. "Muscular system" keeps only the tendons and sheets: the linea alba, the iliotibial tract, the retinacula. `tools/build_body_meshes.py` files the groups by rule and `--from-bundle` refiles an older bundle; 18 of the cards have headline figures (86 cards now).
- **Labels on the part, not between a pair.** A pair drawn as one mesh (both hands' muscles, both forearms) used to get its label at the vertex nearest the middle between the two, often somewhere on the hip. Its label now sits on one of the pair, and which one alternates from card to card, so a chart's lines fall on both sides of the body.
- **Fewer lines across the body.** A part beside the plate's headline figure used to be labeled on the right whatever it was; now an arm part stays on the left, with a short slanting line, while the right column is the longer, and only parts near the middle cross over. Muscles that lie under others are listed after the ones you can see, so the muscle chart names what is in view first.

## 0.23.0

- **Every vessel named.** Nineteen of the body's measured vessels sat under one "Circulatory system" card, so the circulatory chart had a single label pointing at the groin. They now have cards by region, with their sizes, what they feed and the clinical facts students meet first: **Subclavian and brachiocephalic vessels** (why only the right side has a brachiocephalic artery, how the two brachiocephalic veins make the superior vena cava), **Iliac arteries and veins** (the aorta's fork at the navel, where the femoral artery begins), **Celiac and mesenteric vessels** (the gut's three arteries, and how the portal vein sends what you swallow through the liver first) and **Arteries and veins of the limbs** (pulse points, where blood pressure is taken). The internal jugular vein joins the carotid's card. `tools/build_body_meshes.py` files them by the rules, `--from-bundle` refiles an older bundle the same way, and the liver, pancreas and urinary tract close-ups take their hepatic, splenic, mesenteric and iliac vessels from the new cards.
- **Charts that keep to the subject.** A dive's whole-body plate now labels that dive's own parts and only enough neighbors to reach twelve labels, instead of filling every free row with bones: the digestive chart names its eight organs and four landmarks, the circulatory chart its vessels and the heart. The skeleton and the whole body still fill the chart.
- **No label on a catch-all.** "Muscular system" covers every muscle without a card of its own, so it has no one place to point; it stays in the card's key but no longer pins a label to the groin (`chart: false` on a card).
- **By the numbers for the new cards.** 68 cards have headline figures now.

## 0.22.0

- **A skeleton labeled like a lecture-hall chart.** The humerus, radius, ulna, tibia, fibula, kneecap, breastbone and lower jaw each have their own card now (they used to open the whole skeletal system's, or the skull's and rib cage's), so the skeleton plate names every major bone at its edge, each with a line to the bone: what it does, its size, the joints and nerves around it and the clinical facts students meet first (the funny bone, a Colles fracture, why the fibula can be borrowed for a graft, where CPR pushes). `tools/build_body_meshes.py` files them by the rules, and `--from-bundle` refiles an older bundle the same way.
- **A muscle chart.** Twelve big superficial muscles have their own cards and labels on the real body: sternocleidomastoid, deltoid, trapezius, pectoralis major, triceps, latissimus dorsi, external oblique, rectus abdominis, gluteus maximus, sartorius, tibialis anterior and the calf muscles. On a dive's whole-body plate, that dive's own parts are named first, so the muscular dive opens on a muscle chart.
- **More labels, better set.** A chart now names as many parts as fit down its two edges a row apart, up to 24 (it was 12), and the card's key lists up to 24. A column that would overflow hands the parts nearest the middle to the other side, and parts beside the heading (the skull, the jaw) are labeled on the right, whose column starts higher, instead of being left out.
- **By the numbers for the new cards.** The new bones and muscles get their headline figures: 64 cards have them now.

## 0.21.0

- **By the numbers.** Every card for a whole-body, system or organ plate, and many below them, now opens on three headline figures set large like a product page's specs: the heart's 100,000 beats a day, 5 L a minute and 300 g; the brain's 86 billion neurons, 2 percent of body weight and 20 percent of its energy; the lungs' 480 million alveoli and 70 m² of surface. 53 cards have them (`src/data/stats.js`), typical adult values from each card's sources and standard physiology texts, with the study named where a count comes from one. With full motion each figure counts up from zero as the card opens (once per card, not on every redraw); the final number is in the page from the start for screen readers and reduced motion. All three figures on a card share one size, as large as the longest allows.
- **The plate's key figure.** Under each plate's heading the chart now prints that plate's first figure in big condensed type with its unit in red, rising into place after the heading. The left column of labels starts below it so nothing overlaps; phones and short windows leave it on the card.
- **The welcome card no longer hides the system buttons.** On wide screens the row of body-system buttons sat behind the welcome card; it now sits beside it, and on phones it waits until the card is closed.

## 0.20.1

- **Eyes the right size, in their sockets.** BodyParts3D's eyeballs are 31 mm across, a third bigger than a real adult eye (about 24 mm), so they bulged out of the skull and read as googly. `tools/build_body_meshes.py` now shrinks each one about its own center to 24 mm: the corneas sit about 14 mm in front of the outer rim of the orbit (a normal Hertel reading is 12 to 20 mm), about 2.6 mm clear of the orbit's bones and just behind the eyelids. The iris used to be drawn inside the oversized ball and a few millimetres off its axis, showing as a crescent; it now sits domed on the front of each eye on that eye's own axis (`eyes.front` in the landmarks), so both eyes look straight ahead.
- **The nose on the skull.** The nose's cartilages were filed as muscle, so the skeleton showed only the bony hole of the nose. They are now filed with the skull as cartilage, so the skeleton has its nose and it shows on every skeletal view.
- **The smell patch under the cribriform plate.** The olfactory epithelium and the olfactory bulbs were placed from the eyes by rule and sat a few millimetres forward of the ethmoid; they are now measured onto it: the patch lines the roof of the nose just under the cribriform plate, and the bulbs rest on top of the plate either side of the crista galli.

## 0.20.0

- **A realistic skeleton.** The bones and teeth are now Z-Anatomy's (Lluís Vinent and Gauthier Kervyn, CC BY-SA 4.0), a cleaned-up, detailed rebuild of the same BodyParts3D body: 258 bones with their sutures, foramina, ridges and joint faces (the femur alone went from 662 points to about 1,900). `tools/zanatomy_skeleton.py` reads Z-Anatomy's Blender file, decimates each bone to a budget, fits the whole skeleton onto the BodyParts3D one (a similarity fit on matched bone centers, mean error about 1 mm, so every organ still sits where it did) and bakes ambient occlusion into each vertex, so eye sockets, the gaps between vertebrae and the inside of the pelvis darken like real bone. `tools/build_body_meshes.py --skeleton … --from-bundle` swaps them into the bundle (now 15.3 MB), and the app shades bone, teeth and cartilage with it. The intervertebral discs and the muscles of the hyoid, which the old rules filed as bone, are filed correctly.
- **Read a heart scan.** A new step before the heart in the circulatory dive, modeled on how trainee doctors learn echocardiography with tools such as the University of Toronto's Virtual TEE: an ultrasound probe sends a fan of sound through the real heart, the half in front of the fan is cut away, and the heart turns to show you the slice. A scanner screen beside it draws that slice the way an echo machine shows it: grainy, bright muscle and black blood, the chambers named where the beam crosses them, a depth scale and a scrolling ECG, beating at 72 a minute. A control turns the probe through the four standard views (four-chamber, two-chamber, long axis, short axis), each built from the measured heart's own landmarks (`src/science/scanSlice.js`), with the probe pulled back on the chest until its fan takes in the slice. New card: Heart scan (echocardiogram).
- **A bolder README.** A poster at the top in the style of a product page (big condensed type, the scale range, and tiles of the skeleton, the heart scan, the heart and the brain) in a light and a dark version that follow the reader's GitHub theme (`tools/shoot-readme-hero.py`), and new animations of the heart scan and the skeleton turning (`tools/record-motion.py scan`, `skeleton`). About and the credits name Z-Anatomy. The guide's body picture and its falling plates are re-rendered with the new skeleton, and the accessibility audit covers the heart scan on desktop, phone and slate (55 states, no violations).
- **A body measured from a real one.** The blocky whole body and skeleton are replaced by 411 meshes built from BodyParts3D (the Database Center for Life Science's model of a real adult male, CC BY-SA 2.1 Japan): every bone, muscle and organ in its measured shape, smoothed and reduced by `tools/build_body_meshes.py` into one 10.9 MB bundle that is checked against the asset manifest before it is used. The simplified figure stays as the fallback while it loads or if it cannot.
- **The heart beats and the blood flows.** The heart beats 72 times a minute on the whole body, and red cells stream through 33 measured vessels and the vessels of the arms and legs: out through the arteries in a surge with each beat (drawn red), back through the veins at a steadier pace (drawn blue). The vessels are see-through so the blood shows. Each vessel's center line is traced from its mesh by `tools/build_body_meshes.py`.
- **The body fights an infection.** The immune dive now opens on the left arm with a cut on the forearm and a stage control: bacteria get in, the skin around the cut turns red and swollen as neutrophils leave the blood, dendritic cells carry pieces of the germ up a lymph vessel to the armpit, the armpit nodes swell, antibodies stream back in the blood and coat the bacteria, and the cut heals with memory cells left in the node. Every cell and antibody is drawn hugely enlarged and opens its card.
- **Measured brain and lungs up close.** The brain and lungs steps now show the real organs from the same measured body instead of drawn stand-ins. The brain shows every fold, the cerebellum and the brainstem; point at a fold to see what it does, and a control colors the lobes or makes the outer cortex see-through to show the corpus callosum, cingulate gyrus and insula. The lungs show five see-through lobes around the real bronchial tree, the pulmonary arteries and veins, the heart and the diaphragm, with drawn bronchioles and alveolar sacs, and they still breathe.
- **Measured pancreas and liver up close.** The pancreas step shows the real gland, see-through, in the curve of the measured duodenum with the spleen at its tail and the splenic vessels behind it; the main duct follows the gland's own center line from tail to head and empties at the ampulla beside the common bile duct, and the islets are scattered inside the real gland. The liver step shows the real liver, see-through over its hepatic veins, portal vein and bile ducts, with the gallbladder, inferior vena cava and hepatic artery, and a magnifier on the right lobe that shows its lobules. The ducts and veins are routed through points measured from the meshes by `tools/build_body_meshes.py`.
- **The real heart, opened.** The heart step now shows the measured heart, cut along the plane through its tip and its tricuspid and mitral valves (the four-chamber view of a heart scan), so its four real chambers, the septum between them, the valves with their cords, the coronary vessels and the great vessels show. The chambers were found as the hollows inside the measured wall by `tools/build_body_meshes.py` (about 70 to 95 mL each in this heart). Blood fills them, blue on the right and red on the left; it beats, the chambers squeeze in turn, and blood streams in from the veins and out through the pulmonary valve and the aorta. A heart rate control (asleep, resting, walking, running) shows how much blood it pumps a minute.
- **The real kidney, cut in half.** The kidney step now shows the measured left kidney with its adrenal gland and renal vessels, cut along its own broad plane (found from the mesh) so the cut face has the real outline. The atlas has only the kidney's outside, so the cortex, pyramids, calyces, pelvis and arteries on the cut face are the drawn ones, stretched to fit that outline.
- **The real thigh bone, cut open.** The femur step now shows the measured left femur, cut lengthwise through its shaft and head so the cut face has its real outline: head, neck, trochanter, shaft and condyles, with cartilage over the hip and knee ends. On that face are the compact wall (about 6 mm thick along the shaft, thin over the ends), yellow marrow in the shaft and spongy bone with red marrow in the ends.
- **Follow a meal through the real digestive tract.** The digestive dive has a new step between the whole body and the small intestine: the measured esophagus, stomach, duodenum, small and large intestines, with the liver, gallbladder and pancreas. A stage control follows one mouthful along the route traced through them by `tools/build_body_meshes.py` (the atlas packs the jejunum and ileum as two masses, so the path through their loops is drawn), with how long each part takes; the organ it is in glows while the others fade.
- **Follow urine through the real urinary tract.** The urinary dive has a new step between the whole body and the kidney: both measured kidneys, the ureters with their renal pelves, the bladder, the adrenal glands and the renal arteries and veins, with the aorta, vena cava and pelvis behind. The routes are read from the meshes (the ureters' center lines from 1 cm slices); a stage control follows blood in along the renal arteries, urine gathering in each pelvis, down the ureters, and into the bladder, whose urine rises as it fills and drains as it empties through a drawn urethra (the atlas has none).
- **The README shows the progress.** A new Progress section near the top: animations of the beating heart, zooming into the body, a meal through the digestive tract and urine through the urinary tract, stills of the measured body and every real organ close-up, and a progress tracker: each dive's state (measured, drawn, next) with an overall bar, and the main features. The skeletal, respiratory and nervous dive animations and the organ screenshots are re-recorded from the measured body. `tools/record-hero.py` gains `--step`, `--live` and `--zoom` (records a step animating by itself, stepping the page's clock so software rendering still plays at real speed), `--clean` and `--crop`; it and `tools/screenshots.py` take `--browser` for a Chromium that Playwright did not install, and the screenshot list includes the two new tract steps.
- **A wall chart redesign.** The app is redrawn as a classroom anatomy wall chart: a ruled sheet with the scale column on the left, the plate in the middle, the card as a numbered key on the right and the dive's plates along the bottom. Color follows the anatomical code (artery red, vein blue, nerve yellow, lymph green, bone ivory), and red marks "you are here". Archivo (condensed) sets the titles and Atkinson Hyperlegible Next everything you read; Literata is gone. There is a light sheet and a dark slate, following the device or chosen in About. Nothing is smaller than 12 px, everything sits on a 4 px spacing rhythm, presses answer with a slight scale on one ease-out curve, hover only applies with a real mouse, and reduced motion keeps color and fade feedback. Loading shows a "Drawing the plate" title card, a body that fails to load shows a notice over the simplified figure, and the map places each label on whichever side of its point is clear.
- **The scale slider.** The scale column is now a slider from 10 m to 0.1 nm (drag it, or use the arrow, Page, Home and End keys). Inside a plate the camera zooms on a log-scale spring; when the size asked for is nearer the next plate's, the view flies on and keeps going, so one drag goes from the whole body to DNA. Flights now speed up out of one plate and slow into the next with no pause at the model swap, and flights during a drag are quicker.
- **The living key.** The card lists everything in view as a numbered key, and the same numbers sit on the model (projected from each part every frame, set on the part's surface and kept clear of each other). Point at a number in the key and a red leader line draws to the part and follows it as the model turns; point at a part and its number lights in the key. Parts cut away entirely (the aorta in the opened heart) are left out.
- **A guide website.** `npm run build` also builds a small website into `dist/guide/` (`tools/build-guide.mjs`): a landing page drawn as the same chart (the body with its fifteen dives numbered, a key whose leader lines draw to where each dive starts, and the skeletal dive's plates pinned to a ruler from 10 m to 0.1 nm), and the docs and changelog as booklet pages with a contents column. It uses the app's own color tokens, self-hosted fonts and the same strict Content Security Policy, and its Markdown converter (`tools/markdown.mjs`) escapes everything it reads. About links to it.
- **A new README.** An overview, key features, animations of the scale slider and the living key, stills of the new look, setup and usage with the keyboard keys, the project structure, and a Design section on the wall chart concept and its principles. `tools/record-hero.py` gains `--slide` and `--key`, and the accessibility audit now covers the slider, the key, dark mode and the guide (47 states, no violations).
- **More room for the model on phones and tablets.** Below the wide layout the card is a sheet along the bottom (tablets used to get a column that covered half the model). It opens low, showing the title and first lines, and the handle on top raises it to the whole card or lowers it again (tap, swipe or keyboard; tabbing into the hidden part raises it). The model is framed in the space above the sheet; it used to be lifted out of view when a step with a control box was open.
- **The guide's dive numbers are measured.** `tools/shoot-guide-body.py` renders the guide's body picture and projects each dive's starting point (the same points the zoom guide steers to) through the same camera, replacing positions placed by eye; the skeletal dive's number now sits on the left femur, where the dive goes. Crowded numbers in the head and chest are set clear of each other as in the app's key.
- **Labeled like a printed chart.** On wide screens every part in view is named in a column at the plate's edge, with a hairline from the name to a dot on the part, the way a wall chart is labeled; the numbered marks stay on phones. Labels are stacked a row apart and centered on their parts, point at one to light its part (and its key entry), and click it to open its card.
- **A chart heading and printed paper.** Each plate gets a heading: a red rubric with the plate number and tier, the subject in huge condensed capitals, and the dive, with the scale bar under it. The light sheet is now warm paper with a fine grain, and the plate sits in a double-ruled frame.
- **Fall through the body.** The guide's landing page has a new scroll story: a stage pins to the screen and scrolling drives the skeletal dive, each plate growing past the viewer and fading as the next, smaller one rises out of it, with its title rising into place, the view height counting down on a log scale and a needle falling down a ruler from 10 m to 0.1 nm. The plates are cut-out renders from the app (`tools/shoot-guide-fall.py`); without the script or with reduced motion they are a plain row of specimens.
- **The plate sets itself.** After every flight the heading rises out of its baseline and each callout draws out from its part to its label, one after another, with the label reading in where its line arrives; the neatline rules itself on the first visit and follows the card as it opens. The guide's heading and body settle in the same way. All of it follows the app's reduced-motion setting as well as the device's.
- **Light that follows the pointer.** The key and rim lights now ride with the camera, so a part is lit the same way from every side, and the key light leans toward the mouse pointer, easing after it, so highlights slide across the model (`src/engine/studioLight.js`). The rim light now aims at the subject instead of the scene's origin.
- `tools/record-motion.py` records the README's two new animations (the guide's fall, and a plate setting itself, stepped frame by frame through the page's animations); the accessibility audit covers the fall on desktop and phone (52 states, no violations).
- The dive menu and first-screen colors are set through the style object, since the Content Security Policy was blocking them as style attributes.
- **Zoom in anywhere.** Scroll or pinch zooms toward whatever is under the pointer. Zoom far enough into the whole body and a guide names the nearest part that has a dive ("Keep zooming in to reach: the heart"), draws the view toward it and then carries you in; a "Go" button does it in one tap. Zooming out far enough goes back a step.
- Every dive now starts from the measured position of its organ, and the model's height (1.64 m) is the measured one.
- 1 new reference (Mitsuhashi and others 2009, the BodyParts3D paper).
- 528 tests (from 421).

## 0.19.0

- **Smell dive, from a sniff to vanillin.** A fifteenth dive: the whole body, now with an olfactory patch and olfactory bulbs → the nasal cavity cut down the middle, with the conchae, the olfactory patch in its roof, the cribriform plate and the olfactory bulb under the frontal lobe, and a breath control that compares quiet breathing with a sniff → the olfactory epithelium, its neurons reaching cilia into the mucus, following odor molecules from the air to an action potential headed for the bulb → the knob and cilia of one olfactory neuron, following one odor molecule from its carrier protein to a seven-helix receptor, the G protein relay, open channels and a signal → vanillin.
- **A new shared molecule**, vanillin, generated with RDKit; the molecule view can highlight its aldehyde, methoxy and hydroxyl groups.
- 7 new cards (nasal cavity, olfactory epithelium, cribriform plate, olfactory bulb, olfactory neuron, odor receptor, vanillin), 2 references (OpenStax A&P 14.1 on smell, OpenStax Biology 36.3) and four quiz questions.
- 421 tests (from 409).

## 0.18.0

- **Liver dive, from an old red blood cell to bilirubin.** A fourteenth dive: the liver from the front, its right lobe cut open to show lobules, with the gallbladder, bile ducts and the vessels at its gate, stepping through blood in, blood out and bile out → a hepatic lobule, its plates of liver cells radiating from the central vein, blood flowing in from the portal triads and bile flowing out → two liver cells beside a sinusoid, following bilirubin from a Kupffer cell breaking down a worn-out red cell, on albumin through the blood, into the liver cell and out into bile → bilirubin itself, folded by its own hydrogen bonds.
- **A new shared molecule**, bilirubin IXα, generated with RDKit with both double bonds checked as Z.
- 11 new cards (gallbladder and bile ducts, liver blood supply, lobule, central vein, portal triad, hepatocyte, sinusoid, Kupffer cell, bile canaliculus, glycogen, bilirubin), 1 reference (OpenStax 18.3) and four quiz questions. The liver and gallbladder on the body now open their own cards.
- 409 tests (from 397).

## 0.17.0

- **Pancreas dive, from a meal to the insulin signal.** A thirteenth dive: the whole body with the digestive and endocrine systems → the pancreas, see-through, with its ducts, the duodenum and spleen, and islets drawn larger, and a meal control that sends pancreatic juice to the duodenum → an islet of Langerhans cut in half, its cells in OpenStax's proportions, with a blood glucose control (glucagon from alpha cells when low, insulin from beta cells when high) → a beta cell stepping through glucose-stimulated insulin secretion: GLUT2, ATP, ATP-sensitive potassium channels closing, calcium in, insulin out → ATP, the shared molecule.
- 11 new cards (duodenum, spleen, ducts, acinar, islet, alpha, beta, delta and PP cells, insulin, potassium and calcium channels), 3 references (OpenStax 17.9 and 23.6, Demirbilek and others 2019) and four quiz questions. The pancreas card now opens the new dive.
- 397 tests (from 389).

## 0.16.0

- **Ear dive, from a sound wave to glutamate.** A twelfth dive: the whole body, now with inner ears and their nerves → the ear cut open from the front, with the ossicles, the semicircular canals and a cochlea of two and a half turns, and a pitch control from 20 Hz to 20 kHz that lights where each note is sensed (high at the base, low at the apex) → one turn of the cochlea cut across, its three fluid channels and the organ of Corti with one row of inner and three of outer hair cells, stepping from pressure wave to nerve signal → an inner hair cell, its stereocilia tied by tip links, stepping from a bent bundle to open channels, glutamate release and a nerve impulse → glutamate, the shared molecule the nervous dive also reaches.
- 16 new cards, 3 references (OpenStax A&P 14.1 on hearing, OpenStax Biology 36.4, Britannica on the cochlea) and four quiz questions.
- 389 tests (from 379).

## 0.15.0

- **Eye dive, down to the molecule a photon flips.** An eleventh dive: the whole body, now with eyes and optic nerves → the eye cut in half and seen from above (EyeWiki sizes: 24 mm long, 12 mm cornea, 3 mm front chamber), with light rays focused on the fovea and a light control that opens and closes the pupil → a slice of retina, from the ganglion cells light must pass first to the rods, cones and pigment epithelium at the back, following one signal from a rod to the optic nerve → inside a rod's outer segment, where rhodopsin, transducin and phosphodiesterase turn one photon into closed sodium channels → retinal.
- **Two new shared molecules**, 11-cis and all-trans retinal, generated with RDKit with their double-bond geometry checked; the molecule view switches between them.
- 20 new cards, 3 references (OpenStax A&P 14.1, OpenStax Biology 36.5, EyeWiki "Eye in Numbers") and four quiz questions.
- 379 tests (from 362), including one that keeps every scene's root at the origin.

## 0.14.0

- **Skin dive, down to vitamin D.** A tenth dive: a block of forearm skin cut on two faces, with its epidermis, dermis and fatty hypodermis, hair follicles with sebaceous glands and arrector pili, coiled sweat glands, two networks of blood vessels and touch receptors, and a temperature control (cold: vessels narrow and hairs stand up; hot: vessels widen and sweat beads on the surface) → the epidermis layer by layer, following one keratinocyte from the basal layer to being shed → a basal cell in sunlight, where melanin shields the nucleus and ultraviolet light turns a cholesterol derivative in the membrane into vitamin D3 → vitamin D3 itself.
- **A new shared molecule**, vitamin D3 (cholecalciferol), generated with RDKit with its five stereocentres and 5Z,7E double bonds checked.
- The skin on the whole body now opens its own card.
- 20 new cards, 4 references (OpenStax chapter 5 and sections 5.1 to 5.3) and four quiz questions.
- 362 tests (from 349).

## 0.13.0

- **Endocrine dive, down to the hormone.** A ninth dive: the whole body with a new Endocrine button (pituitary, thyroid, parathyroids, adrenal glands, which moved here from Urinary) → the thyroid gland on the windpipe, its isthmus across tracheal rings 2 and 3, one lobe cut open to show its follicles, with the larynx, parathyroids and the arteries and veins of the neck → thyroid follicles wrapped in capillaries, the front one cut across like a slide, with a TSH control that makes the cells grow tall and take colloid back in → a follicle cell with a five-stage control: iodide pumped in, thyroglobulin made, iodine attached by peroxidase, colloid taken back, and T4 and T3 released into the blood → thyroxine.
- **Two new shared molecules**, T4 (thyroxine) and T3, generated with RDKit and checked for formula, charge and the natural L form. A control switches between them: T3 is T4 with one outer-ring iodine removed. Iodine joins the element table.
- 14 new cards, 4 references (OpenStax 17, 17.4 and 17.5, StatPearls on the thyroid) and four quiz questions.
- The kidney filter's water molecules now open the existing water card, and the duplicate card is gone.
- 349 tests (from 334).

## 0.12.0

- **Urinary dive, down to the molecule.** An eighth dive follows blood through the kidney: the whole body with a new Urinary button (kidneys, the right a little lower, adrenal glands, renal vessels, ureters, bladder and urethra) → a kidney cut in half, 12 × 6 × 4 cm, with its pale cortex, eight striped pyramids, calyces cupping each papilla, the renal pelvis and ureter, and arteries arching along the pyramid bases → one nephron, see-through, from the glomerulus in Bowman's capsule through the proximal tubule, the loop of Henle dipping into the medulla, the distal tubule touching its own corpuscle (the juxtaglomerular apparatus), to a collecting duct shared with other nephrons, wrapped in capillaries and vasa recta → the filtration barrier in section, its pored capillary lining, basement membrane and interlocking podocyte feet with 40 nm slits → urea.
- **Two stage controls.** On the nephron, follow the filtrate: about 180 liters filtered a day, two thirds reclaimed in the proximal tubule, salt pumped out in the loop, hormone fine tuning, and ADH deciding the last of the water, leaving 1 to 2 liters of urine. On the filter, watch water, glucose and urea pass while albumin is held back.
- **A new shared molecule**, urea (CH₄N₂O), generated with RDKit like the others; every other molecule's geometry is unchanged.
- 23 new cards, 5 references (OpenStax chapter 25 and sections 25.3 to 25.6) and four quiz questions.
- 334 tests (from 320).

## 0.11.0

- **Every path now ends at a molecule.** All seven dives and all six modules finish at tier 7, and a test keeps it that way.
- **Inflammatory response, deeper.** After the wound, the module zooms into a mast cell beside a small vein: hundreds of histamine granules, IgE antibodies in its surface, and a four-stage control (resting, triggered by damage or by an allergen linking two IgE, granules released, the vein widening and leaking). Then histamine itself, generated with RDKit as it is at body pH (C₅H₁₀N₃⁺).
- **Immune response and memory** continues from the second infection to the antibody and on to its amino acids.
- **Immune dive and T cells module:** the amino acids, until now a side trip, are the final main step.
- 2 new cards (mast cell granules, IgE); the mast cell and histamine cards move to their new steps and say more.
- 320 tests (from 316).

## 0.10.0

- **Digestive dive, down to the molecule.** A seventh dive follows a meal into you: the whole body with the digestive organs → 7 cm of small intestine cut open (circular folds, a velvet of villi, the four wall layers stepping back at the cut, the mesentery with its arching vessels and fat) → villi on a block of the lining, one cut open to show its lacteal and capillary net, with crypts and goblet cells → five absorbing cells with their brush border, tight junctions, nucleus and mitochondria → glucose. A five-stage control on the absorbing cell follows one glucose molecule: brush border, in with two sodium ions through SGLT1, across the cell, out through GLUT2 to the capillary, and the sodium–potassium pump that keeps it all going. Four quiz questions.
- **The reflex arc reaches the molecule.** After the spinal cord, the module follows the motor command to the quadriceps: the neuromuscular junction (nerve terminal and Schwann cell, vesicles at release sites over the mouths of the junctional folds, receptors on the crests, acetylcholinesterase in a 50 nm gap) with a five-stage release control, then acetylcholine itself, which the enzyme can be shown cutting into acetate and choline. One quiz question now asks about acetylcholine.
- **Two new shared molecules**, generated with RDKit by `tools/gen_molecules.py` with formula, charge and stereocenter checks: β-D-glucose and acetylcholine. Every other molecule's geometry is unchanged.
- 20 new cards and 4 references (OpenStax sections 23.5 and 23.7, StatPearls and Wikipedia on the neuromuscular junction).
- 316 tests (from 298).

## 0.9.4

- **The biceps on a real arm.** The muscular dive's organ step now shows the biceps where it lives: the humerus with its head in the shoulder socket, the coracoid process and the top of the socket where its two heads attach, the long head tendon running up the front of the humerus and over its head, the distal tendon reaching the radius with its flat sheet (bicipital aponeurosis) to the forearm, the brachialis underneath, the triceps behind, and a faint outline of the arm. The arm runs corner to corner so it fills the screen, and the cut face with its fascicles still faces you.
- **A 3D lymph node.** The node is now bean-shaped, dented at the hilum, its back bulging where follicles lie under the capsule, with a solid cut edge, trabeculae between the follicles, high endothelial venules in the T cell zone, lymphocytes speckling the slice, valves along the incoming vessels and fat around the hilum.
- **Lungs close-up.** The lungs flatten where they face the heart, the left one has its cardiac notch, both show the fissures between lobes, and the pulmonary arteries and veins enter at their roots, with the heart drawn faintly between them.
- 298 tests (from 297).

## 0.9.3

- **Digestive system on the body.** A new Digestive button shows the esophagus passing through the diaphragm, the J-shaped stomach, the liver (right and left lobes) with the gallbladder, the pancreas behind the stomach, the duodenum, loops of small intestine, and the large intestine framing them with its pouches (haustra), S-bend, rectum and appendix. Each organ has its own color in life and its own card.
- **A real heart shape.** The heart is a rounded cone pointing down and to the left, with both atria, the coronary arteries in their groove and down the front, and the pulmonary trunk splitting to the lungs.
- **Lungs and diaphragm.** The lungs taper to their tips, flatten where they face the heart, show the fissures between their lobes (three on the right, two on the left) and the left lung's cardiac notch, and sit on a dome-shaped diaphragm. The windpipe has its C-shaped cartilage rings.
- Organs share one generated surface but each gets its own natural color (a new `natural` option for tissue materials).
- 6 new cards (digestive system, stomach, liver and gallbladder, pancreas, small intestine, large intestine), 1 new reference (OpenStax chapter 23); 297 tests (from 296).

## 0.9.2

- **A detailed skeleton.** The spine now has 7 neck, 12 chest and 5 lower-back vertebrae on an adult S-curve, each with its spinous and transverse processes and a disc below it, then the sacrum and tailbone. The 12 rib pairs follow the vertebrae, with costal cartilage: ribs 1–7 run to the breastbone (now manubrium, body and xiphoid), 8–10 join the cartilage above and 11–12 float. The shoulder blades are triangular plates with their spine and acromion, the collarbones S-curved. The pelvis is a bowl of two iliac wings with a crest that rises at the sides, around the hip sockets, pubis and ischium. Every hand has 8 wrist bones, 5 palm bones and 14 finger bones; every foot has 7 ankle bones, 5 metatarsals and 14 toe bones. The skull gains cheekbones, a jaw with rami and 32 teeth.
- **Shaped muscles.** The body's muscles are spindle-shaped bellies tapering to their tendons instead of eggs, and there are more of them: chest, the segmented rectus abdominis, obliques, neck, trapezius, latissimus dorsi, deltoid, biceps and triceps, forearm flexors and extensors, gluteals, quadriceps with vastus medialis, sartorius, adductors, hamstrings, the two heads of the calf with the Achilles tendon, and tibialis anterior.
- **Hover glow.** Pointing at a structure lights it up (parts drawn in several pieces, like the femur, glow together) along with its name.
- 4 new cards (shoulder girdle, hand bones, foot bones, intervertebral discs) and 2 references (OpenStax chapters 7 and 8).
- Small parts that share a name (vertebrae, ribs, hand and foot bones, teeth) are merged into single meshes, so the whole figure is now 228 meshes, down from 245, despite the extra detail.
- 296 tests (from 293).

## 0.9.1

- **Taller views.** Every scene is now framed into the band of screen between the top bar and the step track, so nothing hides behind them. The whole body and the skeleton step show the entire figure, head to feet (the skeleton step used to crop to the hips and knees). On phones, the body-system buttons are one row that scrolls sideways instead of a column over the legs.
- **Web and desktop versions.** The About dialog links to the desktop download from the web version, and names the web address in the desktop app. Version tags now publish the installers as a regular GitHub release (it was a draft), with notes on which file to pick and how to open an unsigned app.
- **GitHub Pages.** The deploy workflow has the read permission it needs, and says how to switch Pages on; `docs/PUBLISHING.md` is rewritten around reviewing a patch, pushing it yourself, turning on the website and publishing the desktop apps.
- README: the contributors section is gone; a short table shows where to get the web and desktop versions.
- 293 tests (from 290).

## 0.9.0

- **Reflex arc module (knee jerk).** Two steps. A seated figure with the spine, spinal cord, thigh muscles and a reflex hammer: the tap stretches the quadriceps, a signal runs up a sensory fiber to the cord, crosses one synapse, runs back down a motor fiber, and the leg kicks, with a clock that adds up to about 18 ms (the measured value) while the hamstrings are told to relax. Then a slice of the cord at L3, about a centimeter wide: the butterfly of gray matter, white matter, roots, the dorsal root ganglion and the three neurons of the reflex, on the same stage control.
- **Tested reflex timing.** Latency = path ÷ speed for each nerve plus the synapse and nerve–muscle delays (equation 29); the drawn nerve paths are checked against the half meter the model assumes.
- **A more lifelike body.** The whole-body figure has a sculpted head with a jaw and eye sockets, a neck, shaped limbs, hands with fingers, feet, and bones that swell at the joints; a soft contact shadow replaces the floor ring.
- **Redesigned dive menu.** Dives and modules in two columns, each with its color, its scale range (for example "2.5 m to 1.9 nm") and dots for the steps you have seen; the current one is marked.
- **Friendlier first screen.** Start any dive straight from the intro, or look around the whole body first.
- 16 new cards, 4 quiz questions and 4 references; 290 tests (from 280).

## 0.8.0

- **Realistic tissue surfaces.** A new surface framework (`src/engine/textures/`) generates tileable color, normal and roughness maps in code for 17 tissues (skin, bone, muscle, heart muscle, organ, artery, vein, lung, gray and white matter, cartilage, red and yellow marrow, tendon, nerve, fascia) and builds physically based materials with a wet clearcoat where tissue is wet. The organ and tissue steps of every dive use them.
- **Studio lighting.** Soft image-based reflections from a studio built in code (no downloads), so wet and glossy surfaces read as real.
- **Natural or stain colors.** About → Look switches organs and tissues between the colors they have in life and the stained-slide palette. Cells and molecules keep stain colors.
- **Scales with the device.** Texture size and reflections follow picture quality and the first-launch device check: none on slow devices, 256 px by default, 512 px on Sharp.
- **New README**: shorter, scannable, with screenshots and details folded away.
- **Contributors**: Aleksander Norman and Claude are both listed (README, `CITATION.cff`, package metadata), and commits carry both names.
- 280 tests (from 265), including tileable-noise, normal-map and material tests.

## 0.7.0

- **Cortex step in the nervous dive.** A new tissue-tier step between the brain and the neuron: a 2.5 mm block of cerebral cortex with its six layers, about 2,500 neurons (cell bodies to scale), apical dendrites reaching layer I, three large layer V pyramidal neurons drawn in full, a 0.5 mm cortical column and the white matter below. A layer control highlights each layer and explains what lives there.
- 9 new cards (one per layer, pyramidal neuron, cortical column) and 3 references.
- Fix: short reference links on cards sat too close together for touch (found by the accessibility audit); they now have WCAG 2.2 target spacing.
- Fix: the old repository mix-up is cleaned up (the stray telescope branch is gone from this repository; the telescope work is in cosmic-library).
- 265 tests (from 263).

## 0.6.0

- **Repository fixed.** The GitHub repository had been filled with a copy of Cosmic Library; it now holds only Anatomy Odyssey. The telescope eyepiece work that was in it moved to cosmic-library (pull request #1 there).
- **T cells module.** Three steps: antigen presentation and clonal expansion (a dendritic cell, passing T cells that do not fit, and a helper T cell that docks and divides to 16); a killer T cell destroying a virus-infected cell (recognize, aim, strike, apoptosis); and a T-cell receptor reading a nine-amino-acid peptide on MHC class I with CD8 and CD3, with a self-versus-viral peptide control and a side trip into the amino acids.
- **New tested science.** Clonal expansion (N = 2ⁿ, t = t_d · log₂ N), the 15 nm receptor gap against the 36–45 nm adhesion ring, and peptide length (equations 26–27).
- A shared stage-by-stage animation control for step-through scenes; the antigen card now covers T cells as well as antibodies.
- 15 new cards, 4 quiz questions and 6 references; 263 tests (from 250).

## 0.5.0

- **Chemistry of life module.** Your body as about 2,300 cubes sorted by element, switchable between mass and number of atoms (hydrogen goes from 9.5% to 61%); carbonic anhydrase as a bead model with its zinc site, histidines and proton shuttle, running its catalytic cycle under a "barrier lowered" control (41.6 kJ/mol gives the real ten-million-fold speed-up); and the bicarbonate buffer with a blood CO₂ control that sets pH through the Henderson–Hasselbalch equation.
- **Immune response and memory module.** Thirteen immune cells and particles at true relative size, from a 0.1 µm virus to a 21 µm macrophage, then a 140-day illustrative model of a first and second infection with a chart and a tissue strip that follow it.
- **New tested science.** Mass-to-atom conversion, atoms in a body, enzyme barrier and speed-up, Henderson–Hasselbalch, hydrogen-ion concentration, and a seven-population immune model solved with fourth-order Runge–Kutta (equations 19–25 in docs/EQUATIONS.md).
- **New generated molecules.** Water, carbonic acid, bicarbonate and hydronium from RDKit, with formula and charge checks.
- **First-launch benchmark.** The app times a few seconds of frames and tunes the "Balanced" picture setting: fewer pixels on slow devices, more on fast high-refresh screens. About shows the result and can measure again.
- **Accessibility audit.** `tools/a11y-audit.py` runs axe-core (WCAG 2.2 A and AA rules) over 18 states. It found one issue, fixed: the search box is now a proper combobox.
- **Publishing guide.** docs/PUBLISHING.md has the terminal commands for the first push and for updates.
- 30 new cards, 8 quiz questions and 9 references; 250 tests (from 208).

## 0.4.0

- **Complete shared library.** New shared scenes for RNA, nucleotides, the nucleosome, the 20 amino acids, ATP (with hydrolysis) and a phospholipid. Every building block is now built.
- **Generated molecule geometry.** Amino acids, nucleotides, ATP, ADP and POPC come from RDKit (ETKDG v3 + MMFF94), with formula, charge and handedness checked by the generator and the tests.
- **From gene to protein module.** The start of the human β-globin gene is transcribed, exported through a nuclear pore, translated codon by codon and folded, then the dive continues into RNA and the amino acids. Includes the genetic code, tested, and the sickle-cell example.
- **Zoom anywhere.** Shared-block cards link up to what they are part of and down to what they are made of; the app routes you there from where you are. Search reaches every shared scene. New side trips into nucleotides, the nucleosome, ATP, amino acids and phospholipids.
- **Map by scale.** A map of every dive, side trip and shared building block on one log scale (press M).
- **Desktop app.** Tauri 2 shell with no system permissions; CI builds Windows, macOS and Linux installers on version tags.
- **Phones.** Two-row top bar; scenes lift above the controls panel; very wide scenes stay in frame.
- 208 tests (from 109).

## 0.3.0

- Nervous and respiratory dives; shared glutamate, lipid bilayer and gas scenes; circulatory, muscular and immune dives; the inflammatory response module; guided tour, quizzes, glossary and settings.

## 0.1.0

- First version: whole-body model with system toggles, click-to-learn cards, the tier-transition engine and the skeletal dive down to DNA.
