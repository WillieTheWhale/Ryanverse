# Sources for the three research figures

The figures explain questions. They do not show results. Every trace and curve in them is
generated in code, and each figure says so in its label. Nothing here comes from any
laboratory's unpublished work, and no figure draws one particular study's finding.

The statements below were checked on 19 December 2026 against the PubMed record of each paper
(abstract) and, where the paper is open, its full text. Each line gives the statement as the
figure makes it, then the papers it rests on. Where a figure simplifies, the simplification is
listed too.

## Fig. 1. A route from a gut bacterium to the brain

Files: `GutBrain.astro` (the drawing), `model/gut.ts` (the words and the route), `gut-brain.ts` (the handle).

| Stop | What the figure says | Rests on |
| --- | --- | --- |
| 1 | *Roseburia intestinalis* lives in the human colon and ferments dietary fibre. | [1] [2] |
| 2 | One product is butyrate, a short-chain fatty acid. | [1] [2] |
| 3 | In cell and animal studies, such fatty acids prompt L cells of the gut lining to release the hormone GLP-1. | [3] [4] [5] |
| 4 | GLP-1 lasts only minutes in blood, so it is thought to act close by, on GLP-1 receptors of vagal nerve endings. | [6] [7] [8] [9] |
| 5 | The vagus nerve carries signals from the gut to the brainstem. | [7] [8] |
| 6 | An open question. GLP-1 receptor drugs have eased pain in animal studies and modestly lowered depression scores in some trials. Whether this bacterium acts by this route in chronic pain with depression is not known. | [10] [11] [12] [13] [14] [15] |

What each paper is used for:

1. Duncan SH, Hold GL, Barcenilla A, Stewart CS, Flint HJ. *Roseburia intestinalis* sp. nov., a novel saccharolytic, butyrate-producing bacterium from human faeces. Int J Syst Evol Microbiol. 2002;52:1615–1620. doi:10.1099/00207713-52-5-1615. PMID 12361264.
   The species: anaerobic, from human faeces, makes butyrate. It also describes the cells as slightly curved rods that move by several flagella set near one end, which is how the figure draws them.
2. Nie K, et al. *Roseburia intestinalis*: a beneficial gut organism from the discoveries in genus and species. Front Cell Infect Microbiol. 2021;11:757718. doi:10.3389/fcimb.2021.757718. PMCID PMC8647967.
   Review: a resident of the colon that ferments dietary fibre and produces butyrate.
3. Tolhurst G, Heffron H, Lam YS, et al. Short-chain fatty acids stimulate glucagon-like peptide-1 secretion via the G-protein-coupled receptor FFAR2. Diabetes. 2012;61(2):364–371. doi:10.2337/db11-1019. PMID 22190648.
   Short-chain fatty acids triggered GLP-1 release from cultures of mouse colon cells; mice lacking the receptor released less.
4. Yadav H, Lee JH, Lloyd J, Walter P, Rane SG. Beneficial metabolic effects of a probiotic via butyrate-induced GLP-1 hormone secretion. J Biol Chem. 2013;288(35):25088–25097. doi:10.1074/jbc.M113.452516. PMID 23836895.
   Butyrate stimulated GLP-1 release from intestinal L cells in culture.
5. Chambers ES, Viardot A, Psichas A, et al. Effects of targeted delivery of propionate to the human colon on appetite regulation, body weight maintenance and adiposity in overweight adults. Gut. 2015;64(11):1744–1754. doi:10.1136/gutjnl-2014-307913. PMID 25500202.
   The nearest evidence in people, and it is for propionate, not butyrate: propionate released GLP-1 from human colon cells and raised GLP-1 in blood. This is why stop 3 says "in cell and animal studies" and "such fatty acids".
6. Holst JJ. The physiology of glucagon-like peptide 1. Physiol Rev. 2007;87(4):1409–1439. doi:10.1152/physrev.00034.2006. PMID 17928588.
   GLP-1 is made by L cells and is broken down within minutes, much of it before it leaves the gut; it may act through nearby sensory nerves that carry its receptor.
7. Katsurada K, Yada T. Neural effects of gut- and brain-derived glucagon-like peptide-1 and its receptor agonist. J Diabetes Investig. 2016;7 Suppl 1:64–69. doi:10.1111/jdi.12464. PMID 27186358.
   Half-life under two minutes; calls it plausible that gut GLP-1 acts mainly through vagal afferent nerves, which run to the brainstem.
8. Krieger JP, Arnold M, Pettersen KG, Lossel P, Langhans W, Lee SJ. Knockdown of GLP-1 receptors in vagal afferents affects normal food intake and glycemia. Diabetes. 2016;65(1):34–43. doi:10.2337/db15-0973. PMID 26470787.
   Vagal afferent nerves carry GLP-1 receptors; with fewer of them, rats ate larger meals and their blood sugar rose more after a meal.
9. Müller TD, Finan B, Bloom SR, et al. Glucagon-like peptide 1 (GLP-1). Mol Metab. 2019;30:72–130. doi:10.1016/j.molmet.2019.09.010. PMID 31767182.
   General review used to check stops 3 to 5.
10. Gong N, Xiao Q, Zhu B, et al. Activation of spinal glucagon-like peptide-1 receptors specifically suppresses pain hypersensitivity. J Neurosci. 2014;34(15):5322–5334. doi:10.1523/JNEUROSCI.4703-13.2014. PMID 24719110.
    GLP-1 receptor drugs eased pain in animal models.
11. Halloum W, Dughem YA, Beier D, Pellesi L. Glucagon-like peptide-1 (GLP-1) receptor agonists for headache and pain disorders: a systematic review. J Headache Pain. 2024;25(1):112. doi:10.1186/s10194-024-01821-3. PMID 38997662.
    Systematic review of animal and human studies: pain relief in animal models of inflammatory and nerve pain; in people, some benefit in one headache disorder and in irritable bowel syndrome.
12. Chen X, Zhao P, Wang W, Guo L, Pan Q. The antidepressant effects of GLP-1 receptor agonists: a systematic review and meta-analysis. Am J Geriatr Psychiatry. 2024;32(1):117–127. doi:10.1016/j.jagp.2023.08.010. PMID 37684186.
    A small fall in depression scores across trials (standardised mean difference about −0.12). Hence "modestly".
13. Pozzi M, Mazhar F, Peeters GGAM, et al. A systematic review of the antidepressant effects of glucagon-like peptide 1 (GLP-1) functional agonists: further link between metabolism and psychopathology. J Affect Disord. 2019;257. doi:10.1016/j.jad.2019.05.044. PMID 31153593.
    Few studies, and their results vary widely. Hence "in some trials".
14. Dalile B, Van Oudenhove L, Vervliet B, Verbeke K. The role of short-chain fatty acids in microbiota–gut–brain communication. Nat Rev Gastroenterol Hepatol. 2019;16(8):461–478. doi:10.1038/s41575-019-0157-3. PMID 31123355.
    Review: how short-chain fatty acids might reach the brain is not settled. Hence "one proposed route" in the caption.
15. Brierley DI, Holt MK, Singh A, et al. Central and peripheral GLP-1 systems independently suppress eating. Nat Metab. 2021;3(2):258–273. doi:10.1038/s42255-021-00344-4. PMID 33589843.
    GLP-1 from the gut and GLP-1 made in the brain work through separate circuits. For this reason the figure does not draw gut GLP-1 switching on GLP-1 cells in the brain; beyond the brainstem it draws only a dashed line and a question mark.

Left out on purpose. One recent paper reports a different route for this same bacterium in mice, in
which butyrate acts on vagal nerve cells directly and nerve pain eases (Jiang Y, Huang Z, Sun W, et al.
*Roseburia intestinalis*-derived butyrate alleviates neuropathic pain. Cell Host Microbe.
2025;33(1):104–118.e7. doi:10.1016/j.chom.2024.11.013. PMID 39706182). The figure does not draw that
paper's route or its result, and stop 6 stays an open question. The paper is listed so that a reader of
this file knows it exists.

Simplifications in the drawing:

- Not to scale, and the nerve is drawn with a break. The brain is an outline; no brain region is marked for pain or mood.
- One L cell is shown among ordinary lining cells. Its granules are drawn on the side away from the gut contents, where the hormone is released.
- The nerve endings lie under the lining. They do not reach the gut contents.
- The vagus nerve serves the upper gut and the first part of the colon; the far end of the colon is served by other nerves. The drawing does not show this. (General anatomy, written from memory; no source was checked for this line.)

## Fig. 2. A brain-wave trace split into frequency bands

Files: `Eeg.astro`, `model/eeg.ts` (makes the signal when the site is built), `eeg.ts` (the divider).

- Band names and limits: Kane N, Acharya J, Benickzy S, et al. A revised glossary of terms most commonly used by clinical electroencephalographers and updated proposal for the report format of the EEG findings. Revision 2017. Clin Neurophysiol Pract. 2017;2:170–185. doi:10.1016/j.cnp.2017.07.002. PMCID PMC6123891.
  The glossary gives delta 0.1 to under 4 Hz (0.5 Hz is the usual lower limit in practice), theta 4 to under 8 Hz, alpha 8 to 13 Hz, beta 14 to 30 Hz and gamma above 30 to 80 Hz. The figure prints 0.5–4, 4–8, 8–13, 14–30 and 30–80 Hz, and its caption says that authors differ slightly.
- The trace is not a recording. Each band is the sum of seven sine waves whose frequencies lie inside that band (delta 0.8–3.4 Hz, theta 4.4–7.6, alpha 8.6–12.4, beta 15–28, gamma 32–58), with random sizes and phases from a fixed seed (20261219), so every build draws the same two seconds. The raw trace is the sum of the five bands plus a little noise.
- The sizes of the bands are chosen so that each can be read; slower bands are drawn larger, as is usual in such pictures, but the ratios are invented. The gamma band is drawn only up to 58 Hz so that its waves stay visible at this width. There is no vertical unit.
- It shows no seizure and no clinical pattern, and it makes no clinical claim.

## Fig. 3. Blocking the sweet-taste receptor with lactisole

Files: `Taste.astro` (the drawing), `model/taste.ts` (the curve), `taste.ts` (the slider).

| What the figure says | Rests on |
| --- | --- |
| The human sweet-taste receptor is a pair of proteins, T1R2 and T1R3 (also written TAS1R2 and TAS1R3). Each has a two-lobed "Venus flytrap" domain outside the cell, a stalk, and seven helices across the membrane. | [16] [17] [18] [19] |
| Many sweet molecules bind between the lobes of T1R2. | [16] [17] [18] [19] |
| Lactisole lodges among the membrane-spanning helices of T1R3 and makes the receptor respond less. | [16] [20] [21] |

16. Xu H, Staszewski L, Tang H, Adler E, Zoller M, Li X. Different functional roles of T1R subunits in the heteromeric taste receptors. Proc Natl Acad Sci U S A. 2004;101(39):14258–14263. doi:10.1073/pnas.0404384101. PMID 15353592.
    The Venus flytrap domain of T1R2 is needed to recognise sweeteners such as aspartame and neotame; the membrane-spanning part of T1R3 is where cyclamate and lactisole act.
17. Nie Y, Vigues S, Hobbs JR, Conn GL, Munger SD. Distinct contributions of T1R2 and T1R3 taste receptor subunits to the detection of sweet stimuli. Curr Biol. 2005;15(21):1948–1952. doi:10.1016/j.cub.2005.09.037. PMID 16271873.
    Both halves can bind sugars. This is why the caption says "many sweet molecules" and not "all".
18. Shi Z, Xu W, Wu L, et al. Structural and functional characterization of human sweet taste receptor. Nature. 2025;645:801–808. doi:10.1038/s41586-025-09302-6. PMID 40555359.
    Structure of the whole human receptor: an uneven pair, with sucralose bound only in the Venus flytrap domain of TAS1R2.
19. Juen Z, Lu Z, Yu R, et al. The structure of human sweetness. Cell. 2025;188(15):4141–4153.e18. doi:10.1016/j.cell.2025.04.021. PMID 40339580.
    Structure of the human receptor with sucralose and with aspartame.
20. Jiang P, Cui M, Zhao B, et al. Lactisole interacts with the transmembrane domains of human T1R3 to inhibit sweet taste. J Biol Chem. 2005;280(15):15238–15246. doi:10.1074/jbc.M414287200. PMID 15668251.
    Lactisole acts on the membrane-spanning part of human T1R3 and reduces the sweetness of sugars, sweet proteins and artificial sweeteners. It works on the human receptor and not on the rodent one, which is why the caption says "human".
21. Nakagita T, Ishida A, Matsuya T, et al. Structural insights into the differences among lactisole derivatives in inhibitory mechanisms against the human sweet taste receptor. PLoS One. 2019;14(3):e0213552. doi:10.1371/journal.pone.0213552. PMID 30883570.
    Modelling and mutation work on where lactisole and its relatives sit among the helices of T1R3.

What is invented in this figure:

- The response curve. Its size is 1 / (1 + amount), where the amount of lactisole is counted in multiples of the amount that halves the response. This is the plain one-site blocking curve of a textbook. It is not fitted to any measurement, and no real concentration is implied.
- The shape of the response over time (a rise, a plateau, a fall) is a generic one.
- The slider runs from none, then on a logarithmic scale from 0.01 to 100 times the halving amount. The axis is drawn with a break after "none" for that reason.
- The number of loose lactisole molecules in the drawing only suggests "more"; it counts nothing.
- The drawing is a diagram. The shapes of the lobes, stalks and helices are not taken from the structures.
