// Copyright Â© 2026 Darko / Darko.Dev
'use strict';
/* Tools > Drivers  +  the shared one-click driver updater (also used by the Health tab's "Install driver updates").
   Everything shown comes from the backend (modules/health/driver_engine.py): real device / driver data from Windows, real offers from
   Windows Update and the Microsoft Update Catalog.  "Update available" is only ever said when one of those two actually has a newer driver. */
(function () {
  const AUTO_KEY = 'dwut_drv_auto';
  const loadAuto = () => { try { return Object.assign({ mode: 'off', days: 3, last: 0 }, JSON.parse(localStorage.getItem(AUTO_KEY) || '{}')); } catch { return { mode: 'off', days: 3, last: 0 }; } };
  const saveAuto = (o) => { try { localStorage.setItem(AUTO_KEY, JSON.stringify(o)); } catch { /* storage unavailable */ } };
  const ageText = (d) => (d == null ? '' : d < 60 ? `${d} days old` : d < 700 ? `${Math.round(d / 30)} months old` : `${(d / 365).toFixed(1)} years old`);
  const dur = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.round(s)}s`);

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• the automatic update window â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // opts: { vendors: [...], ids: [...], title, catalog }   -> resolves with the final result when the window is closed
  function runUpdate(opts = {}) {
    return Modal.custom((close) => {
      let last = null;
      const stage = h('div', { class: 'f12 tp', text: 'Startingâ€¦', style: 'margin:6px 0 8px;white-space:normal' });
      const bar = Progress({ height: 8 }); bar.indeterminate(true);
      const log = Textbox({ f: 10, max: 400 }); log.style.cssText += ';height:190px;margin-top:10px';
      const sum = h('div', { class: 'col', style: 'gap:3px;margin-top:10px;max-height:190px;overflow:auto' });
      const closeBtn = Btn('Close', { variant: 'ghost', w: 110, onclick: () => { offs.forEach((f) => f()); close(last); } });
      closeBtn.disabled = true;
      const restartBtn = Btn('Restart now', { w: 140, bold: true, onclick: async () => { restartBtn.disabled = true; try { await rpc('health.restart'); stage.textContent = 'Restarting in 20 seconds - save your work.'; } catch (e) { stage.textContent = 'Could not restart: ' + e.message; restartBtn.disabled = false; } } });
      restartBtn.style.display = 'none';
      const line = (t, color) => sum.append(h('div', { class: 'f11', text: t, style: 'white-space:normal;' + (color ? `color:${color}` : '') }));
      const finish = (res) => {
        last = res || {}; bar.set(1);
        if (res.error) { stage.textContent = res.error; stage.style.color = 'var(--error)'; }
        else if (res.nothing) { stage.textContent = 'Everything is already up to date.'; line('Windows Update and the Microsoft Update Catalog have nothing newer for this PC. Graphics drivers from NVIDIA / AMD / Intel can still be newer on the maker\'s own site.', 'var(--text_secondary)'); }
        else {
          const ok = (res.installed || []).length, bad = (res.failed || []).length, skp = (res.skipped || []).length, ch = (res.changed || []).length;
          stage.textContent = !ok && !bad && skp ? `Nothing needed installing - everything was already up to date (${dur(res.duration || 0)}).`
            : `${ok} driver update(s) installed${skp ? `, ${skp} skipped` : ''}${bad ? `, ${bad} failed` : ''} in ${dur(res.duration || 0)}.`;
          stage.style.color = bad && !ok ? 'var(--error)' : 'var(--success)';
          if (ch) line(`Verified: ${ch} device(s) now run a different driver version.`, 'var(--success)');
          (res.changed || []).slice(0, 12).forEach((c) => line(`  ${c.name}:  ${c.from}  â†’  ${c.to}`));
          if (!ch && ok) line(res.reboot ? 'Installed - the new drivers become active after a restart.' : 'Installed - no active version changed yet.', 'var(--text_secondary)');
          (res.failed || []).slice(0, 8).forEach((x) => line(`âœ— ${x.name} (${x.src})${x.detail ? ' - ' + x.detail : ''}`, 'var(--error)'));
          if (skp) line(`${skp} package(s) skipped on purpose: already installed, not newer than your driver, or not for your hardware.`, 'var(--text_secondary)');
          if (res.restore_point === 'created') line('A restore point was created first - you can roll back from System Restore.', 'var(--text_secondary)');
        }
        if (res.reboot) { restartBtn.style.display = ''; line('A restart is needed to finish.', 'var(--warning)'); }
        closeBtn.disabled = false;
      };
      const offs = [
        on('drivers.log', (d) => log.line(d.text)),
        on('drivers.progress', (d) => { bar.set(Math.max(0.02, d.pct / 100)); stage.textContent = d.text; }),
        on('drivers.done', finish),
      ];
      rpc('drivers.update', { vendors: opts.vendors || [], ids: opts.ids || [], catalog: opts.catalog !== false }).then((r) => { if (r && r.ok === false) finish({ error: r.error || 'Could not start.' }); }).catch((e) => finish({ error: e.message }));
      return h('div', { class: 'modal', style: 'width:660px' }, h('h3', { class: 'b', text: opts.title || 'Updating drivers' }), stage, bar, log, sum,
        h('div', { class: 'foot' }, closeBtn, h('div', { class: 'grow' }), restartBtn));
    });
  }
  window.DriverUpdater = { run: runUpdate };

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• automatic checking in the background â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // Settings (Drivers tab > Auto-update): off | check (tell me) | install (do it).  Runs a little after the app starts, at most once per interval.
  const toasts = h('div', { style: 'position:fixed;right:16px;bottom:16px;z-index:9000;display:flex;flex-direction:column;gap:8px' });
  document.addEventListener('DOMContentLoaded', () => document.body.append(toasts));
  if (document.body) document.body.append(toasts);
  function toast(text, actionText, action) {
    const t = h('div', { class: 'card', style: 'padding:10px 14px;max-width:340px;display:flex;flex-direction:column;gap:6px;box-shadow:0 6px 24px rgba(0,0,0,.4)' },
      h('div', { class: 'f11 tp', text, style: 'white-space:normal' }),
      h('div', { class: 'row', style: 'gap:6px' }, actionText ? Btn(actionText, { h: 26, f: 11, onclick: () => { t.remove(); action(); } }) : null, Btn('Dismiss', { variant: 'ghost', h: 26, f: 11, onclick: () => t.remove() })));
    toasts.append(t); setTimeout(() => t.remove(), 30000);
  }
  async function autoTick() {
    const a = loadAuto();
    if (a.mode === 'off' || Date.now() - a.last < a.days * 86400000) return;
    try {
      const st = await rpc('drivers.state');
      if (st.busy) return;
      a.last = Date.now(); saveAuto(a);
      const off = on('drivers.scan_done', (res) => {
        off();
        const n = ((res && res.counts) || {}).updates || 0;
        if (!res || res.ok === false || !n) return;
        if (a.mode === 'install' && st.admin) {
          toast(`DWUT found ${n} driver update(s) and is installing them now (a restore point is made first).`);
          rpc('drivers.update', {}).catch(() => {});
        } else toast(`${n} driver update(s) available for your PC.`, 'Open Drivers', () => { Nav.go('tools'); Nav.pages.tools && Nav.pages.tools.openTab && Nav.pages.tools.openTab('Drivers'); });
      });
      rpc('drivers.scan', { catalog: true }).catch(() => off());
    } catch { /* backend not ready - next start */ }
  }
  setTimeout(autoTick, 120000);                  // 2 minutes after launch, when the app is idle

  function autoDialog(onSaved) {
    const a = loadAuto();
    return Modal.custom((close) => {
      let mode = a.mode, days = a.days;
      const MODES = [['off', 'Off', 'Nothing runs unless you press a button.'], ['check', 'Check and tell me', 'DWUT looks for driver updates in the background and shows a notice when there are some.'], ['install', 'Check and install automatically', 'DWUT checks and installs updates on its own (needs Administrator; a restore point is made first).']];
      const rows = MODES.map(([k, t, d]) => { const r = h('div', { class: 'row', style: 'padding:8px 10px;border-radius:6px;cursor:pointer;gap:10px;align-items:flex-start', onclick: () => { mode = k; paint(); } }, h('span', { class: 'f14', text: 'â—‹', style: 'width:18px' }), h('div', { class: 'col' }, h('b', { class: 'f12 tp', text: t }), h('span', { class: 'f10 ts', text: d, style: 'white-space:normal' }))); r.__k = k; return r; });
      const dayOpt = Option(['1', '3', '7', '14'], { w: 110, value: String(days), label: (v) => (v === '1' ? 'every day' : `every ${v} days`), onchange: (v) => { days = +v; } });
      const paint = () => rows.forEach((r) => { const on_ = r.__k === mode; r.firstChild.textContent = on_ ? 'â—' : 'â—‹'; r.style.background = on_ ? 'var(--bg_input)' : ''; });
      paint();
      return h('div', { class: 'modal', style: 'width:520px' }, h('h3', { class: 'b', text: 'Automatic driver updates' }), h('div', { class: 'col', style: 'gap:4px;margin:6px 0' }, ...rows),
        h('div', { class: 'row', style: 'gap:8px;margin:8px 0' }, h('span', { class: 'f11 ts', text: 'How often:' }), dayOpt),
        h('div', { class: 'foot' }, Btn('Cancel', { variant: 'ghost', w: 90, onclick: () => close(false) }), Btn('Save', { w: 90, onclick: () => { saveAuto({ mode, days, last: mode === a.mode ? a.last : 0 }); close(true); if (onSaved) onSaved(); } })));
    });
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• Tools > Drivers â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  window.DriversTab = function DriversTab(setStatus) {
    const f = h('div', { class: 'col', style: 'position:absolute;inset:0;gap:0' });
    let data = null, scanning = false, admin = true, group = 'All', vendorFilter = '', q = '', attention = false;
    const bar = Progress({ height: 2, radius: 0 }); bar.style.cssText += ';flex:none;margin:0';
    const stage = h('div', { class: 'f10 ts', style: 'min-height:16px;padding:2px 0 4px' });
    const statsRow = h('div', { class: 'row', style: 'gap:6px;flex:none;flex-wrap:wrap;padding:8px 0 6px' });
    const vendorStrip = h('div', { class: 'row', style: 'gap:6px;flex:none;flex-wrap:wrap;padding-bottom:6px' });
    const list = h('div', { class: 'scroll', style: 'flex:1;min-height:0;padding:0 0 8px' });
    const adminNote = h('div', { class: 'f11', style: 'display:none;padding:5px 10px 5px 12px;border-radius:6px;background:color-mix(in srgb,var(--warning) 12%,transparent);color:var(--warning);flex:none;margin-bottom:4px', text: 'Scanning works without admin. To INSTALL drivers, restart DWUT as Administrator.' });

    // Chip-style stat badges
    const chip = (label, val, color) => {
      const el = h('div', { style: `display:flex;align-items:center;gap:6px;padding:5px 12px 5px 10px;border-radius:6px;background:var(--bg_input);cursor:default;${color ? `border:1px solid ${color}` : 'border:1px solid var(--border)'}` },
        h('span', { class: 'f18 b', style: color ? `color:${color}` : 'color:var(--text_primary)' }),
        h('div', { class: 'col' }, h('span', { class: 'f10 b', style: color ? `color:${color}` : 'color:var(--text_primary)' }), h('span', { class: 'f9 td' })));
      el._num = el.querySelector('.f18');
      el._lbl = el.querySelectorAll('span')[2];
      el._sub = el.querySelectorAll('span')[3];
      el._num.textContent = String(val);
      el._lbl.textContent = label;
      return el;
    };
    let _chips = {};
    function drawStats() {
      statsRow.textContent = '';
      const c = data ? data.counts : {};
      const mk = (label, val, col) => { const el = chip(label, val, col); statsRow.append(el); return el; };
      mk('Devices', c.devices || 0, null);
      if ((c.updates || 0) > 0) mk('Updates', c.updates, 'var(--accent)');
      if ((c.old || 0) > 0) mk('Outdated', c.old, 'var(--warning)');
      if ((c.generic || 0) > 0) mk('Basic driver', c.generic, 'var(--warning)');
      if ((c.problems || 0) > 0) mk('Problems', c.problems, 'var(--error)');
      if (!data) mk('Devices', 0, null);
    }
    function drawVendors() {
      vendorStrip.textContent = '';
      if (!data) return;
      (data.vendors || []).filter((v) => v.name && v.name !== 'Unknown').slice(0, 10).forEach((v) => {
        const active = vendorFilter === v.name;
        const need = v.updates;
        const dot = need ? 'var(--accent)' : v.problems ? 'var(--error)' : v.old ? 'var(--warning)' : null;
        const btn = h('div', {
          style: `display:flex;align-items:center;gap:5px;padding:4px 10px;border-radius:6px;cursor:pointer;font-size:11px;font-weight:600;border:1px solid ${active ? 'var(--accent)' : 'var(--border)'};background:${active ? 'color-mix(in srgb,var(--accent) 14%,transparent)' : 'var(--bg_input)'};color:${active ? 'var(--accent)' : 'var(--text_secondary)'};transition:all .18s`,
          onclick: () => { vendorFilter = active ? '' : v.name; drawVendors(); drawList(); }
        },
          dot ? h('span', { style: `width:6px;height:6px;border-radius:50%;background:${dot};flex:none;display:inline-block` }) : null,
          h('span', { text: v.name }),
          need ? h('span', { class: 'f9', text: `+${need}`, style: 'color:var(--accent)' }) : null);
        if (need) { const upBtn = Btn(`Update`, { h: 22, f: 9, style: 'margin-left:4px', onclick: (e) => { e.stopPropagation(); updateVendor(v.name); } }); btn.append(upBtn); }
        vendorStrip.append(btn);
      });
    }
    function statusOf(d) {
      if (d.update && d.update.src === 'wu') return ['Update Â· Windows Update', 'var(--accent)', 'â†‘'];
      if (d.update) return [`Newer ${d.update.ver || ''} via Microsoft Catalog`, 'var(--accent)', 'â†‘'];
      if (d.problem) return [`Problem Â· code ${d.code}`, 'var(--error)', '!'];
      if (d.generic) return ['Basic Windows driver', 'var(--warning)', 'â—'];
      if (d.old) return [`${ageText(d.age)}${(data.links || {})[d.vendor] ? ' Â· check maker site' : ''}`, 'var(--warning)', 'â—‹'];
      return ['Up to date', 'var(--text_disabled)', 'âœ“'];
    }
    function match(d) {
      if (group !== 'All' && d.group !== group) return false;
      if (vendorFilter && d.vendor !== vendorFilter) return false;
      if (attention && !(d.update || d.old || d.generic || d.problem)) return false;
      if (q && !(`${d.name} ${d.vendor} ${d.group} ${d.ver}`.toLowerCase().includes(q))) return false;
      return true;
    }
    function drawList() {
      list.textContent = '';
      if (!data) return list.append(h('div', { class: 'f12 ts', text: scanning ? 'Detecting your devicesâ€¦' : 'Press "Scan" to detect every device and driver on this PC.', style: 'padding:28px;text-align:center' }));
      const devs = (data.devices || []).filter(match);
      if (!devs.length) return list.append(h('div', { class: 'f12 ts', text: 'No devices match the current filter.', style: 'padding:28px;text-align:center' }));
      let lastGroup = '';
      devs.forEach((d) => {
        if (d.group !== lastGroup) {
          lastGroup = d.group;
          list.append(h('div', { class: 'f9 b td', text: d.group.toUpperCase(), style: 'letter-spacing:.8px;padding:10px 8px 3px' }));
        }
        const [st, col, ico] = statusOf(d);
        const needsAttention = d.update || d.problem;
        const act = d.update ? Btn('Update', { h: 26, f: 10, w: 72, onclick: () => updateOne(d) })
          : (d.old || d.generic) && (data.links || {})[d.vendor] ? Btn('Maker site', { variant: 'ghost', h: 26, f: 10, w: 80, onclick: () => dwut.openExternal(data.links[d.vendor]) }) : null;
        const row = h('div', { class: 'row', style: `padding:7px 10px;margin:1px 0;border-radius:6px;gap:10px;background:var(--bg_input);transition:background .15s${needsAttention ? ';border-left:2px solid ' + col : ''}` },
          h('span', { text: ico, style: `color:${col};font-size:12px;flex:none;width:14px;text-align:center` }),
          h('div', { class: 'col grow', style: 'min-width:0;gap:1px' },
            h('div', { class: 'row', style: 'gap:8px;align-items:baseline' },
              h('span', { class: 'f12 b tp ell', text: d.name }),
              d.vendor ? h('span', { class: 'f10 td', text: d.vendor, style: 'flex:none' }) : null),
            h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' },
              d.ver ? h('span', { class: 'f10 ts', text: 'v' + d.ver }) : null,
              d.age != null ? h('span', { class: 'f10 ts', text: ageText(d.age) }) : null,
              h('span', { class: 'f10', text: st, style: `color:${col}` }))),
          act ? h('div', { style: 'flex:none', onclick: (e) => e.stopPropagation() }, act) : null);
        row.addEventListener('mouseenter', () => { row.style.background = 'var(--bg_hover, color-mix(in srgb,var(--accent) 8%,var(--bg_input)))'; });
        row.addEventListener('mouseleave', () => { row.style.background = 'var(--bg_input)'; });
        list.append(row);
      });
    }
    function drawAll() {
      drawStats(); drawVendors();
      const gs = ['All', ...((data && data.groups) || []).filter((g) => (data.devices || []).some((d) => d.group === g))];
      groupOpt.setValues(gs, true); drawList();
    }

    const scanBtn = Btn('Scan', { h: 28, onclick: () => scan() });
    const allBtn = Btn('Update All', { h: 28, bold: true, tip: 'Restore point, then every driver update Windows Update and the Microsoft Update Catalog offer, then proof of what changed.', onclick: () => updateAll() });
    const autoBtn = Btn('Auto', { variant: 'ghost', h: 28, tip: 'Let DWUT check (or install) driver updates by itself on a schedule.', onclick: () => autoDialog(refreshAutoLabel) });
    const refreshAutoLabel = () => { const a = loadAuto(); autoBtn.title = a.mode === 'off' ? 'Auto-update: off' : a.mode === 'check' ? 'Auto-update: check only' : 'Auto-update: install automatically'; autoBtn.textContent = a.mode === 'off' ? 'Auto: off' : a.mode === 'check' ? 'Auto: check' : 'Auto: on'; };
    refreshAutoLabel();
    const search = Entry({ placeholder: 'Search devicesâ€¦', w: 180 });
    search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); drawList(); });
    const groupOpt = Option(['All'], { w: 120, onchange: (v) => { group = v; drawList(); } });
    const attnChk = Check('Needs attention', { sm: true, onchange: (v) => { attention = v; drawList(); } });

    function setBusy(v, text) { scanning = v; scanBtn.disabled = allBtn.disabled = v; if (text != null) stage.textContent = text; bar.indeterminate(v && !data); if (!v) bar.set(0); }

    async function scan() {
      if (scanning) return;
      setBusy(true, 'Inventorying devices \u2014 this takes 30\u201360 seconds\u2026'); drawList();
      const slowWarn = setTimeout(() => { if (scanning) stage.textContent = 'Checking Windows Update & Catalog \u2014 almost there\u2026'; }, 9000);
      try { const r = await rpc('drivers.scan', { catalog: true }); clearTimeout(slowWarn); if (r && r.ok === false) { setBusy(false, r.error || ''); setStatus(r.error || 'Could not start the scan.'); } }
      catch (e) { clearTimeout(slowWarn); setBusy(false, e.message); }
    }
    on('drivers.progress', (d) => { if (scanning) { bar.set(Math.max(0.02, d.pct / 100)); stage.textContent = d.text; } });
    on('drivers.scan_done', (res) => {
      if (!res || res.ok === false) { setBusy(false, (res && res.error) || 'The scan failed.'); setStatus('Driver scan failed'); return; }
      data = res; setBusy(false, `Scanned in ${dur(res.seconds || 0)}${res.wu_ok ? '' : ' Â· Windows Update offline, Catalog only'}`); drawAll();
      const c = res.counts || {}; setStatus(c.updates ? `${c.updates} driver update(s) available` : 'All drivers up to date');
    });
    async function updateWith(opts) {
      if (!admin) { await Modal.alert('Administrator needed', 'Installing drivers needs Administrator. Restart DWUT as Administrator, then try again. Scanning works without it.'); return; }
      await DriverUpdater.run(opts);
      scan();
    }
    const updateAll = () => updateWith({ title: 'Updating all drivers' });
    const updateVendor = (name) => updateWith({ vendors: [name], title: `Updating ${name} drivers` });
    const updateOne = (d) => updateWith({ ids: [d.id], title: `Updating ${d.name}` });

    const toolbar = h('div', { class: 'row', style: 'gap:6px;flex:none;flex-wrap:wrap;align-items:center;padding-bottom:4px' },
      scanBtn, allBtn, autoBtn,
      h('div', { class: 'grow' }),
      search, groupOpt, attnChk);
    f.append(toolbar, bar, stage, adminNote, statsRow, vendorStrip, list);
    drawStats(); drawList();
    f.__load = async () => {
      try { const st = await rpc('drivers.state'); admin = !!st.admin; adminNote.style.display = admin ? 'none' : ''; if (st.last && st.last.devices) { data = st.last; drawAll(); setBusy(false, 'Showing last scan Â· press Scan to refresh'); } else scan(); if (st.busy) setBusy(true, 'A driver job is runningâ€¦'); }
      catch { scan(); }
    };
    return f;
  };
})();
