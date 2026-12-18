# DWUT V11 Product Website

A static, responsive product website for Darko's Windows Utility Tool (DWUT), built from the supplied V11 screenshot portfolio and project documentation. No build tool or package install is required.

## What's included

- Product landing page matching the DWUT V11 default dark plum / magenta / cyan visual language.
- Feature explanations based on the supplied V11 README.
- Browser-only interactive preview of the main application pages, backed by real V11 screenshots. All actions in this preview are illustrative and do not connect to Windows.
- Full screenshot gallery with all 64 supplied V11 screenshots, search, category filters and lightbox.
- GitHub Releases lookup on page load and every 10 minutes. The download button activates only when a published release includes a suitable ZIP asset; otherwise it links to Releases instead of inventing a download.
- The IRM installer command from the supplied V11 README with a copy button.
- Published VirusTotal report link with an explicit note that the hash applies to one file only and is not a guarantee for later builds.
- Legal status section and a separate EULA draft marked pending owner approval.
- GitHub Pages deployment workflow.

## Preview locally

Open `index.html` in a browser. For best results, use a local static server:

```powershell
py -m http.server 8080
```

Then browse to `http://localhost:8080` from this folder.

## Publish with GitHub Pages

Recommended: create a dedicated public repository for this website, for example `DWUT-Website`, so the DWUT source repository and future Darko.Dev product hub can remain separate.

1. Upload the contents of this folder to the root of the website repository (including `.github/workflows/deploy-pages.yml`).
2. In the website repository, open **Settings → Pages** and set the build/deployment source to **GitHub Actions**.
3. Push to the default branch. The included workflow publishes the static site.
4. Add a custom domain later if desired; set its DNS and GitHub Pages custom-domain configuration before enabling HTTPS.
5. Keep the site repo linked to the DWUT app repo using the navigation/source links already present.

The site's release button queries:

`https://api.github.com/repos/Darko-Development/Darkos-Windows-Utility-Tool-DWUT/releases?per_page=10`

It selects the newest non-draft published release and prefers ZIP assets whose filenames contain `electron` or `dwut`. If a suitable asset is not present, the button falls back to the GitHub Releases page. The site checks again every ten minutes while open. To make direct downloads work, publish a release with an installer-ready DWUT ZIP asset.

## Installer command

The command displayed on the page is copied exactly from the supplied V11 README:

```powershell
irm https://raw.githubusercontent.com/supportpantheon-sys/Darkos-Windows-Utility-Tool-DWUT/main/bootstrap.ps1 | iex
```

The website does not execute this command. Users should review the repository and installer before running it.

## Important legal status

The supplied V11 `package.json` sets `license` to `UNLICENSED`. No official EULA, LICENSE or TERMS file was found in the supplied V11 archive or public repository file search. The website states this clearly and links to `legal/EULA-DRAFT-PENDING-APPROVAL.md`, which is not active legal terms. The owner must approve a final EULA and privacy notice before treating them as official.

## Screenshot provenance

The site includes all 64 images from the supplied `DWUT-V11-Portfolio-Screenshots` archive:

- 14 main application pages
- 37 page-tab / sub-tool captures
- 2 running-state previews (explicitly labelled illustrative demo states)
- 11 separate utility-window captures

GamingOverlay, DWUT Studio and DWUT Clip Editor screenshots are not included. The main Game Booster page is included. Task Manager images remain in the gallery but are excluded from the interactive main-app preview.

## Accuracy notes

- The local V11 source reports package version `11.0.0`; the public repository README available during creation still described V10. The live release UI therefore reads published GitHub Releases rather than hardcoding a V11 download.
- The existing VirusTotal report link came from the public README. Its SHA-256 is displayed as the README-linked report hash; users must verify it matches the exact downloaded file.
- The website preview and screenshots are not live Windows scans. The interactive sample workflows are simulated in the browser.
