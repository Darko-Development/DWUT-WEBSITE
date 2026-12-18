// Copyright © 2026 Darko / Darko.Dev
'use strict';
Pages.register('optimizer', () => {
  const status = h('span', { class: 'f11 ts' });
  const setStatus = (m) => { status.textContent = m; };
  const out = Textbox({ f: 10, max: 500, h: 64 });
  const log = (t) => out.line(String(t).replace(/\s+$/, ''));
  const call = (module, fn, args, bg) => rpc('call', { module, fn, args: args || [], bg: !!bg });
  const bg = (module, fn, args) => call(module, fn, args, true).catch((e) => log('Error: ' + e.message));
  const W = 'modules.system.winutil';
  const confirmRun = async (msg, fn) => { if (await Modal.confirm('Confirm', msg)) fn(); };

  // ── action rows ──
  function actionRow(name, desc, duration, cmd, variant) {
    return Card([
      h('div', { class: 'grow col', style: 'padding:7px 12px;align-items:flex-start' },
        h('span', { class: 'f12 b tp', text: name }), h('span', { class: 'f10 ts', text: desc })),
      h('div', { class: 'col', style: 'padding:6px 10px;align-items:flex-end' },
        duration !== '—' ? h('span', { class: 'f9 td', text: duration, style: 'margin-bottom:2px' }) : null,
        Btn('Run', { variant, h: 26, w: 64, onclick: cmd }))], 'row', { margin: '4px 0' });
  }
  const tabs = {};        // name -> {btn, frame, build, built}
  const content = h('div', { style: 'flex:1;min-height:0;margin:6px 0 4px;position:relative' });

  // ── REPAIRS ──
  function buildRepairs() {
    const f = h('div', { class: 'scroll', style: 'position:absolute;inset:0;padding-right:4px' });
    const rows = [
      ['SFC + DISM (Recommended)', 'Runs SFC first, then DISM — the most thorough repair sequence', '15–50 min', () => confirmRun('Run SFC then DISM?\nThis is the most thorough repair — takes 15–50 minutes.', () => bg(W, 'run_sfc_then_dism')), 'primary'],
      ['High CPU Power Config Repair', 'Enables processor idle C-states and re-activates power scheme to resolve high CPU idle drain', '~2 sec', () => bg(W, 'repair_high_cpu_power_config'), 'ghost'],
      ['Network Stack Reset', 'Resets TCP/IP, Winsock, firewall rules, and flushes DNS', '~30 sec', () => confirmRun('Reset network stack?\nThis resets TCP/IP, Winsock, and flushes DNS.\nA restart may be required.', () => bg(W, 'reset_network_stack')), 'ghost'],
      ['Winsock Reset', 'Resets the Windows Sockets catalog — fixes many connectivity issues', '~5 sec', () => bg(W, 'reset_winsock'), 'ghost'],
      ['Flush DNS Cache', 'Clears the DNS resolver cache', '~1 sec', () => bg(W, 'flush_dns'), 'ghost'],
      ['Windows Update Repair', 'Stops WU services, clears SoftwareDistribution cache, restarts services', '~2 min', () => confirmRun('Repair Windows Update?\nThis stops WU services, clears the download cache, and restarts them.', () => bg(W, 'repair_windows_update')), 'ghost'],
      ['Microsoft Store Repair', 'Re-registers and resets the Microsoft Store app', '~1 min', () => bg(W, 'repair_microsoft_store'), 'ghost'],
      ['WinGet Repair', 'Re-registers the Windows Package Manager (winget)', '~30 sec', () => bg(W, 'repair_winget'), 'ghost'],
      ['NTP Time Sync', 'Enables Windows Time service and force-syncs the clock against time.windows.com', '~5 sec', () => bg(W, 'enable_ntp_sync'), 'ghost'],
    ];
    const grid = h('div', { class: 'act-grid' }); rows.forEach((r) => grid.append(actionRow(...r))); f.append(grid);
    const user = Entry({ placeholder: 'Username', w: 160 });
    const pass = Entry({ placeholder: 'Password', w: 160, password: true });
    const enable = () => {
      const u = user.value.trim(), p = pass.value;
      if (!u || !p) return setStatus('Enter both a username and password for AutoLogon.');
      confirmRun(`Enable AutoLogon for '${u}'?\n\nWindows will sign in as this user automatically at boot, skipping the login screen entirely. The password is saved in the registry in a readable form.`,
        () => bg(W, 'enable_autologon', [u, p]));
    };
    f.append(Card([
      h('div', { class: 'f13 b tp', text: 'AutoLogon', style: 'padding:10px 14px 2px' }),
      h('div', { class: 'f10 ts', style: 'padding:0 14px 8px;max-width:600px;white-space:normal', text: "Skips the login screen and signs in as this user automatically at boot. The password is stored in the registry, readable by anyone with admin access to this PC — only use this on a machine you're the sole user of." }),
      h('div', { class: 'row', style: 'padding:0 14px 12px;gap:12px' }, user, pass, Btn('Enable', { h: 30, w: 90, onclick: enable }),
        Btn('Disable', { variant: 'ghost', h: 30, w: 90, onclick: () => bg(W, 'disable_autologon') }))], 'col', { marginTop: '10px' }));
    return f;
  }

  // ── CLEANUP ──
  function buildCleanup() {
    const f = h('div', { class: 'scroll', style: 'position:absolute;inset:0;padding-right:4px' });
    f.append(h('div', { class: 'f11 ts', text: 'All cleanup operations measure actual bytes freed — no fake numbers.', style: 'margin-bottom:8px' }));
    const tempClean = async () => {
      log('Cleaning temp files…');
      try { const r = await call(W, 'clean_temp_files'); log(`Temp cleanup done — ${r.files_deleted} items deleted, ${Number(r.mb_freed || 0).toFixed(1)} MB freed`); setStatus(`Cleaned ${Number(r.mb_freed || 0).toFixed(1)} MB`); }
      catch (e) { log('Error: ' + e.message); }
    };
    const updClean = async () => {
      log('Clearing Windows Update cache…');
      try { const r = await call(W, 'clear_update_cache'); log(`Update cache cleared — ${Number(r.mb_freed || 0).toFixed(1)} MB freed`); } catch (e) { log('Error: ' + e.message); }
    };
    [['Clean Temp Files', 'Deletes files from %TEMP%, Windows\\Temp, INetCache, and Prefetch', '~10 sec', tempClean, 'primary'],
     ['Clear Windows Update Cache', 'Stops WU, clears SoftwareDistribution\\Download, restarts WU', '~30 sec', updClean, 'ghost'],
     ['Flush DNS Cache', 'Clears the DNS resolver cache', '~1 sec', () => bg(W, 'flush_dns'), 'ghost'],
     ['Open Disk Cleanup (System)', 'Launches the built-in Windows Disk Cleanup tool', '—', () => call(W, 'launch_tool', ['Disk Cleanup']), 'ghost']]
      .forEach((r) => { if (!f._g) { f._g = h('div', { class: 'act-grid' }); f.append(f._g); } f._g.append(actionRow(...r)); });
    return f;
  }

  // ── TWEAKS ──
  let featureChecks = {}, winChecks = {}, ultSw, extSw, f8Sw;
  const built = { tweaks: null };
  function buildTweaks() {
    const f = h('div', { class: 'scroll', style: 'position:absolute;inset:0;padding-right:4px' });
    const mk = (title, desc) => [h('div', { class: 'f13 b tp', text: title, style: 'padding:10px 14px 2px' }), desc ? h('div', { class: 'f10 ts', text: desc, style: 'padding:0 14px 6px;white-space:normal' }) : null];
    // power
    const powerBox = (label, color, tipText, onchange) => {
      const sw = Switch({ big: true, onchange });
      if (color) sw.style.setProperty('--accent', color);
      const lab = h('span', { class: 'f11 b tp', text: label });
      const box = h('div', { class: 'row grow', style: 'background:var(--bg_input);border-radius:6px;padding:8px 10px' }, lab, h('div', { class: 'grow' }), sw);
      tip(box, tipText);
      return [box, sw];
    };
    const [ultBox, us] = powerBox('Ultimate Performance', null, "Unhides and activates Windows' own built-in Ultimate Performance power plan.\n\nRemoves small background power-saving throttles Windows normally applies (core parking, idle timers). Uses somewhat more power than Balanced.\n\nFine for laptops plugged in; drains battery noticeably faster on battery power.", (on) => togglePlan(on, 'ult'));
    const [extBox, es] = powerBox('Extreme Performance', 'var(--error)', "NOT FOR LAPTOPS ON BATTERY.\n\nEverything Ultimate Performance does, plus: disables USB selective suspend, disables PCI Express Link State Power Management (ASPM), and pins the CPU minimum state to 100% so cores never downclock.\n\nMeant for a desktop, or a laptop that's plugged in and stationary — it noticeably increases power draw, heat, and fan noise, and will drain a laptop battery fast if used unplugged.", (on) => togglePlan(on, 'ext'));
    ultSw = us; extSw = es;
    async function togglePlan(on, which) {
      if (on) (which === 'ult' ? extSw : ultSw).set(false, true);
      log(on ? `Activating ${which === 'ult' ? 'Ultimate' : 'Extreme'} Performance power plan…` : 'Reverting to Balanced power plan…');
      const sw = which === 'ult' ? ultSw : extSw;
      try {
        const fn = on ? (which === 'ult' ? 'enable_ultimate_performance' : 'enable_extreme_performance') : 'revert_to_balanced';
        const [ok, msg] = await call('modules.system.power_modes', fn);
        log(msg); setStatus(msg);
        if (!ok) sw.set(!on, true);
      } catch (e) { log('Error: ' + e.message); sw.set(!on, true); }
    }
    syncPower();
    f.append(Card([...mk('Performance Plans — NOT FOR LAPTOPS ON BATTERY', "Ultimate Performance unhides Windows' own high-performance plan. Extreme goes further (USB/PCIe power-saving off, CPU pinned to 100%) — best for a desktop or a laptop that's staying plugged in, since it noticeably increases power draw and heat. Only one can be active at a time; turning one off reverts to Balanced."),
      h('div', { class: 'row', style: 'padding:2px 14px 12px;gap:12px' }, ultBox, extBox)], 'col', { marginBottom: '10px' }));
    // DNS
    const dns = Option(S.dns_presets, { w: 260, value: 'Cloudflare (1.1.1.1)' });
    dns.style.border = '2px solid var(--border)';
    const applyDnsBtn = Btn('Apply DNS', { h: 32, onclick: async () => {
      const preset = dns.value; log(`Setting DNS to ${preset}…`);
      try { const ok = await call(W, 'set_dns', [preset]); const m = ok ? `DNS set to ${preset}` : 'DNS change failed — check permissions'; log(m); setStatus(m); } catch (e) { log('Error: ' + e.message); }
    } });
    tip(applyDnsBtn, 'Apply selected DNS server addresses to all active network adapters.');

    const resetDnsBtn = Btn('Reset DNS', { variant: 'ghost', h: 32, onclick: async () => {
      log('Resetting DNS to System Default (DHCP)…');
      try {
        const ok = await call(W, 'reset_dns');
        const m = ok ? 'DNS reset to System Default (DHCP)' : 'DNS reset failed — check permissions';
        log(m); setStatus(m);
        if (ok) dns.set('System Default (DHCP)', true);
      } catch (e) { log('Error: ' + e.message); }
    } });
    tip(resetDnsBtn, 'Reset DNS on all active network adapters back to default (DHCP) and flush resolver cache.');

    // Autodetect currently active DNS
    call(W, 'detect_current_dns').then((cur) => {
      if (cur && S.dns_presets.includes(cur)) {
        dns.set(cur, true);
      }
    }).catch(() => {});

    f.append(Card([...mk('DNS Server', 'Change DNS on all active network adapters. Includes AdBlock, privacy, and fast gaming DNS. Autodetects current server.'),
      h('div', { class: 'row', style: 'padding:0 14px 10px;gap:8px;flex-wrap:wrap' }, dns, applyDnsBtn, resetDnsBtn)], 'col', { marginBottom: '10px' }));

    // quick actions
    const qaDebloat = Btn('Open Debloat & Privacy', { h: 32, onclick: () => Nav.go('debloat') });
    tip(qaDebloat, 'Navigate to full Debloat & Privacy suite');
    const qaGaming = Btn('Open Gaming Suite', { variant: 'ghost', h: 32, onclick: () => Nav.go('gaming') });
    tip(qaGaming, 'Navigate to Game Booster and gaming optimizations');
    const qaTools = Btn('Open Config Tools', { variant: 'ghost', h: 32, onclick: () => switchTab('Config Tools') });
    tip(qaTools, 'Access Windows built-in control panels, God Mode, and system utilities');
    const qaUpdates = Btn('Check Windows Updates', { variant: 'ghost', h: 32, onclick: () => switchTab('Updates') });
    tip(qaUpdates, 'Check and install pending Windows and app updates');

    f.append(Card([h('div', { class: 'f13 b tp', text: 'Quick Actions', style: 'padding:10px 14px 6px' }),
      h('div', { class: 'row', style: 'padding:0 14px 12px;gap:8px;flex-wrap:wrap' }, qaDebloat, qaGaming, qaTools, qaUpdates)], 'col', { marginBottom: '10px' }));

    // windows features
    winChecks = {};
    const wfGrid = h('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);padding:0 10px 4px;gap:4px' });
    S.win_features.forEach((wf, i) => {
      const sw = Switch({}); winChecks[wf.key] = sw;
      const c = h('div', {
        class: 'row',
        style: `background:var(${i % 2 === 0 ? '--bg_input' : '--bg_card'});border:1px solid var(--border);border-radius:6px;padding:6px 10px;gap:8px;cursor:pointer;min-width:0;height:36px;align-items:center`,
        onclick: (e) => { if (!e.target.closest('input')) sw.toggle(); }
      }, sw, h('span', { class: 'f11 b tp grow ell', text: wf.name }));
      tip(c, `${wf.name}\n\n${wf.desc}`);
      wfGrid.append(c);
    });
    f8Sw = Switch({ big: true, onchange: async (on) => {
      try { const r = await call('modules.system.windows_features', on ? 'enable_legacy_f8_recovery' : 'disable_legacy_f8_recovery');
        log(`${r.tool} — ${r.success ? 'success' : 'failed'}`); setStatus(r.tool); if (!r.success) f8Sw.set(!on, true); } catch (e) { log('Error: ' + e.message); f8Sw.set(!on, true); }
    } });
    f.append(Card([...mk('Windows Features', 'Windows optional features installed/removed via DISM. Hover any item for details.'),
      h('div', { class: 'row', style: 'padding:0 14px 6px' }, Btn('Install Selected Features', { h: 30, cls: 'auto', onclick: async () => {
        const keys = Object.keys(winChecks).filter((k) => winChecks[k].checked);
        if (!keys.length) return setStatus('Select at least one Windows feature to install.');
        const names = S.win_features.filter((w) => keys.includes(w.key)).map((w) => w.name);
        if (!(await Modal.confirm('Install Windows Features', `Install ${keys.length} feature(s)?\n\n` + names.map((n) => '• ' + n).join('\n') + '\n\nThis can take a few minutes. Some features need a restart to finish.'))) return;
        setStatus(`Installing ${keys.length} Windows feature(s)…`); rpc('optimizer.install_win_features', { keys });
      } })), wfGrid,
      h('div', { class: 'row', style: 'background:var(--bg_input);border-radius:4px;margin:4px 10px 2px;padding:6px 10px;align-items:center' }, h('span', { class: 'f11 b tp', text: 'Legacy F8 Boot Recovery Menu' }), h('div', { class: 'grow' }), f8Sw),
      h('div', { class: 'row', style: 'background:var(--bg_card);border-radius:4px;margin:2px 10px 10px;padding:6px 10px;align-items:center' }, h('span', { class: 'f11 b tp', text: 'Registry Backup (Daily Task, 12:30am)' }), h('div', { class: 'grow' }),
        Btn('Enable', { variant: 'ghost', h: 26, w: 80, onclick: () => bg('modules.system.windows_features', 'enable_registry_backup_task') }))], 'col', { marginBottom: '8px' }));

    // tweak bar
    featureChecks = {};
    const setAll = (fn) => Object.entries(featureChecks).forEach(([k, s]) => s.set(fn(k), true));
    f.append(Card([h('div', { class: 'row', style: 'padding:10px 12px 4px;gap:8px' }, h('span', { class: 'f11 ts', text: 'System Tweaks:' }),
        Btn('Recommended', { h: 30, onclick: () => setAll((k) => (S.features.find((x) => x.key === k) || {}).recommended) }),
        Btn('Select All', { variant: 'ghost', h: 30, onclick: () => setAll(() => true) }), Btn('Deselect All', { variant: 'ghost', h: 30, onclick: () => setAll(() => false) })),
      h('div', { class: 'row', style: 'padding:0 12px 10px;gap:8px' }, Btn('Apply Selected', { variant: 'danger', h: 30, onclick: async () => {
          const keys = Object.keys(featureChecks).filter((k) => featureChecks[k].checked);
          if (!keys.length) return setStatus('Select at least one tweak to apply.');
          const names = keys.map((k) => (S.features.find((x) => x.key === k) || {}).name).filter(Boolean);
          if (!(await Modal.confirm('Apply Tweaks', `Apply ${keys.length} changes?\n\n` + names.slice(0, 8).map((n) => '• ' + n).join('\n') + (names.length > 8 ? '\n…and more' : '') + '\n\nA restore point will be created first.\nSome changes require a restart to take effect.'))) return;
          setStatus(`Applying ${keys.length} tweaks…`); rpc('optimizer.apply_features', { keys });
        } }),
        Btn('Create Restore Point', { variant: 'ghost', h: 30, cls: 'auto', onclick: () => bg('modules.debloat.operations', 'create_restore_point') }))], 'col', { marginBottom: '8px' }));

    // sections - compact simplified chips with full hover details
    const sev = { Critical: 'var(--error)', High: 'var(--warning)', Medium: 'var(--accent)', Low: 'var(--text_disabled)' };
    const excludeKeys = new Set([
      'xbox', 'game_mode', 'recall', 'copilot', 'telemetry', 'telemetry_tasks',
      'advertising', 'location', 'activity_history', 'onedrive', 'onedrive_remove',
      'widgets', 'phonelink', 'start_menu_bing_search', 'consumer_features', 'dark_mode'
    ]);
    const feats = S.features.filter((x) => {
      if (excludeKeys.has(x.key)) return false;
      if (S.is_win11 && x.windows10_only) return false;
      if (!S.is_win11 && x.windows11_only) return false;
      return true;
    });

    const section = (title, sub, items) => {
      if (!items.length) return;
      f.append(h('div', { class: 'f13 b c-acc', text: title, style: 'padding:10px 4px 2px' }));
      if (sub) f.append(h('div', { class: 'f10 ts', text: sub, style: 'padding:0 4px 6px' }));
      const g = h('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);padding:0 2px 4px;gap:4px' });
      items.forEach((ft, i) => {
        const sw = Switch({ checked: ft.recommended });
        sw.style.setProperty('--sw-knob', 'var(--text_primary)');
        featureChecks[ft.key] = sw;
        const c = h('div', {
          class: 'row',
          style: `background:var(${i % 2 === 0 ? '--bg_input' : '--bg_card'});border-radius:6px;padding:6px 10px;min-width:0;height:36px;align-items:center;gap:8px;cursor:pointer;border:1px solid ${ft.recommended ? 'var(--success)' : 'var(--border)'}`,
          onclick: (e) => { if (!e.target.closest('input')) sw.toggle(); }
        },
          sw,
          h('span', { class: 'f11 b tp grow ell', text: ft.name }),
          ft.recommended ? h('span', { class: 'f9 b c-ok', text: 'REC', style: 'background:#132b1d;border-radius:3px;padding:1px 4px;flex:none' }) : null,
          ft.severity && ft.severity !== 'Low' ? h('span', { class: 'f9 b', text: ft.severity, style: `color:${sev[ft.severity] || 'var(--text_secondary)'};flex:none` }) : null
        );
        tip(c, `${ft.name}\n\n${ft.desc}${ft.severity ? '\n\nSeverity: ' + ft.severity : ''}`);
        g.append(c);
      });
      f.append(g);
    };
    section('Essential Tweaks', '', feats.filter((x) => x.category === 'essential'));
    section('Advanced Tweaks — CAUTION', 'These go further than the essentials above — read each description before enabling.', feats.filter((x) => x.category === 'advanced'));
    section('Customize Preferences', 'Cosmetic/UX toggles — taskbar, logon screen, Start Menu, accessibility.', feats.filter((x) => x.category === 'preference'));
    return f;
  }

  function syncPower() {            // detect the ACTIVE plan on startup and on every visit
    if (!ultSw || !extSw) return;
    rpc('optimizer.power_state').then(([u, e]) => { ultSw.set(!!u, true); extSw.set(!!e, true); }).catch(() => {});
  }
  // Opens a Windows tool and, when it cannot open, says WHY (Group Policy / Local Security Policy are not in Windows Home).
  async function openConfigTool(name) {
    let r;
    try { r = await rpc('tools.open', { name }); } catch (e) { log('Error opening ' + name + ': ' + e.message); return; }
    if (r && r.ok) return;
    if (r && r.can_enable) {
      const yes = await Modal.confirm(name + ' is not available', r.message + '\n\nEnable it now? This takes a few minutes and the progress shows in the log below.');
      if (!yes) return;
      log('Enabling Group Policy components (Windows own packages)...');
      setStatus('Enabling Group Policy…');
      call(W, 'enable_group_policy', [], true).then(async () => {
        setStatus('');
        const again = await rpc('tools.open', { name: 'Group Policy' });
        if (again && again.ok) log('Group Policy Editor opened.');
      }).catch((e) => { setStatus(''); log('Error: ' + e.message); });
      return;
    }
    await notify(name, (r && r.message) || 'It could not be opened on this PC.');
  }
  // ── CONFIG TOOLS ──
  function buildConfig() {
    const f = h('div', { class: 'scroll', style: 'position:absolute;inset:0;padding-right:4px' });
    f.append(h('div', { class: 'f11 ts', text: 'Click any button to open the tool directly. Hover for a description.', style: 'margin-bottom:8px' }));
    let row;
    S.tools.forEach(([name, desc], i) => {
      if (i % 4 === 0) { row = h('div', { class: 'row', style: 'margin:3px 0' }); f.append(row); }
      const lname = name.toLowerCase();
      const isTm = lname.includes('task manager');
      const isCmd = name === 'Command Prompt', isPs = name === 'PowerShell', isStartup = name === 'Startup Apps', isPerf = name === 'Performance Options';
      const b = h('button', {
        class: 'btn f11',
        text: name,
        style: 'flex:1;width:auto;min-width:0;height:38px;margin:0 3px;background:var(--bg_card);border:1px solid var(--border);color:var(--text_primary)',
        onclick: () => {
          if (isTm) { window.dwut?.openTaskManager?.(); return; }
          if (isStartup) { window.dwut?.openTaskManager?.('startup'); return; }                 // our Task Manager, Startup section
          if (isPerf && window.dwut?.openPerfOptions) { window.dwut.openPerfOptions(); return; }          // DWUT's themed copy (+ "DWUT recommended")
          if (isCmd || isPs) { window.dwut?.openTerminal?.(isCmd ? 'cmd' : 'powershell'); return; }   // DWUT-skinned real shell (asks about admin first)
          openConfigTool(name);
        }
      });
      b.onmouseenter = () => { b.style.background = 'var(--bg_hover)'; }; b.onmouseleave = () => { b.style.background = 'var(--bg_card)'; };
      if (desc) tip(b, isTm ? 'Open the DWUT Task Manager' : isStartup ? 'Open the DWUT Task Manager on its Startup section' : isPerf ? 'Adjust the appearance and performance of Windows - same settings as the Windows dialog, in a DWUT window, with an extra "DWUT recommended" choice' : (isCmd || isPs) ? desc + ' - opens in a DWUT-themed window (real shell inside)' : desc);
      row.append(b);
    });
    return f;
  }

  // Update apps with winget: scan, let the user tick exactly which apps to include, then update only those.
  let appUpdBusy = false;
  async function updateAllApps() {
    if (appUpdBusy) return;
    appUpdBusy = true;
    try {
      setStatus('Checking for app updates…'); log('Scanning installed apps with winget…');
      let scan;
      try { scan = await rpc('updates.winget_scan'); } catch (e) { setStatus('winget scan failed'); log('Error: ' + e.message); return; }
      setStatus('');
      const known = (scan.known || []).map((a) => ({ ...a, unknown: false, checked: true }));
      const unk = (scan.unknown || []).map((a) => ({ ...a, unknown: true, checked: false }));
      if (!known.length && !unk.length) {
        log(scan.unknown_count ? `${scan.unknown_count} app(s) have versions winget cannot read - nothing else to update.` : 'All apps are up to date.');
        await notify('App updates', scan.unknown_count ? `Nothing to update.\n(${scan.unknown_count} app(s) have unknown versions that winget cannot check.)` : 'All your apps are up to date.');
        return;
      }
      const picked = await Modal.custom((close) => {
        const all = [...known, ...unk];
        const countLbl = h('span', { class: 'f11 ts' });
        const goBtn = Btn('Include selected', { w: 190, onclick: () => { const sel = all.filter((x) => x.checked); if (sel.length) close(sel); } });
        const boxes = [];
        const refresh = () => {
          const n = all.filter((x) => x.checked).length;
          countLbl.textContent = `${n} of ${all.length} selected`;
          goBtn.textContent = n ? `Include selected (${n})` : 'Include selected';
          goBtn.disabled = !n; goBtn.style.opacity = n ? '1' : '.45';
        };
        const rowFor = (a) => {
          const cb = h('input', { type: 'checkbox', style: 'width:16px;height:16px;flex:none;cursor:pointer;accent-color:var(--accent)' });
          cb.checked = a.checked;
          cb.addEventListener('change', () => { a.checked = cb.checked; refresh(); });
          boxes.push([a, cb]);
          return h('label', { class: 'row', style: 'gap:10px;align-items:center;padding:6px 10px;border-radius:6px;cursor:pointer;background:var(--bg_input);margin:2px 0' },
            cb,
            h('div', { class: 'col grow', style: 'min-width:0' },
              h('span', { class: 'f12 b tp ell', text: a.name || a.id }),
              h('span', { class: 'f10 td ell', text: a.id + (a.source ? ' · ' + a.source : '') })),
            h('span', { class: 'f11 ts', style: 'flex:none;white-space:nowrap', text: a.unknown ? 'version unknown' : `${a.version} → ${a.available}` }));
        };
        const setAll = (v, which) => { all.forEach((x) => { if (!which || which(x)) x.checked = v; }); boxes.forEach(([a, cb]) => { cb.checked = a.checked; }); refresh(); };
        const list = h('div', { class: 'scroll', style: 'max-height:340px;overflow:auto;padding-right:4px' },
          known.length ? h('div', { class: 'f10 b td', style: 'padding:2px 4px;letter-spacing:.5px', text: `UPDATES AVAILABLE (${known.length})` }) : null,
          ...known.map(rowFor),
          unk.length ? h('div', { class: 'f10 b', style: 'padding:10px 4px 2px;letter-spacing:.5px;color:var(--warning)', text: `UNKNOWN VERSION (${unk.length}) - OFF BY DEFAULT` }) : null,
          unk.length ? h('div', { class: 'f10 ts', style: 'padding:0 4px 4px', text: "winget can't read which version of these is installed. If included, winget reinstalls the latest version - usually harmless, but it can replace a version you chose on purpose." }) : null,
          ...unk.map(rowFor));
        refresh();
        return h('div', { class: 'modal', style: 'min-width:520px;max-width:620px' },
          h('h3', { class: 'b', text: 'Choose which apps to update' }),
          h('div', { class: 'body f12', style: 'padding-bottom:6px' },
            h('div', { class: 'row', style: 'gap:8px;align-items:center;margin-bottom:8px' },
              Btn('Select all', { variant: 'ghost', h: 26, w: 90, onclick: () => setAll(true) }),
              Btn('Select none', { variant: 'ghost', h: 26, w: 96, onclick: () => setAll(false) }),
              h('div', { class: 'grow' }), countLbl),
            list),
          h('div', { class: 'foot' }, Btn('Cancel', { variant: 'ghost', w: 90, onclick: () => close(null) }), goBtn));
      });
      if (!picked || !picked.length) { log('App update cancelled - nothing was changed.'); return; }
      log(`Updating ${picked.length} selected app(s): ${picked.map((a) => a.name || a.id).join(', ')}`);
      setStatus(`Updating ${picked.length} app(s)…`);
      call(W, 'update_selected_apps', [picked.map((a) => ({ id: a.id, name: a.name, source: a.source, unknown: !!a.unknown }))], true).catch((e) => log('Error: ' + e.message));
    } finally { appUpdBusy = false; }
  }
  // ── Windows Update: real search -> popup -> install ──
  let updBusy = false;
  async function checkWindowsUpdates() {
    if (updBusy) return;
    updBusy = true;
    setStatus('Checking Windows Update…');
    try {
      await call(W, 'start_update_search', [], false);
      let r = null;
      for (let i = 0; i < 200; i++) {                 // poll up to ~5 minutes
        await new Promise((res) => setTimeout(res, 1500));
        const st = await call(W, 'get_update_search', [], false);
        if (st.state === 'done') { r = st.result; break; }
      }
      if (!r) { log('Timed out waiting for Windows Update.'); await fail('Windows Update', 'Windows Update did not answer in time. Try again.'); return; }
      if (!r.ok) { await fail('Update check failed', r.error || 'Unknown error.'); return; }
      if (!r.updates.length) { await notify('Windows Update', "You're up to date. No updates are available right now."); return; }
      const ups = r.updates;
      const first = ups[0];
      const totalMb = ups.reduce((a, u) => a + (u.mb || 0), 0);
      const yes = await Modal.custom((close) => h('div', { class: 'modal', style: 'min-width:420px;max-width:520px' },
        h('h3', { class: 'b', text: ups.length === 1 ? 'Update found' : ups.length + ' updates found' }),
        h('div', { class: 'body f12' },
          h('div', { class: 'b tp', style: 'margin-bottom:6px', text: first.title }),
          ups.slice(1, 5).map((u) => h('div', { class: 'f11 ts', style: 'padding:1px 0', text: '• ' + u.title })),
          ups.length > 5 ? h('div', { class: 'f11 td', text: '+ ' + (ups.length - 5) + ' more' }) : null,
          h('div', { class: 'f11 td', style: 'margin-top:8px', text: 'Download size: about ' + totalMb + ' MB' + (ups.some((u) => u.reboot) ? '  ·  a restart may be required' : '') }),
          h('div', { class: 'f12', style: 'margin-top:10px', text: 'Would you like to install it now?' })),
        h('div', { class: 'col', style: 'gap:8px;padding:0 16px 16px' },
          Btn('Yes, install now', { variant: 'primary', h: 34, onclick: () => close(true) }),
          Btn('Skip for now', { variant: 'ghost', h: 34, onclick: () => close(false) }))));
      if (yes) {
        log('Installing updates…');
        setStatus('Installing Windows updates…');
        call(W, 'install_windows_updates', [ups.map((u) => u.id)], true).catch((e) => log('Error: ' + e.message));
      } else {
        log('Update skipped for now.');
      }
    } catch (e) {
      log('Error: ' + e.message);
    } finally {
      updBusy = false;
      setStatus('');
    }
  }
  // ── UPDATES ──
  function buildUpdates() {
    const f = h('div', { class: 'scroll', style: 'position:absolute;inset:0;padding-right:4px' });
    [['Check for Windows Updates', 'Looks for pending Windows updates and offers to install them', '~30-90 sec', checkWindowsUpdates, 'primary'],
     ['Update Apps (WinGet)', 'Scans for app updates, then you tick exactly which apps to include and press Include selected', '1–30 min', updateAllApps, 'ghost'],
     ['Open Windows Update Settings', 'Opens the Windows Update settings page', '—', () => call(W, 'launch_tool', ['Windows Update']), 'ghost'],
     ['Repair Windows Update', 'Stops WU services, clears download cache, restarts them', '~2 min', () => confirmRun('Repair Windows Update service?\nClears the download cache and restarts WU services.', () => bg(W, 'repair_windows_update')), 'ghost']]
      .forEach((r) => f.append(actionRow(...r)));
    return f;
  }

  const builders = { Repairs: buildRepairs, Cleanup: buildCleanup, Tweaks: buildTweaks, 'Config Tools': buildConfig, Updates: buildUpdates };
  function switchTab(name) {
    for (const [n, t] of Object.entries(tabs)) {
      const active = n === name;
      t.btn.classList.toggle('active', active);
      if (t.frame) t.frame.style.display = active ? '' : 'none';
    }
    const t = tabs[name];
    if (!t.frame) { t.frame = builders[name](); content.append(t.frame); }
    t.frame.style.display = '';
  }
  let S = null;
  const tabBar = h('div', { class: 'row', style: 'padding:0 20px' });
  for (const n of Object.keys(builders)) {
    const btn = Btn(n, { variant: 'plain', cls: 'tab f12', onclick: () => switchTab(n) });
    tabs[n] = { btn, frame: null }; tabBar.append(h('span', { style: 'margin:0 2px' }, btn));
  }
  const outCard = Card([h('div', { class: 'row', style: 'padding:8px 12px 4px' }, h('span', { class: 'f11 b ts', text: 'Output' }), h('div', { class: 'grow' }),
    Btn('Clear', { variant: 'plain', h: 22, w: 44, f: 10, style: { color: 'var(--text_disabled)', minWidth: '44px', borderRadius: '4px' }, onclick: () => out.clear() })),
    (() => { out.style.margin = '0 10px 10px'; return out; })()], 'col', { margin: '0 20px 8px', flex: 'none' });

  // events
  on(Events_REPAIR_PROGRESS(), log); on('storage.cleanup_progress', log);
  function Events_REPAIR_PROGRESS() { return 'repair.progress'; }
  on('repair.done', (r) => { if (!r) return; const m = ` ${r.tool} — ${r.success ? 'success' : 'completed with errors'} (${Number(r.duration_s).toFixed(0)}s)`; log(m); setStatus(m); });
  on('storage.cleanup_done', (r) => { if (!r) return; const mb = r.mb_freed != null ? r.mb_freed : (r.total_bytes_freed || 0) / 1048576; log(` Cleanup done — ${r.files_deleted} items, ${mb.toFixed(1)} MB freed`); });

  FX.rail(tabBar, { Repairs: 'SFC · DISM · network & update repair', Cleanup: 'Temp files · update cache · DNS', Tweaks: 'Power plans · features · services', 'Config Tools': 'Windows tools launcher', Updates: 'Windows Update control' });
  outCard.style.margin = '0';
  const el = h('div', { class: 'col', style: 'flex:1;min-height:0' },
    h('div', { class: 'title-row' }, h('h1', { text: 'System Optimizer & Windows Utility' }), h('div', { class: 'grow' }), status),
    h('div', { class: 'rail-body' }, tabBar, h('div', { class: 'rail-main' }, h('div', { style: 'flex:1;min-height:0;display:flex;flex-direction:column' }, content), outCard)));
  rpc('optimizer.static').then((s) => { S = s; switchTab('Repairs'); }).catch((e) => log('Failed to load: ' + e.message));
  return { el, onShow() { syncPower(); } };
});
