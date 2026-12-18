# DWUT V11 Website — Handoff

## Project intent
Standalone DWUT product microsite, visually aligned to the first/default V11 DWUT theme (dark plum/navy gradients, hot magenta and cyan accents, subtle telemetry lines and slime branding). It is intended to be the DWUT product page that a future separate Darko.Dev hub can link to with image-based product tiles. The cross-tool hub is intentionally not included here.

## Source inputs
- Uploaded `DWUT-V11-ELECTRON.rar`, extracted at `/mnt/data/dwut_v11_extract/DWUT-V11-ELECTRON/DWUT-V11`.
- Screenshot portfolio at `/mnt/data/DWUT-V11-Portfolio-Screenshots` (64 original captures: 14 main pages, 37 tabs/sub-tools, 2 demo-state running previews, 11 utility windows).
- Public app repo: `Darko-Development/Darkos-Windows-Utility-Tool-DWUT`.

## Project structure
- `index.html` — complete single-page product website, release/download section, feature details, interactive main-app preview, screenshot gallery, trust/legal areas, FAQ.
- `assets/css/styles.css` — responsive branded visual system.
- `assets/js/app.js` — navigation, safe UI preview, gallery/lightbox, clipboard, release API lookup and demo modal.
- `assets/js/gallery-data.js` — 64 screenshot manifest entries.
- `assets/screenshots/` — 64 optimized WebP portfolio images plus `contact-sheet.webp`.
- `legal/EULA-DRAFT-PENDING-APPROVAL.md` — non-binding review draft; do not publish as an official agreement before owner review.
- `.github/workflows/deploy-pages.yml` — GitHub Pages Actions deployment workflow.
- `README.md` — local preview, release flow, setup and publishing guidance.
- `IMPLEMENTATION_PLAN.txt` — persistent plan and verification log.

## Important accuracy notes
- Local V11 package version is `11.0.0`; package metadata says `license: UNLICENSED`.
- No official EULA, LICENSE or TERMS document was found in the supplied archive or public repo file search. Website says so and links only to a clearly marked draft for owner review.
- Existing VirusTotal hash from README: `73ec267764601fe9fe8b6ef881da052a26c31ba5eaa926fbb9b29c6682426f1d`. It must not be represented as a scan of future releases or assumed to match the downloaded file; users are told to compare the hash.
- Installer command from V11 README: `irm https://raw.githubusercontent.com/supportpantheon-sys/Darkos-Windows-Utility-Tool-DWUT/main/bootstrap.ps1 | iex`.
- Release button queries the GitHub Releases API when the page loads and periodically while open. It prefers a ZIP asset with electron/DWUT in its name; if no suitable asset exists or API is unavailable, it points users to the Releases page instead of inventing a direct download.
- The public app repo README and the locally uploaded V11 source did not match perfectly during development. The website therefore presents verified local V11 feature information but retrieves version/download details from the live release API.
- Main website preview is browser-only and cannot run Windows actions, real scans, VPNs, disk operations or repairs. Running screenshots are labelled illustrative demo-state captures.
- Excluded from gallery and interactive preview: GamingOverlay, DWUT Studio and DWUT Clip Editor. The main Game Booster page is included. Task Manager images are in the gallery only, not the interactive preview.

## Verification completed
- 64 gallery manifest records and all corresponding files verified.
- No duplicate HTML IDs; all local static href/src references resolve.
- `node --check` passed for `app.js` and `gallery-data.js`.
- Browser interaction tests passed: main-page navigation, tabs, gallery filters, lightbox, preview modal, and mocked GitHub release API (with and without a release ZIP asset).
- Mobile layout checked at 390×844: no horizontal overflow; mobile menu opens.
- Website preview images generated: `/mnt/data/DWUT-V11-Website-Preview.png` and `/mnt/data/DWUT-V11-Interactive-Preview.png`.

## Publishing handoff
1. Extract the delivered `DWUT-V11-Website.zip`.
2. Create a dedicated website repository (suggested name: `DWUT-Website`) or select the intended DWUT site repo.
3. Upload the contents of this folder to the repository root, including `.github/workflows/deploy-pages.yml`.
4. In repository **Settings → Pages**, choose **GitHub Actions** as the deployment source.
5. Push to the default branch; the supplied workflow publishes the site. Add a custom domain later if desired.
6. Publish release-ready ZIP assets to the app repository's GitHub Releases. The website will discover suitable assets automatically.
7. Have the owner review and approve the EULA and separate privacy notice before removing draft warnings or representing terms as official.

## Current status / not done
- Website implementation and automated verification are complete.
- A ZIP package is being prepared in the current task.
- No content has been committed/pushed to GitHub, no website repository has been created, and no live GitHub Pages URL exists yet.
- Do not claim the site is live until the owner publishes it and the Pages deployment succeeds.
