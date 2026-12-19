// Copyright Â© 2026 Darko / Darko.Dev
'use strict';
/* DWUT animation engine.  Adds motion only: it never changes what a page does.
   1. Page open: the slime throws the cards and buttons onto the new page, header / divider / tabs slide in, cards rise in one after another, and the slime hops from the dock to the page title.
   2. Stage: the game-style loading screen for long actions (Game Booster, Debloat, Privacy, VPN ...).  The slime hops from task to task and number chips
      pop up around it.  It is driven by the SAME progress events the pages already receive, so every step shown is a real step the backend reported.
      It can always be hidden (button / Esc) and the action carries on.
   3. Interaction: cards follow the pointer with a light + small cards tilt, buttons flash where you press them, the mascot watches your mouse.
   Everything follows the selected theme AND your Personalization (gradient / image / video backgrounds, particles, click effects stay in charge:
   overlays here are see-through, and "Button click animation: None" turns the extra press effects off).  Honors the Windows "reduce motion" setting. */
(function () {
  const reduced = () => document.documentElement.dataset.reduceMotion === '1';      // DWUT's own setting (Settings > Dashboard), NOT the Windows flag: with Windows animations off every animation used to be killed
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const clickAnimOn = () => (document.documentElement.dataset.clickAnim || 'glitch') !== 'none';
  // Tracks cards currently mid-WAAPI-throw (clone in fxk layer) so they aren't picked up by a rapid second nav
  const throwing = new WeakSet();

  // â”€â”€ 1. page open â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // THROW_SEL: every meaningful visible element on a DWUT page — thrown one-by-one by the slime
  const THROW_SEL = '.card, .frame-card, .nm-tile, .vp-opt, h1, h2, h3, h4, .title-row, .page-title, .page-head, .tabs, .tab-bar, .divider, hr, section, article, .pane, .panel, .section, .group, .vendor-h, .section-h, .cat-h, .group-h, .stat-block, .info-block, .opt-block, .act-row, .btn-row, .opt-row, .ctrl-row, .tool-row, .feat-row, .disk-row, .nm-grid, .hub-grid, .rail, .list-row, .item-row, .entry-row';
  const CARD_SEL = '.card, .frame-card, .nm-tile, .vp-opt';  // kept for compat refs
  function enter(page, from) {
    if (!page) return from ? [] : 0;
    const vh = window.innerHeight || 800, vw = window.innerWidth || 1200;
    // free: not already mid-throw (WAAPI clone in flight), not mid-rise (CSS), not settled, visible, not inside stage/modal
    const free = (c) => !throwing.has(c) && !c.classList.contains('fx-in') && !c.classList.contains('fx-in-done') && c.getClientRects().length && !c.closest('.fxs') && !c.closest('.hl-ov') && !c.closest('#modal-host');
    const inView = (r) => r.width > 18 && r.height > 8 && r.top < vh * 1.1 && r.bottom > 0;

    // Collect every matching element visible on the page
    const raw = [...page.querySelectorAll(THROW_SEL)].filter(c => {
      if (!free(c)) return false;
      return inView(c.getBoundingClientRect());
    });
    const rawSet = new Set(raw);
    // Also grab direct children of .page not caught by THROW_SEL (defensive: catches custom wrappers)
    const directKids = from ? [...page.children].filter(c => {
      if (!free(c) || rawSet.has(c)) return false;
      const r = c.getBoundingClientRect();
      return r.width > 24 && r.height > 12 && r.top < vh * 1.1 && r.bottom > 0;
    }) : [];

    // Outermost filter: keep only elements whose ancestor is NOT also in the throw set
    // (avoids throwing a card AND its parent container separately)
    const allRaw = [...raw, ...directKids];
    const allSet = new Set(allRaw);
    const list = allRaw.filter(c => {
      let p = c.parentElement;
      while (p && p !== page) { if (allSet.has(p)) return false; p = p.parentElement; }
      return true;
    }).map(c => ({ c, r: c.getBoundingClientRect() }))
      .sort((a, b) => (Math.round(a.r.top / 40) - Math.round(b.r.top / 40)) || (a.r.left - b.r.left));

    if (from) {
      // Throw mode — build the item list for slimeThrow() to animate as WAAPI clones in the fxk overlay.
      // WAAPI is completely immune to the CSS "reduce-motion: .01ms !important" kill rule, so this works
      // whether reduce-motion is on or off.  The actual cards are hidden while their clones are flying;
      // slimeThrow() reveals them once the clone lands.
      const items = [];
      for (const { c, r } of list) {
        if (items.length >= 30) break;
        const dx = Math.max(-900, Math.min(900, from.x - (r.left + r.width / 2)));
        const dy = Math.max(-900, Math.min(900, from.y - (r.top + r.height / 2)));
        const rot = (items.length % 2 ? 1 : -1) * (8 + (items.length % 4) * 4);
        const delay = items.length * 55;          // 55ms stagger — one-by-one, visible even with few items
        throwing.add(c);                          // prevents double-pickup on very fast navigation
        items.push({ c, r, dx, dy, rot, delay });
      }
      return items;
    }

    // Normal enter (no slime, e.g. first load): CSS fx-in — skip under reduce-motion (those are the sickness-causing ones)
    if (reduced()) return 0;
    let i = 0;
    for (const { c, r } of list) {
      if (i >= 22) break;
      const cx = (r.left + r.width / 2) / vw - 0.5;
      c.style.setProperty('--fx-dx', (cx < -0.12 ? -60 : cx > 0.12 ? 60 : 0) + 'px'); c.style.setProperty('--fx-dy', '50px'); c.style.setProperty('--fx-rot', (cx < -0.15 ? -2 : cx > 0.15 ? 2 : 0) + 'deg');
      c.style.animationDelay = Math.min(i * 45, 600) + 'ms';
      c.classList.add('fx-in');
      i++;
      c.addEventListener('animationend', function done(e) {
        if (e.target !== c) return;
        c.classList.remove('fx-in'); c.classList.add('fx-in-done');
        c.style.animationDelay = '';
        c.style.removeProperty('--fx-dx'); c.style.removeProperty('--fx-dy'); c.style.removeProperty('--fx-rot');
        c.removeEventListener('animationend', done);
        setTimeout(() => c.classList.remove('fx-in-done'), 1200);          // so it can animate again on the next page switch
      });
    }
    return i;
  }


  // -- 1b. the page change: the slime (the same creature as on the dashboard) throws the cards and buttons onto the new page ------------------
  let lastActive = null, kirby = null;
  // Snapshot of the CURRENTLY active page's visible card rects â€” captured while the page is live
  // so we have valid positions for the vacuum-absorb phase on the NEXT navigation.
  let activeSnapshot = [];
  const snapActive = () => {
    if (!lastActive) { activeSnapshot = []; return; }
    const vh = window.innerHeight || 800;
    try {
      // Snapshot EVERY visible throw-able element — mirrors THROW_SEL in enter() so vacuum absorbs the same set
      const raw = [...lastActive.querySelectorAll(THROW_SEL)]
        .filter(c => !throwing.has(c) && c.getClientRects().length && !c.closest('.fxs'))
        .map(c => ({ c, r: c.getBoundingClientRect() }))
        .filter(x => x.r.top < vh * 1.1 && x.r.bottom > 0 && x.r.width > 18 && x.r.height > 8);
      // Include direct children not in THROW_SEL
      const rawSet = new Set(raw.map(x => x.c));
      const directSnap = [...lastActive.children]
        .filter(c => !throwing.has(c) && !rawSet.has(c) && c.getClientRects().length)
        .map(c => ({ c, r: c.getBoundingClientRect() }))
        .filter(x => x.r.width > 24 && x.r.height > 12 && x.r.top < vh * 1.1 && x.r.bottom > 0);
      const combined = [...raw, ...directSnap];
      const combinedSet = new Set(combined.map(x => x.c));
      // Outermost filter — same logic as enter() so we absorb the same elements we threw
      activeSnapshot = combined.filter(x => {
        let p = x.c.parentElement;
        while (p && p !== lastActive) { if (combinedSet.has(p)) return false; p = p.parentElement; }
        return true;
      }).slice(0, 20);
    } catch { activeSnapshot = []; }
  };
  function kirbyAbort() {
    if (!kirby) return;
    const k = kirby; kirby = null;
    k.timers.forEach(clearTimeout);
    // Restore any real cards that were hidden while their clones were in-flight
    if (k.items) k.items.forEach(({ c }) => { c.style.removeProperty('opacity'); throwing.delete(c); });
    try { k.S.destroy(); } catch { /* already gone */ }
    k.layer.remove();
  }
  function slimeThrow(content, cr, from, items, outSnap) {
    kirbyAbort();
    if (!window.Slime || !items || !items.length) return;   // no bail on reduced() - the throw IS what the user wants
    const layer = el('div', 'fxk'), S = Slime.create({ size: 136 });
    layer.append(S.el); content.append(layer);
    // Use actual layer rect AFTER appending for correct coordinate mapping (avoids CSS context mismatch)
    const fxRect = layer.getBoundingClientRect();
    const sx = from.x - fxRect.left, sy = from.y - fxRect.top;   // slime centre in layer-relative coords
    S.el.classList.add('fxk-slime'); S.el.style.left = sx + 'px'; S.el.style.top = sy + 'px';
    const T = [], n = items.length;
    const absorb = (outSnap && outSnap.length) ? outSnap.slice(0, 18) : [];
    const absorbN = absorb.length;

    // -- Phase 0: VACUUM -- slime appears small; old-page element clones fly in one-by-one -----------
    // Positions come from activeSnapshot captured while the old page was live, so they are always valid.
    // Clones live in the fxk overlay (z-index 48) so they are visible regardless of page overflow.
    S.el.animate([
      { transform: 'translate(-50%,-50%) scale(0)',    opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(0.46)', opacity: 1 }
    ], { duration: 110, easing: 'cubic-bezier(.2,.9,.3,1.3)', fill: 'both' });

    for (let i = 0; i < absorbN; i++) {
      const { c, r } = absorb[i];
      const aLeft = (r.left - fxRect.left).toFixed(1);
      const aTop  = (r.top  - fxRect.top ).toFixed(1);
      const toDx  = sx - (r.left - fxRect.left + r.width  / 2);   // card centre -> slime centre (layer coords)
      const toDy  = sy - (r.top  - fxRect.top  + r.height / 2);
      const aRot  = (i % 2 ? 1 : -1) * (10 + (i % 3) * 5);
      const aClone = c.cloneNode(true);
      aClone.style.cssText = 'position:absolute;left:' + aLeft + 'px;top:' + aTop + 'px;width:' + r.width.toFixed(1) + 'px;height:' + r.height.toFixed(1) + 'px;margin:0 !important;pointer-events:none;box-sizing:border-box;transform-origin:center center;z-index:47';
      layer.append(aClone);
      aClone.animate([
        { opacity: 0.92, transform: 'none',                                                                                                            easing: 'cubic-bezier(.4,0,.9,.65)', offset: 0    },
        { opacity: 0.55, transform: 'translate(' + (toDx*.54).toFixed(1) + 'px,' + (toDy*.54).toFixed(1) + 'px) rotate(' + aRot + 'deg) scale(.52)', easing: 'cubic-bezier(.4,0,1,.5)',   offset: 0.64 },
        { opacity: 0,    transform: 'translate(' + toDx.toFixed(1) + 'px,' + toDy.toFixed(1) + 'px) rotate(' + (aRot*1.7).toFixed(1) + 'deg) scale(0.01)',                                 offset: 1    }
      ], { duration: 370, delay: i * 32, fill: 'both' });
      T.push(setTimeout(function(ii){ return function(){ S.kick(ii % 2 ? 2.4 : -2.2); }; }(i), i * 32 + 230));
    }

    // -- Phase 1: INHALE -- slime swells massively after devouring the old page -----------------------
    const inhaleAt = absorbN > 0 ? Math.max(absorbN * 32 + 180, 200) : 80;
    T.push(setTimeout(function() {
      S.el.animate([
        { transform: 'translate(-50%,-50%) scale(.46)',  opacity: 1 },
        { transform: 'translate(-50%,-50%) scale(2.2)',  opacity: 1, offset: 0.27 },
        { transform: 'translate(-50%,-50%) scale(.68)',  opacity: 1, offset: 0.53 },
        { transform: 'translate(-50%,-50%) scale(1.38)', opacity: 1, offset: 0.75 },
        { transform: 'translate(-50%,-50%) scale(1.0)',  opacity: 1 }
      ], { duration: 400, easing: 'cubic-bezier(.15,.9,.25,1)', fill: 'both' });
    }, inhaleAt));

    // -- Phase 2: FOUNTAIN THROW -- elements arc UPWARD out of the slime, fall into their final spots --
    // Trajectory: start tiny AT the slime -> rise to a peak ABOVE the slime -> fall down to landing spot.
    // Formula: peak Y transform = (dy - LAUNCH_UP) where dy = slime.y - element.y (positive = element below slime).
    // This means the peak is always LAUNCH_UP px above the slime in viewport space, giving a consistent
    // fountain shape regardless of how far the element is from the slime.
    const LAUNCH_UP = 90;   // px above the slime viewport position that every element peaks at
    const throwBase = inhaleAt + 320;
    for (let i = 0; i < n; i++) {
      const itemI = items[i];
      const dx = itemI.dx, dy = itemI.dy, rot = itemI.rot, c = itemI.c, r = itemI.r;
      // Peak is (dy - LAUNCH_UP) px above element — always above slime since dy - LAUNCH_UP < dy always
      const peakY = (dy - LAUNCH_UP).toFixed(1);
      const peakX = (dx * 0.10).toFixed(1);
      const clone = c.cloneNode(true);
      clone.style.cssText = 'position:absolute;left:' + (r.left - fxRect.left).toFixed(1) + 'px;top:' + (r.top - fxRect.top).toFixed(1) + 'px;width:' + r.width.toFixed(1) + 'px;height:' + r.height.toFixed(1) + 'px;margin:0 !important;pointer-events:none;box-sizing:border-box;transform-origin:center center;z-index:48;opacity:0';
      layer.append(clone);
      c.style.setProperty('opacity', '0', 'important');

      const totalDelay = throwBase + itemI.delay;
      const anim = clone.animate([
        // t=0: tiny blob at slime position, spinning fast
        { opacity: 0,   transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + rot + 'deg) scale(0.05)',
          easing: 'cubic-bezier(.2,0,.4,.8)', offset: 0 },
        // t=0.30: FOUNTAIN PEAK — always above the slime (peakY = dy - LAUNCH_UP), mostly horizontal motion done
        { opacity: 1,   transform: 'translate(' + peakX + 'px,' + peakY + 'px) rotate(' + (rot*0.40).toFixed(1) + 'deg) scale(0.90)',
          easing: 'cubic-bezier(.2,0,.3,1.08)', offset: 0.30 },
        // t=0.68: descending, almost at landing spot, slight overshoot for spring feel
        { opacity: 1,   transform: 'translate(' + (dx*0.01).toFixed(1) + 'px,-18px) rotate(' + (rot*0.06).toFixed(1) + 'deg) scale(1.07)',
          easing: 'cubic-bezier(.35,0,.25,1.3)', offset: 0.68 },
        // t=0.87: tiny bounce above final spot
        { opacity: 1,   transform: 'translate(0px,6px) rotate(' + (-rot*0.02).toFixed(1) + 'deg) scale(1.03)',
          easing: 'ease-in-out', offset: 0.87 },
        // t=1: settled in place
        { opacity: 1,   transform: 'none', offset: 1 }
      ], { duration: 860, delay: totalDelay, fill: 'both' });

      const revealC = c, revealCl = clone;
      const reveal = function() { revealC.style.removeProperty('opacity'); revealCl.remove(); throwing.delete(revealC); };
      anim.onfinish = reveal;
      anim.oncancel = reveal;
    }

    // -- Phase 2b: KICKS -- one squash/stretch per thrown element, synced to each departure --------------
    for (let i = 0; i < Math.min(n, 22); i++) {
      T.push(setTimeout(function(ii){ return function(){ S.kick(ii % 2 ? -5.8 : 6.2); }; }(i), throwBase + items[i].delay));
    }

    // -- Phase 3: DEFLATE -- slime shrinks; layer removed the instant it disappears -------------------
    const lastThrow = throwBase + (items[Math.min(n - 1, 29)].delay || 0);
    const exitAt   = lastThrow + 480;
    T.push(setTimeout(function() {
      const exitAnim = S.el.animate([
        { transform: 'translate(-50%,-50%) scale(1)',    opacity: 1 },
        { transform: 'translate(-50%,-62%) scale(0.14)', opacity: 0 }
      ], { duration: 260, easing: 'ease-in', fill: 'forwards' });
      exitAnim.onfinish = kirbyAbort;   // layer removed the moment slime disappears -- no lingering
    }, exitAt));
    T.push(setTimeout(function() {   // safety: guarantee cleanup even if WAAPI finish never fires
      items.forEach(function(it) { it.c.style.removeProperty('opacity'); throwing.delete(it.c); });
      kirbyAbort();
    }, exitAt + 440));

    kirby = { S, layer, timers: T, items };
  }

  function open(page, force) {
    if (!page) return;
    if (!force && document.getElementById('splash')) return;                    // the splash is up: Shell calls open(page, true) once it is gone
    const content = document.getElementById('content');
    const nav = !force && !!content && !!lastActive && lastActive !== page;
    const outSnap = nav ? activeSnapshot.slice() : [];   // snapshot of OLD page cards for the vacuum-absorb phase
    lastActive = page;
    let from, cr;
    if (nav) { cr = content.getBoundingClientRect(); from = { x: cr.left + cr.width / 2, y: cr.top + Math.min(150, cr.height * 0.2) }; }
    const thrown = enter(page, from);
    // Under reduce-motion: still run the slime throw (user explicitly wants it), but skip the fx-open CSS sweep
    if (!reduced()) {
      page.classList.remove('fx-open'); void page.offsetWidth; page.classList.add('fx-open');
      setTimeout(() => page.classList.remove('fx-open'), 1100);
    }
    // thrown is an array of items when nav is active (slime-throw mode); a count otherwise
    if (from && Array.isArray(thrown) && thrown.length) { try { slimeThrow(content, cr, from, thrown, outSnap); } catch (e) { kirbyAbort(); console.error('page transition', e); } }
    if (window.Mascot) Mascot.onNav();
    // Snapshot the newly active page once rendered — used as the vacuum source for the NEXT navigation
    setTimeout(snapActive, 950);
  }

  function boot() {
    const content = document.getElementById('content');
    if (!content) return;
    new MutationObserver((muts) => {
      for (const m of muts) {
        const t = m.target;
        if (t.classList && t.classList.contains('page') && t.classList.contains('active') && m.oldValue !== null && !/\bactive\b/.test(m.oldValue)) {
          open(t);
          // Snap newly visible page after 2 rAFs (guaranteed rendered) — makes vacuum reliable on rapid nav
          requestAnimationFrame(() => requestAnimationFrame(snapActive));
        }
      }
    }).observe(content, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    document.addEventListener('click', (e) => {
      if (!e.target.closest || !e.target.closest('.tab')) return;
      // Only animate on top-level nav tab clicks (inside #dock). Sub-tab clicks within a page cause a whole-page re-flash - skip them.
      if (!e.target.closest('#dock')) return;
      const page = e.target.closest('.page'); setTimeout(() => enter(page), 60);
    }, true);
    pointerFx();
    // ambient life: every few seconds one visible card gets a light sweep, like a console idling
    setInterval(() => {
      if (reduced() || document.visibilityState !== 'visible' || document.documentElement.classList.contains('idle') || stage.cur) return;
      const cs = [...document.querySelectorAll('.page.active .card')].filter((c) => { const r = c.getBoundingClientRect(); return r.width > 80 && r.top < innerHeight && r.bottom > 80; });
      if (!cs.length) return; const c = cs[Math.floor(Math.random() * cs.length)];
      c.classList.remove('fx-ping'); void c.offsetWidth; c.classList.add('fx-ping'); setTimeout(() => c.classList.remove('fx-ping'), 1300);
    }, 3600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  // â”€â”€ 2. pointer / press effects â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  function pointerFx() {
    let hov = null, raf = 0, ev = null;
    const reset = (c) => { c.classList.remove('fx-tilt'); c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); c.style.removeProperty('--mx'); c.style.removeProperty('--my'); };
    // a card that holds buttons / inputs never tilts: tilting moves the controls under the pointer, which made them flicker at their edges
    const ctlCache = new WeakMap();
    const hasCtl = (c) => { let v = ctlCache.get(c); if (v === undefined) { v = !!c.querySelector('button,.btn,input,select,textarea,a,[role="button"],.sw,.cb'); ctlCache.set(c, v); } return v; };
    function frame() {
      raf = 0; if (!ev) return;
      const t = ev.target, c = t && t.closest ? t.closest('.card') : null;
      if (hov && hov !== c) { reset(hov); hov = null; }
      if (c && !c.closest('.fxs') && !c.closest('#modal-host')) {
        const r = c.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
        c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px');
        if (!reduced() && r.width <= 400 && r.height <= 260 && r.width > 60 && !hasCtl(c)) {
          c.classList.add('fx-tilt');
          c.style.setProperty('--ry', (((x / r.width) - 0.5) * 9).toFixed(2) + 'deg'); c.style.setProperty('--rx', ((0.5 - (y / r.height)) * 7).toFixed(2) + 'deg');
        }
        hov = c;
      }
    }
    document.addEventListener('pointermove', (e) => { ev = e; if (!raf) raf = requestAnimationFrame(frame); }, { passive: true });
    document.addEventListener('pointerleave', () => { if (hov) { reset(hov); hov = null; } }, true);
    document.addEventListener('pointerdown', (e) => {
      const b = e.target.closest && e.target.closest('.btn:not(:disabled)');
      if (!b || e.button > 0) return;
      if (clickAnimOn() && !reduced()) {
        const r = b.getBoundingClientRect(); b.style.setProperty('--bx', (e.clientX - r.left) + 'px'); b.style.setProperty('--by', (e.clientY - r.top) + 'px');
        b.classList.remove('fx-flash'); void b.offsetWidth; b.classList.add('fx-flash'); setTimeout(() => b.classList.remove('fx-flash'), 560);
        if (window.Mascot) Mascot.react('press');
      }
    }, true);
  }


  // â”€â”€ category rail: a page's tab strip becomes a column of HUD tiles (same look as the Dashboard hub) â”€â”€â”€â”€â”€â”€â”€â”€â”€
  function rail(bar, descs) {
    if (!bar) return bar;
    bar.className = 'rail'; bar.style.cssText = '';
    [...bar.querySelectorAll('.btn')].forEach((btn, i) => {
      const name = btn.textContent.trim(); btn.textContent = '';
      btn.classList.add('hub-tile'); btn.style.setProperty('--i', String(i));
      const n = el('i', 'ht-n', String(i + 1).padStart(2, '0')), t = el('span', 'ht-t'), b = el('b', null, name), sm = el('small', null, (descs && descs[name]) || '');
      t.append(b, sm); btn.append(n, t, el('i', 'ht-arrow'));
    });
    return bar;
  }

  // â”€â”€ 4. stage â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const stage = { cur: null };

  function begin(opts) {
    opts = opts || {};
    if (stage.cur) stage.cur.close(true);
    const host = opts.host || (window.Nav && Nav.pages && Nav.pages[Nav.current] && Nav.pages[Nav.current].root) || document.getElementById('content');
    if (!host) return noop();
    const big = el('div', 'big', opts.title || 'Working'), now = el('div', 'now', opts.now || 'Startingâ€¦');
    const bar = el('div', 'pbar'), fill = el('i'); bar.append(fill);
    const num = el('span', 'pbnum', ''); const pb = el('div', 'pb'); pb.append(bar, num);
    const lane = el('div', 'lane'), list = el('div', 'list'), arena = el('div', 'arena'); arena.append(lane, list);
    const hide = el('button', 'btn btn-ghost auto', 'Hide'); hide.style.cssText = 'height:28px;width:auto;min-width:0;padding:0 18px';
    const foot = el('div', 'foot'); foot.append(hide);
    const ctr = el('div', 'ctr'); ctr.append(el('div', 'eyebrow', opts.eyebrow || 'DWUT'), big, arena, now, pb, foot);
    const ov = el('div', 'fxs'); ov.append(el('i', 'hud tl'), el('i', 'hud tr'), el('i', 'hud bl'), el('i', 'hud br'), ctr); host.append(ov);

    const S = { kind: opts.kind || '', t0: Date.now(), items: [], queue: [], timer: null, n: 0, running: null, finished: false, closed: false, f: null, lastText: '', lastEvt: Date.now() };
    const LANE = 115;
    const rider = window.Slime ? Slime.rider(arena, {
      size: 104, bounce: true,
      anchor: (r, hr) => ({ x: LANE, y: r.top - hr.top + r.height / 2 + 24, sc: 0.78 }),
      home: () => { const h = arena.getBoundingClientRect(); return { x: LANE, y: Math.max(90, h.height / 2 + 42), sc: S.finished ? 1.02 : 0.95 }; },
      onLand: (t) => { if (t && t.classList) { t.classList.add('land'); setTimeout(() => t.classList.remove('land'), 260); } },
    }) : null;
    const onKey = (e) => { if (e.key === 'Escape') S.close(false); };
    document.addEventListener('keydown', onKey);
    hide.onclick = () => S.close(false);
    const safety = setTimeout(() => S.close(false), 15 * 60 * 1000);
    const watch = setInterval(() => {                                   // a quiet backend is not a frozen app: say so, and make leaving obvious
      if (S.closed || S.finished) return;
      if (Date.now() - S.lastEvt > 20000) now.textContent = 'Still workingâ€¦ this one can take a while. Press Hide to keep using DWUT meanwhile.';
    }, 2000);

    const label = () => (S.f != null ? Math.round(S.f * 100) + '%' : (S.n ? '#' + S.n : ''));
    function show(text) {
      if (S.running) { S.running.classList.remove('run'); S.running.classList.add('ok'); S.running.lastChild.textContent = 'done'; }
      const it = el('div', 'it run'); it.append(el('span', 'dot'), el('span', 't', text), el('span', 's', 'working'));
      it.title = text; list.append(it); S.running = it; S.n++; now.textContent = text; num.textContent = label();
      while (list.children.length > 40) list.removeChild(list.firstChild);
      const over = list.scrollHeight > list.clientHeight + 2; list.classList.toggle('ovf', over);
      if (over) list.scrollTo({ top: list.scrollHeight, behavior: reduced() ? 'auto' : 'smooth' });
      if (rider) rider.hopTo(it, () => { if (!S.closed) rider.chip(label()); });
    }
    let pendingHop = false;  // true while the slime is mid-hop; next pump() call waits for landing
    function pump() {
      if (S.closed) return;
      if (S.queue.length) {
        const doShow = () => { show(S.queue.shift()); };
        // If slime is already hopping, wait until it lands before starting the next task
        if (rider && rider.hopping && rider.hopping() && !pendingHop) {
          pendingHop = true;
          // Poll until not hopping, then flush
          const wait = () => {
            if (S.closed) return;
            if (!rider.hopping()) { pendingHop = false; doShow(); S.timer = setTimeout(pump, reduced() ? 0 : 350); }
            else S.timer = setTimeout(wait, 40);
          };
          S.timer = setTimeout(wait, 60);
        } else {
          pendingHop = false;
          doShow();
          // Spacing: fast when many steps but NEVER faster than the hop animation (min 280ms)
          const gap = S.queue.length > 8 ? 180 : S.queue.length > 3 ? 300 : 420;
          S.timer = setTimeout(pump, reduced() ? 0 : gap);
        }
      } else { S.timer = null; if (S.finished) wrap(); }
    }
    function wrap() {
      if (S.closed) return;
      if (S.running) { S.running.classList.remove('run'); S.running.classList.add(S.failed ? 'bad' : 'ok'); S.running.lastChild.textContent = S.failed ? 'failed' : 'done'; }
      fill.style.width = '100%'; num.textContent = S.failed ? '!' : '100%';
      ov.classList.add('fin'); big.textContent = S.failed ? (opts.failTitle || 'Stopped') : (opts.doneTitle || 'Complete'); now.textContent = S.note || '';
      if (rider) { if (S.failed) { rider.shake(); rider.chip('!', 'bad'); } else rider.celebrate(() => rider.chip('100%')); }
      const wait = Math.max(0, 1500 - (Date.now() - S.t0)) + (S.failed ? 1800 : 1500);
      setTimeout(() => S.close(false), reduced() ? 50 : wait);
    }
    S.step = (text) => { text = String(text || '').trim(); if (!text || S.closed || S.finished) return; S.lastEvt = Date.now(); if (text === S.lastText) return; S.lastText = text; S.queue.push(text); if (!S.timer) pump(); };
    S.progress = (f) => {
      if (S.closed || typeof f !== 'number' || isNaN(f)) return; f = Math.max(0, Math.min(1, f)); S.f = f; S.lastEvt = Date.now();
      fill.style.width = (f * 100) + '%'; num.textContent = label();
    };
    S.finish = (note) => { if (S.closed || S.finished) return; S.finished = true; S.note = note || ''; if (!S.timer) pump(); };
    S.fail = (msg) => { if (S.closed || S.finished) return; S.finished = true; S.failed = true; S.note = msg || ''; if (!S.timer) pump(); };
    S.close = (now_) => {
      if (S.closed) return; S.closed = true; clearTimeout(S.timer); clearTimeout(safety); clearInterval(watch); document.removeEventListener('keydown', onKey);
      if (stage.cur === S) stage.cur = null;
      const done = () => { if (rider) rider.destroy(); ov.remove(); };
      if (now_ || reduced()) done(); else { ov.classList.add('out'); setTimeout(done, 600); }
    };
    stage.cur = S;
    if (opts.first) S.step(opts.first);
    return S;
  }
  const noop = () => ({ step() {}, progress() {}, finish() {}, fail() {}, close() {} });
  const live = (kind) => (stage.cur && stage.cur.kind === kind ? stage.cur : null);

  window.FX = {
    stage: { begin, step: (t) => stage.cur && stage.cur.step(t), progress: (f) => stage.cur && stage.cur.progress(f), finish: (n) => stage.cur && stage.cur.finish(n), fail: (m) => stage.cur && stage.cur.fail(m), close: () => stage.cur && stage.cur.close(true), active: () => !!stage.cur,
      finishKind: (k, n) => { const s = live(k); if (s) s.finish(n); }, failKind: (k, m) => { const s = live(k); if (s) s.fail(m); } },
    enter, open, rail,
  };

  // The same events the pages already listen to - the stage just shows them as a game-style sequence.
  const wire = () => {
    if (typeof on !== 'function' || !window.dwut) return setTimeout(wire, 100);
    on('gaming.boost_progress', (d) => { const s = live('boost'); if (s && d && d.step) s.step(d.step); });
    on('gaming.boost_changed', (r) => { const s = live('boost'); if (s) s.finish(r ? 'Boost is active - everything is restored when you deactivate it' : 'All settings restored'); });
    on('gaming.boost_error', (d) => { const s = live('boost'); if (s) s.fail((d && d.message) || 'Boost failed'); });
    on('debloat.progress', (d) => { const s = live('debloat'); if (s && d) { if (d.pct != null) s.progress(d.pct); if (d.step) s.step(d.step); } });
    on('debloat.done', (d) => { const s = live('debloat'); if (s) { const f = (d && d.failed) || []; s.finish(`${(d && d.applied) || 0} applied` + (f.length ? `, ${f.length} failed` : '')); } });
    on('vpn.progress', (d) => { const s = live('vpn'); if (s && d) { if (d.pct != null) s.progress(d.pct); if (d.msg) s.step(d.msg); } });
    on('app.error', (m) => { if (stage.cur && !stage.cur.finished) stage.cur.fail(typeof m === 'string' ? m : (m && m.message) || 'Something went wrong'); });
  };

  // -- clicking things inside a page must not make it look like the page "refreshed" ------------------------------------------------------------
  // Many pages rebuild a list / card when you tick or press something; the rebuilt elements would replay their slide-in animation. For a moment after a
  // click or change INSIDE a page, any finite entrance animation that just started on page content is jumped to its end state (loops, spinners, press effects,
  // the slime and tab / page changes are left alone).
  (function quietClicks() {
    const KEEP = /spin|pulse|shim|load|prog|blink|breath|led|ind$|ping|flash|glow|wave|marq|tick|scan|rotate|float|bob|sl[A-Z]|click|ripple|press|fxk|fxs|toast|fxeThrow|fxeFly/i;
    let until = 0, raf = 0;
    const sweep = () => {
      raf = 0;
      try {
        for (const a of document.getAnimations()) {
          const t = a.effect && a.effect.target;
          if (!t || !t.closest || a.constructor.name !== 'CSSAnimation') continue;
          if (a.playState === 'finished' || a.effect.getTiming().iterations === Infinity || (a.currentTime || 0) > 450 || KEEP.test(a.animationName || '')) continue;
          if (!t.closest('.page.active') || t.closest('.slime, .fxk, .fxs, #modal-host, .hl-ov, .tabs, #dock') || t.classList.contains('tab')) continue;
          a.finish();
        }
      } catch { /* never let a visual nicety throw */ }
      if (performance.now() < until) raf = requestAnimationFrame(sweep);
    };
    const onUse = (e) => {
      const t = e.target;
      if (!t || !t.closest || reduced() || !t.closest('.page.active')) return;
      if (t.closest('.tab, .tabs, #dock, .sb-item, [data-nav]')) { until = 0; return; }   // tab / page changes keep their animation (and cancel any sweep still running)
      until = performance.now() + 700;
      if (!raf) raf = requestAnimationFrame(sweep);
    };
    document.addEventListener('click', onUse, true);
    document.addEventListener('change', onUse, true);
  })();

  wire();
})();
