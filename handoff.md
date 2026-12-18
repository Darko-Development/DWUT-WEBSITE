# DWUT V11 Browser Application — Handoff

## Runtime

`index.html` is the application entry point. It loads the CSS and JavaScript files from `css/` and `js/`, then starts the browser-only preview bridge.

## Structure

- `css/` — application styles.
- `js/` — shared application modules.
- `js/pages/` — application page modules.
- `fonts/` — bundled WOFF2 font files.
- `mock-api.js` — fixture backend.
- `preview-bridge.js` — preview integration.
- `boot-preview.js` — startup settings.

## Safety

The preview is not connected to Windows. Fixture operations must not execute PowerShell, access native APIs, modify disks/settings, create VPN connections, install drivers, or restart the host.

## Validation

Run `node --check` on the JavaScript files. Start `py -m http.server 8080`, open `http://localhost:8080`, and confirm that the application shell loads with no missing CSS, JS, page module, or font requests.

## Deployment

The repository includes `.github/workflows/deploy-pages.yml`. Push to `main` and ensure GitHub Pages is configured to use GitHub Actions.
