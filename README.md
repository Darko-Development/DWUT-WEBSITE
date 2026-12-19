# DWUT V11 Product Website

A responsive product website for **Darko's Windows Utility Tool (DWUT)**. The interactive product preview embeds the actual V11 main renderer from the supplied `DWUT-V11-ELECTRON.rar`, preserving its original interface and animated Slime mascot while replacing only the native Electron/backend boundary with safe browser fixtures.

## Website contents

- Product landing page styled around the V11 default dark theme, magenta accent, cyan information accent, and original Slime mascot.
- Compact interactive renderer embed with an expand-to-full-screen control.
- Eight deeper feature walkthroughs for One Click, Health, Cleaner, VPN/Proxy, USB Flasher, VM Builder, Game Booster, and personalization.
- Complete catalogue of the 13 default navigation destinations plus the additional Proxy module entry.
- All 64 V11 portfolio screenshots with category filters, search, and full-size lightbox.
- GitHub Releases lookup on page load and every ten minutes. It selects the newest published ZIP asset where available, otherwise linking to GitHub Releases.
- One-line PowerShell installer command from the project's README, repository and release links, VirusTotal report reference, Windows requirements, installation guide, honest limitations, FAQ, and a dedicated license page.
- `LICENSE`, `LICENSE-DWUT-NC-1.0.md`, `EULA.md`, and `license.html` containing the custom DWUT Non-Commercial, No-Rebranding terms.
- GitHub Pages deployment workflow, implementation plan, and handoff document.

## Interactive preview

`renderer.html` loads the copied V11 renderer with the original page modules and CSS. `mock-api.js` replaces the native backend with local sample fixtures. All actions are demonstration-only: the preview does not execute PowerShell, call Windows APIs, alter files/settings, modify partitions, flash USB drives, create VMs, start VPN tunnels, or inspect the visitor's hardware.

The main renderer is embedded. GamingOverlay, DWUT Studio, DWUT Clip Editor, Task Manager, Run, terminal windows, and Performance Options are not embedded. The relevant permitted utility-window screenshots remain in the gallery. The Proxy Center module is in the source and site catalogue, but the V11 application sets `SHOW_PROXY = false` for its default navigation.

## Run locally

Use a static web server so the website and renderer share the same origin. From this folder:

```powershell
py -m http.server 8080
```

Open `http://localhost:8080`. Do not open `renderer.html` directly; use the parent site so the page-jump bridge works.

## Publish with GitHub Pages

1. Push the repository's default branch.
2. In **Settings → Pages**, select **GitHub Actions** as the deployment source.
3. The included workflow deploys the static site.
4. Publish a release ZIP containing the Windows app to the application repository's GitHub Releases. The website selects a matching ZIP asset dynamically.

The existing application repository is separate; adding the license files to this website package does not automatically add them to the app repository. Before releasing the application under these terms, copy the approved `LICENSE` and applicable notices into the app repository and release source package.

## GitHub and install references

Application repository:

`https://github.com/Darko-Development/Darkos-Windows-Utility-Tool-DWUT`

Installer command copied from the supplied V11 README:

```powershell
irm https://raw.githubusercontent.com/supportpantheon-sys/Darkos-Windows-Utility-Tool-DWUT/main/bootstrap.ps1 | iex
```

The website does not execute the command. The command is retained as published in the supplied V11 README; users should review the repository and installer before running it.

The VirusTotal URL and SHA-256 are the values already published in the app README. The report covers only the file matching that exact hash. It does not certify later releases; users should verify the downloaded build independently.

## License classification

DWUT uses the custom **DWUT Non-Commercial, No-Rebranding License (DWUT-NC-1.0)** in this website package. It permits non-commercial copying, modification, forking, and free sharing, while requiring the DWUT name and attribution to remain, prohibiting commercial use/profit, and requiring full readable source for shared modifications.

This is a custom source-available license. It is **not** GNU GPL-3.0 and is not OSI-approved Open Source. GPL-3.0 permits commercial redistribution and does not impose DWUT's no-rebranding condition; see the [GNU GPL FAQ on commercial redistribution](https://www.gnu.org/licenses/gpl-faq.html#GPLCommercially). Third-party components remain under their own licenses and are not relicensed by DWUT-NC-1.0. This agreement should receive qualified legal review before public distribution.

## Verification status

- JavaScript syntax checks pass across the complete copied renderer, website scripts, and mock backend.
- `index.html` and `license.html` local asset links have been statically checked.
- All 64 gallery metadata entries resolve to existing image files.
- The original V11 Slime implementation remains in place and is mounted by the website.
- The compact-preview expansion control is implemented in the site script and styles.
- Browser visual and interaction testing remains unverified in this container because its browser policy blocked local-page navigation. Test the package in Chrome/Edge before publishing.
