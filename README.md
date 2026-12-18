# DWUT V11 Browser Application

This repository contains the DWUT V11 main renderer as a static browser application.

## Run locally

Serve the repository root with a static web server:

```powershell
py -m http.server 8080
```

Then open `http://localhost:8080`.

## Structure

- `index.html` — application entry point.
- `css/` — application styles.
- `js/` — application shell, themes, helpers, and page modules.
- `js/pages/` — individual application pages.
- `fonts/` — bundled local font files.
- `mock-api.js` — browser-only fixture backend.
- `preview-bridge.js` — browser preview integration.
- `boot-preview.js` — preview startup settings.
- `.github/workflows/deploy-pages.yml` — GitHub Pages deployment.

The browser backend uses fixture data only. It does not execute PowerShell, access Windows APIs, modify disks or settings, create VPNs, install drivers, or restart the host.

## Validation

The repository is configured for static hosting. Validate the application by:

1. Running `node --check` on every JavaScript file.
2. Starting a local static server.
3. Opening `index.html` through that server.
4. Confirming all `css/`, `js/`, `js/pages/`, and `fonts/` requests return successfully.

## GitHub Pages

Push to `main` to trigger the included Pages workflow. The repository must have GitHub Pages configured to deploy from GitHub Actions.
