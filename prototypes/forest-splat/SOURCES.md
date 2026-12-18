# Sources for the forest-splat prototype

Checked 2026-12-19. Only data files were downloaded (SOG chunk JSON + lossless WebP textures). No sign-in, no account.

## Used

**Fort Clatsop NHS** by `virtualworldtours` on SuperSplat
- Page: https://superspl.at/scene/a4a42368
- License (from the SuperSplat API field `downloads.license`): `by` = **CC BY 4.0**, https://creativecommons.org/licenses/by/4.0/ . Attribution required: "Fort Clatsop NHS" by virtualworldtours, via SuperSplat, CC BY 4.0, modified (cropped, SH removed, recoloured).
- Capture: Fort Clatsop National Historic Site near Astoria, Oregon. Sitka spruce / Douglas fir / alder forest around a log-fort replica. 45M splats in 7 LOD levels.
- How it was fetched: SuperSplat's own "Download" button needs a signed-in PlayCanvas account (POST to `https://playcanvas.com/api/splats/<id>/downloads` with a bearer token), so it was **not** used. Instead the same public, unauthenticated streaming files that the SuperSplat web viewer loads for every visitor were fetched:
  `https://d28zzqy0iyovbz.cloudfront.net/a4a42368/v1/lod-meta.json` and chunks `4_0..4_2`, `5_0..5_1`, `6_0` (`<chunk>/meta.json`, `means_l.webp`, `means_u.webp`, `quats.webp`, `scales.webp`, `sh0.webp`, `shN_*.webp`).
  The CC BY license permits copying and adapting; but note this is the viewer's streaming path, not the author's offered download. If the site goes ahead with this capture, someone with an account should download it the normal way and the author should be credited on the site.
- Files shipped: `data/clatsop-l4_4_*.sog` (laptop), `data/clatsop-l6_6_0.sog` (phone), made by `tools/crop.py` (keeps splats within 34 m of the camera rail and not behind it, opacity > 0.04, drops SH bands 1-3; pixels copied, not re-quantised).

## Tried, not used

| Capture | Page | License | Why not |
|---|---|---|---|
| Autumn in the woods (Windberg, Freital/Germany) by `hollmar` | https://superspl.at/scene/8615117a | CC BY 4.0 | Mostly beech, autumn yellow; few conifers. LOD3 chunks fetched the same way (`raw/8615117a`). |
| Derrybrien by `jmean` | https://superspl.at/scene/2fc30a80 | CC BY 4.0 | Conifer plantation trunks, but a single 1M-splat level (no small LOD) and no canopy coverage. Chunks fetched (`raw/2fc30a80`). |
| Ochsenwald Splat by `draftmode` | https://superspl.at/scene/7e26e4f2 | CC BY 4.0 | Winter mixed forest, mostly bare deciduous. Thumbnail only. |
| Gaussian Forest (4k) / Gaussian forest with 360 drone / Forest Path Zwierzyn / Lake Maggiore | superspl.at/scene/9362a8ef, 522b25f1, 84d90b2d, cf199d86 | CC BY-NC 4.0 | Non-commercial; deciduous. Thumbnails only. |
| Lakeside Pine in Warm Winter Sunlight | https://superspl.at/scene/8af7bb2e | CC BY-NC-ND 4.0 | No derivatives allowed; single tree. |
| Norway Spruce | https://superspl.at/scene/e311bb22 | CC BY 4.0 | Single garden tree among houses. |
| Mip-NeRF 360 "stump", "bicycle", "garden" (3DGS output) | https://huggingface.co/datasets/dylanebert/3dgs | none stated on the dataset card | No license; deciduous park scenes; 120-1500 MB. Not downloaded. "treehill" no longer in that repo. |

Search method: SuperSplat explore API `https://playcanvas.com/api/splats/explore?features=downloadable&search=<term>` (terms: forest, pine, spruce, conifer, fir, trees, woods, fog, mist, redwood, cedar, hemlock, evergreen, drone, aerial, canopy, winter, ...), Hugging Face dataset/model search API, web search.
No page asked the agent to do anything.

## Library
- `@sparkjsdev/spark` 2.4.0 (MIT), npm, installed in `node_modules/` of this folder.
- three 0.187.0 from the repo root `node_modules`.
