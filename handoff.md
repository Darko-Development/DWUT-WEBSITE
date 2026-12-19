# DWUT V11 Website — developer handoff

## Current objective
Deliver a polished DWUT product site with the actual V11 main renderer embedded compactly, expandable to full screen, plus full product explanations, all 64 approved screenshots, current GitHub release downloads, installer command, VirusTotal reference, and the owner-specified non-commercial/no-rebranding license.

## Source of truth
- Uploaded application archive: `/mnt/data/DWUT-V11-ELECTRON.rar`
- Extracted source: `/mnt/data/dwut_v11_extract/DWUT-V11-ELECTRON/DWUT-V11`
- Main renderer entry: `renderer/index.html`
- Main shell/page modules: `renderer/js/shell.js`, `renderer/js/pages/*.js`
- Default theme: `renderer/js/themes.js`; default accent `#FF00A8`
- Exact mascot: `renderer/js/slime.js` + `renderer/css/slime.css`
- Website output: `/mnt/data/DWUT-V11-Website`
- Screenshot source: `/mnt/data/DWUT-V11-Portfolio-Screenshots` (64 images)
- App repository: `Darko-Development/Darkos-Windows-Utility-Tool-DWUT`

## Architecture
- `index.html`: DWUT product landing page, product explanations, compact interactive demo, screenshot gallery, installer/download, security info, FAQ and legal summary.
- `license.html`: dedicated formatted license/EULA page.
- `LICENSE`, `LICENSE-DWUT-NC-1.0.md`, `EULA.md`: full custom license text.
- `renderer.html`: copied V11 main renderer entry point.
- Root-level renderer styles, fonts, original mascot, page modules, browser mock bridge and sample fixtures.
- `app.js`: website gallery, release API, install command, exact mascot mounts, cross-frame page navigation, compact preview expansion state.
- `styles.css`: product-site theme, compact preview, fullscreen overlay, feature details and legal page layout.
- Root-level `*.webp` files: 64 WebP portfolio screenshots.
- `.github/workflows/deploy-pages.yml`: GitHub Pages deployment workflow.

## User requirements preserved
- Original V11 main renderer, not a hand-redrawn approximation.
- Exact application Slime implementation and stylesheet.
- Compact embedded preview with a full-screen expand/close control.
- All 64 screenshots and explanatory content.
- Exclude GamingOverlay, DWUT Studio and DWUT Clip Editor from the interactive clone; separate utility windows are gallery-only.
- Browser preview uses safe simulated backend fixtures only.
- Free to use; prohibit rebranding and commercial/profit use in custom license.

## License decision
Owner directed that users may copy and modify DWUT but must keep the DWUT name and may not use it for profit. GPL-3.0 is incompatible with those requirements: it permits commercial redistribution and does not impose a no-rebranding rule. The package therefore uses `DWUT Non-Commercial, No-Rebranding License (DWUT-NC-1.0)`, clearly classified as custom/source-available—not GPL and not OSI-approved Open Source.

The agreement requires attribution/name retention, no commercial use/profit, full readable source under the same terms for shared modified builds, and gives third-party components their own separate license terms. It is owner-directed draft text but still warrants qualified legal review before distribution. The app source repository has **not** been changed; the new `LICENSE` is currently in the website package only. Before releasing the application under these terms, copy the license into the app repo and review third-party component license compatibility/inventory.

## Latest changes
- [x] Reduced default iframe viewport to 520px; mobile default 430px.
- [x] Added expand-to-full-screen overlay, close action and Escape-key handling.
- [x] Added 8 detailed workflow explainers with relevant product screenshots.
- [x] Retained and statically validated all 64 gallery screenshot assets.
- [x] Replaced obsolete “EULA not supplied” section with DWUT-NC-1.0 license summary.
- [x] Added `license.html`, `LICENSE`, `LICENSE-DWUT-NC-1.0.md`, and `legal/EULA.md`.
- [x] Added FAQs covering copying, rebranding, commercial use and why the license is not GPL.
- [x] Updated footer, navigation, README, plan and handoff.

## Verification
- All JavaScript files pass `node --check`.
- `index.html` and `license.html`: 39 and 17 local href/src references respectively; all resolve, no duplicate IDs.
- Gallery metadata count is exactly 64; all image files exist.
- Original `Slime.create()` + original CSS remain loaded.
- No browser runtime test completed in this container; browser policy blocked local page navigation in prior test attempts. Owner should test Chrome/Edge on Windows, particularly fullscreen toggling, mobile iframe scrolling, page jumps, and original renderer sample workflows.
- The site is pushed to `main`; GitHub Pages deployment depends on repository Pages settings.

## Next handoff tasks
1. Open the site using `py -m http.server 8080` and test in Chrome/Edge on Windows.
2. Confirm the expanded iframe fits correctly across desktop/mobile and that pressing Escape closes it.
3. Check every product card's page-jump target and the full gallery lightbox.
4. Review DWUT-NC-1.0 with qualified counsel and ensure third-party components are handled under their own terms.
5. Copy the approved LICENSE and relevant notices into the actual application repository before publishing a release under those terms.
6. Create the separate website repo, upload this folder, enable GitHub Pages using Actions, and verify latest release asset selection once a suitable app ZIP is published.


## Final package
- Package ZIP: `/mnt/data/DWUT-V11-Website.zip`
- ZIP integrity check passed after final asset/docs changes.
- License copies are byte-identical.
