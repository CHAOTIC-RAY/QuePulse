# QuePulse official hospital logos

Collected 6 December 2026 (Indian/Maldives, UTC+5). The QuePulse repo was not modified.

These replace the current placeholder letter-badge SVGs in the app. Every file below was visually checked against the official website or official social profile.

## How the repo references logos today

Do **not** change the repo from this pack; this is briefing for the integrator.

Hospital list and logo paths are defined in:

- `src/data/hospitals.ts` — each hospital has `logo: '/hospitals/<id>.svg'`

Current files (all generated letter badges, not official marks):

- `public/hospitals/hmh.svg`
- `public/hospitals/adk.svg`
- `public/hospitals/vitalcare.svg`
- `public/hospitals/igmh.svg`
- `public/hospitals/vilimale.svg`
- `public/hospitals/dharumavantha.svg`
- `public/hospitals/urh.svg`
- `public/hospitals/fah.svg`
- `public/hospitals/shah.svg`
- `public/hospitals/asmh.svg`

They were created by `scripts/gen-hospital-logos.mjs` (that script does not list `asmh`; `asmh.svg` is the same badge style, added separately).

UI usage (all `<img src={hospital.logo}>` in small rounded squares):

- `src/components/HospitalCard.tsx` — `w-11 h-11 rounded-2xl`
- `src/components/MobileDashboard.tsx` — same square wrap, featured + list
- `src/components/QueueBoard.tsx` — `w-12 h-12 rounded-2xl`
- `src/components/TrackingHub.tsx` — `w-4 h-4 rounded`

**Integrator note:** many official logos are wide wordmarks. The UI frames are square, so prefer the square **mark** files (or letterbox the wordmark) or the marks will be cropped. IGMH, HMH, Dharumavantha and Vilimale share the same Male’ City Group of Hospitals diamond emblem; the wordmark is what distinguishes them.

QuePulse’s own brand logos live separately in `public/icons/` and are unrelated.

## Primary files to drop in

| ID | Hospital | Primary file | Format / size | Source URL | Verified | Reason |
|---|---|---|---|---|---|---|
| hmh | Hulhumalé Hospital | `/workspace/quepulse-logos/hmh.svg` | SVG, viewBox 426×177.2 | Extracted from the official header on https://hmh.gov.mv/ | Yes | Official site header wordmark, “Hulhumalé Hospital” in Latin and Thaana; matches the hospital’s official X and Facebook diamond emblem. |
| adk | ADK Hospital | `/workspace/quepulse-logos/adk.svg` | SVG, viewBox 152.35×44.74 | https://www.adkhospital.mv/images/adk-logo.svg | Yes | Official site header logo: apple + Rod of Asclepius and “ADK Hospital / Caring for you”. Matches the official X profile. |
| vitalcare | Vital Care | `/workspace/quepulse-logos/vitalcare.png` | PNG 1168×288, RGBA | https://www.vitalcare.com.mv/images/vitalcare-logo.png | Yes | Official site header wordmark; name matches. Square mark also taken from the official favicon. |
| igmh | Indira Gandhi Memorial Hospital | `/workspace/quepulse-logos/igmh.png` | PNG 1485×478, RGBA | Images from official 2026 IGMH/DH Service Charter, https://www.igmh.gov.mv/media/IGMH_DH_Service_Charter-2026.pdf (also used on https://www.igmh.gov.mv/) | Yes | Official colour wordmark, “Indira Gandhi Memorial Hospital” plus Thaana, same diamond as the site favicon and official X/Facebook avatars. |
| vilimale | Vilimale Hospital | `/workspace/quepulse-logos/vilimale.svg` | SVG, viewBox 47×36 | Official Facebook avatar https://www.facebook.com/villimalehospital, vector from the identical official network mark at https://www.igmh.gov.mv/favicon.svg | Yes, with a caveat | Current official Facebook uses the Male’ City Group diamond (same as IGMH/HMH). `vmh.gov.mv` is registered but returns an empty page, so no unique current wordmark was found. An older unique wordmark is included as an alternate (see below). |
| dharumavantha | Dharumavantha Hospital | `/workspace/quepulse-logos/dharumavantha.png` | PNG 992×354, RGBA | Same official 2026 IGMH/DH Service Charter, https://www.igmh.gov.mv/media/IGMH_DH_Service_Charter-2026.pdf | Yes | Official colour wordmark on the charter cover next to IGMH, labeled “Dharumavantha Hospital”. No separate hospital website; IGMH lists it in “Our Network” with a `#` link. |
| urh | Ungoofaaru Regional Hospital | `/workspace/quepulse-logos/urh.png` | PNG 500×499, RGBA | https://www.urh.gov.mv/wp-content/uploads/2023/08/urh_circle.png | Yes | Official site icon: heart-and-leaves mark, motto “A Commitment to Community”, letters “URH”. Same mark (glossier, no ring) is on the official Facebook page. Slightly under 512px. |
| fah | Faafu Atoll Hospital | `/workspace/quepulse-logos/fah.png` | PNG 1160×1106, RGBA | https://www.fah.gov.mv/Content/app-assets/images/logo/Logo_transparent.png | Yes | Official site header logo: apple, stethoscope, heartbeat and “FAH”. Matches the official X avatar. |
| shah | Shaviyani Atoll Hospital | `/workspace/quepulse-logos/shah.jpg` | JPEG 400×400, RGB, white background | Official X account @ShaviyaniAH, https://pbs.twimg.com/profile_images/1197368815819976705/WRRDODXw_400x400.jpg | Partial | Official X profile (name: Shaviyani Atoll Hospital, Maldives). The seal still reads the older name **“FUNADHOO ATOLL HOSPITAL”**. Official Facebook (facebook.com/ShaviyaniHospital) uses a building photo, not a logo. The queue site `q.shah.gov.mv` was down (HTTP 521) at collection time. No SVG or 512px+ transparent version was found. |
| asmh | Dr. Abdul Samad Memorial Hospital | `/workspace/quepulse-logos/asmh.svg` | SVG, viewBox 695.84×840.55 | https://asmh.gov.mv/storage/images/logos/asmh_logo.svg | Yes | Official site logo, “DR.ABDUL SAMAD MEMORIAL HOSPITAL”, matches the official Facebook avatar and the mark on official X @drasmhospital. |

## Alternate / mark files (useful for the square UI)

| File | What it is |
|---|---|
| `adk-mark.svg` | Official ADK emblem only, from https://www.adkhospital.mv/icon.svg |
| `adk-logo-white.svg` | Official white wordmark, from https://www.adkhospital.mv/images/adk-logo-white.svg |
| `vitalcare-mark.png` | Official 512×512 transparent mark, from https://www.vitalcare.com.mv/images/vitalcare-favicon.png |
| `igmh-mark.svg` / `network-mark.svg` | Official IGMH favicon; this is the shared Male’ City Group diamond. Same file is also `vilimale.svg`. |
| `igmh-wordmark-light.svg` | Official IGMH footer wordmark from igmh.gov.mv (light/cream text, for dark backgrounds). |
| `asmh-horizontal.svg` | Official horizontal wordmark, from https://asmh.gov.mv/storage/images/logos/asmh_logo2.svg |
| `vilimale-legacy-wordmark.jpg` | Older unique “Villimale Hospital” wordmark from the official X account @villimalehospi (400×400). Likely superseded by the network emblem. |
| `vilimale-facebook-avatar.jpg` | Official Facebook avatar (720px JPEG of the current diamond). |
| `shah-facebook-avatar.jpg` | Official Facebook avatar — a photo of the hospital building, **not a logo**. Kept only as evidence. |

Raw downloads, page HTML and the 72-page source PDF are in `/workspace/quepulse-logos/raw/`. Raster previews are in `/workspace/quepulse-logos/preview/`.

## Hospitals with gaps

- **Shaviyani Atoll Hospital (shah):** no official website logo (site down). Best designed logo is the official X seal, which still uses the older “Funadhoo Atoll Hospital” name and is only 400×400 JPEG on white. Facebook does not publish a designed logo.
- **Vilimale Hospital (vilimale):** no official website (`vmh.gov.mv` is empty). Current official identity is the shared network diamond, not a unique wordmark. An older unique wordmark exists on the official X account.
- **Dharumavantha Hospital:** no standalone website. Official wordmark comes from IGMH’s 2026 service charter (992×354, short side under 512, which is expected for a wide wordmark).
- **Ungoofaaru Regional Hospital:** official circle is 500×499, just under the 512px preference. No SVG was published on the site.

## Contact sheet

`/workspace/quepulse-logos/contact-sheet.png` (also `contact-sheet.jpg`)
