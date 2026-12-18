// Copyright © 2026 Darko / Darko.Dev
'use strict';
/* Tools > Disk Manager - see every disk and partition, then create / delete / clear / resize / extend / rename / re-letter partitions and wipe or
   initialise disks, without diskpart.  The protections (Windows, boot, EFI and reserved partitions; the Windows disk) are enforced by the backend
   (modules/system/disk_manager.py) on every call - the page only mirrors them, so the buttons you can not use say WHY. */
(function () {
  const GB = 1024 ** 3, MB = 1024 ** 2, TB = 1024 ** 4;
  const fmt = (b) => (b >= TB ? (b / TB).toFixed(2) + ' TB' : b >= GB ? (b / GB).toFixed(b >= 100 * GB ? 0 : 1) + ' GB' : Math.max(1, Math.round(b / MB)) + ' MB');
  const gbNum = (b) => Math.round((b / GB) * 100) / 100;

  const KIND_NAME = { efi: 'EFI System Partition', msr: 'Microsoft Reserved', recovery: 'Windows Recovery', windows: 'Windows', data: 'Local Disk' };
  const KIND_HELP = {
    efi: 'Holds the files that start Windows. Protected - it can not be changed here.',
    msr: 'A tiny partition Windows needs on GPT disks. Protected.',
    recovery: 'Lets you repair or reset Windows. You can delete it, but then that option is gone.',
    windows: 'Your Windows drive. It can be made bigger or smaller, but not deleted or erased.',
    data: 'A normal partition for your files.',
  };
  const partName = (p) => {
    if (p.kind === 'windows') return `${p.label || 'Windows'} (${p.letter || 'C'}:)`;
    if (p.kind === 'data') return `${p.label || 'Local Disk'}${p.letter ? ` (${p.letter}:)` : ''}`;
    return KIND_NAME[p.kind] || 'Partition';
  };

  window.DisksTab = function DisksTab(setStatus) {
    const f = h('div', { class: 'col', style: 'position:absolute;inset:0;gap:8px' });
    let inv = null, admin = true, loading = false;
    const sel = {};                                              // disk number -> {k:'p', n} | {k:'g', offset}
    const list = h('div', { class: 'scroll', style: 'flex:1;min-height:0;padding:0 2px 12px' });
    const note = h('span', { class: 'f11 ts', text: '' });
    const adminNote = h('div', { class: 'f11', style: 'display:none;padding:6px 10px;border-radius:6px;background:var(--bg_input);color:var(--warning)', text: 'You can look around, but changing disks needs Administrator. Restart DWUT as Administrator to unlock the buttons.' });
    const refreshBtn = Btn('Refresh', { h: 30, w: 100, onclick: () => load() });

    // ── a modal in the same look as the rest of DWUT ───────────────────────────────────────────────
    const modal = (title, kids, footer, w = 520) => h('div', { class: 'modal', style: `width:${w}px` }, h('h3', { class: 'b', text: title }), ...kids.filter(Boolean), h('div', { class: 'foot' }, ...footer));
    const para = (t, c) => h('div', { class: 'f12', style: `white-space:normal;margin:6px 0;${c ? 'color:' + c : ''}`, text: t });
    const row = (label, el) => h('div', { class: 'row', style: 'gap:10px;margin:8px 0;align-items:center' }, h('span', { class: 'f11 ts', style: 'width:120px;flex:none', text: label }), el);

    /** Ask for a typed word before something destructive. */
    function dangerDialog({ title, intro, bullets, word, yes, extra }) {
      return Modal.custom((close) => {
        const e = Entry({ placeholder: `Type ${word} to confirm`, w: 260 });
        const ok = Btn(yes, { variant: 'danger', w: 150, onclick: () => close(true) });
        ok.disabled = true;
        e.addEventListener('input', () => { ok.disabled = e.value.trim().toUpperCase() !== word; });
        return modal(title, [para(intro, 'var(--text_primary)'), ...(bullets || []).map((b) => para('•  ' + b, 'var(--text_secondary)')), extra || null,
          h('div', { style: 'margin-top:10px' }, e)], [Btn('Cancel', { variant: 'ghost', w: 100, onclick: () => close(false) }), h('div', { class: 'grow' }), ok]);
      });
    }

    /** The "working…" window: one operation, live status, result at the end. */
    function runOp(op, params, working) {
      return Modal.custom((close) => {
        const text = h('div', { class: 'f12', style: 'white-space:normal;margin:8px 0', text: working });
        const bar = Progress({ height: 8 }); bar.indeterminate(true);
        const hint = para('Do not unplug the drive or turn off the PC until this finishes.', 'var(--text_secondary)');
        const okBtn = Btn('OK', { w: 100, onclick: () => { offs.forEach((o) => o()); close(true); } }); okBtn.style.display = 'none';
        const finish = (d) => {
          bar.indeterminate(false); bar.set(1); hint.style.display = 'none';
          text.textContent = d.message || (d.ok ? 'Done.' : 'That did not work.'); text.style.color = d.ok ? 'var(--success)' : 'var(--error)';
          okBtn.style.display = ''; setStatus(d.message || '');
        };
        const offs = [on('disks.progress', (d) => { text.textContent = d.text; }), on('disks.done', finish)];
        rpc('disks.run', { op, params }).then((r) => { if (r && r.ok === false) finish({ ok: false, message: r.error }); }).catch((e) => finish({ ok: false, message: e.message }));
        return modal('Working…', [text, bar, hint], [h('div', { class: 'grow' }), okBtn], 480);
      }).then(() => load());
    }

    const sizeInput = (min, max, start) => {                     // slider + number (GB), kept in sync
      const r = h('input', { type: 'range', min: String(gbNum(min)), max: String(gbNum(max)), step: '0.01', value: String(gbNum(start)), style: 'flex:1' });
      const n = Entry({ w: 90, value: String(gbNum(start)) });
      r.addEventListener('input', () => { n.value = r.value; });
      n.addEventListener('input', () => { const v = parseFloat(n.value); if (isFinite(v)) { r.value = Math.max(+r.min, Math.min(+r.max, v)); sliderPct(r); } });
      return { el: h('div', { class: 'row', style: 'gap:10px;flex:1;align-items:center' }, r, n, h('span', { class: 'f11 ts', text: 'GB' })), bytes: () => Math.round(Math.max(+r.min, Math.min(+r.max, parseFloat(n.value) || +r.value)) * GB) };
    };
    const fsOpt = (v = 'NTFS') => Option(['NTFS', 'exFAT', 'FAT32'], { w: 140, value: v });

    // ── actions ─────────────────────────────────────────────────────────────────────────────────────
    const A = {
      async delete(d, p) {
        const ok = await dangerDialog({ title: `Delete ${partName(p)}?`, intro: `This deletes the partition (${fmt(p.size)}) and everything stored on it.`,
          bullets: ['Its space becomes "unallocated" - you can create a new partition there, or extend the one next to it.', p.why || null].filter(Boolean), word: 'DELETE', yes: 'Delete partition' });
        if (ok) runOp('delete', { disk: d.number, part: p.number }, 'Deleting the partition…');
      },
      async clear(d, p) {
        const fs = fsOpt(p.fs && ['NTFS', 'exFAT', 'FAT32'].includes(p.fs) ? p.fs : 'NTFS'), label = Entry({ w: 220, placeholder: 'Name (optional)', value: p.label || '' });
        const full = Check('Full erase - slower, overwrites everything (use before giving the drive away)', { sm: true });
        const go = await Modal.custom((close) => {
          const e = Entry({ placeholder: 'Type ERASE to confirm', w: 260 }), ok = Btn('Erase partition', { variant: 'danger', w: 160, onclick: () => close(true) });
          ok.disabled = true; e.addEventListener('input', () => { ok.disabled = e.value.trim().toUpperCase() !== 'ERASE'; });
          return modal(`Clear ${partName(p)}?`, [para(`Everything on this partition (${fmt(p.size)}) will be erased and it will be formatted fresh. The partition itself stays.`, 'var(--text_primary)'),
            row('File system', fs), row('Name', label), h('div', { style: 'margin:6px 0' }, full), h('div', { style: 'margin-top:10px' }, e)],
            [Btn('Cancel', { variant: 'ghost', w: 100, onclick: () => close(false) }), h('div', { class: 'grow' }), ok]);
        });
        if (go) runOp('format', { disk: d.number, part: p.number, fs: fs.value, label: label.value, full: full.checked }, full.checked ? 'Erasing and formatting (a full erase can take a long time)…' : 'Erasing and formatting…');
      },
      async resize(d, p) {
        setStatus('Checking how much this partition can change…');
        const info = await rpc('disks.resize_info', { disk: d.number, part: p.number });
        setStatus('');
        if (!info.ok) return fail('Resize', info.error || 'Windows could not work out the size limits.');
        const canShrink = p.size - info.min > 64 * MB, canGrow = info.max - p.size > 64 * MB;
        if (!canShrink && !canGrow) return notify('Resize', 'This partition can not be made bigger or smaller right now.\n\nTo make it bigger there must be free (unallocated) space directly after it. To make it smaller, Windows can only free the space that has no unmovable files in it.');
        const si = sizeInput(info.min, info.max, p.size);
        const go = await Modal.custom((close) => modal(`Resize ${partName(p)}`, [
          para(`Now: ${fmt(p.size)}.   Smallest possible: ${fmt(info.min)}.   Largest possible: ${fmt(info.max)}.`, 'var(--text_secondary)'),
          para('Pick the new size. Your files are kept - but back up anything important first.'), row('New size', si.el),
          para(canGrow ? '' : 'It can not grow: there is no free space directly after it.', 'var(--text_secondary)'),
          p.kind === 'windows' ? para('This is your Windows drive. Resizing is safe while Windows runs, but do not turn the PC off during it.', 'var(--warning)') : null],
          [Btn('Cancel', { variant: 'ghost', w: 100, onclick: () => close(false) }), h('div', { class: 'grow' }), Btn('Resize', { w: 120, onclick: () => close(true) })]));
        if (go) runOp('resize', { disk: d.number, part: p.number, size: si.bytes() }, 'Resizing… this can take a few minutes on a big drive.');
      },
      async extend(d, p) {
        setStatus('Checking for free space…');
        const info = await rpc('disks.resize_info', { disk: d.number, part: p.number });
        setStatus('');
        if (!info.ok) return fail('Extend', info.error || 'Windows could not check this partition.');
        if (info.max - p.size < 64 * MB) return notify('Extend', 'There is no free space to extend into.\n\nA partition can only grow into unallocated space that sits directly AFTER it on the disk. Delete the partition that follows it (if you do not need it) or shrink another one, then try again.');
        const ok = await Modal.confirm('Extend to fill the free space?', `${partName(p)} will grow from ${fmt(p.size)} to ${fmt(info.max)}. Your files are kept.`, { yes: 'Extend', no: 'Cancel' });
        if (ok) runOp('resize', { disk: d.number, part: p.number, size: info.max }, 'Extending…');
      },
      async rename(d, p) {
        const e = Entry({ w: 240, value: p.label || '', placeholder: 'Name' });
        const go = await Modal.custom((close) => modal('Rename drive', [row('Name', e)], [Btn('Cancel', { variant: 'ghost', w: 100, onclick: () => close(false) }), h('div', { class: 'grow' }), Btn('Rename', { w: 110, onclick: () => close(true) })], 440));
        if (go) runOp('label', { disk: d.number, part: p.number, label: e.value }, 'Renaming…');
      },
      async letter(d, p) {
        const free = inv.free_letters.slice();
        if (p.letter && !free.includes(p.letter)) free.unshift(p.letter);
        const choices = ['(no letter)', ...free.map((c) => c + ':')];
        const o = Option(choices, { w: 140, value: p.letter ? p.letter + ':' : '(no letter)' });
        const go = await Modal.custom((close) => modal('Change drive letter', [para('Programs that remember the old letter (shortcuts, games installed there) may need to be pointed at the new one.', 'var(--text_secondary)'), row('Drive letter', o)],
          [Btn('Cancel', { variant: 'ghost', w: 100, onclick: () => close(false) }), h('div', { class: 'grow' }), Btn('Change', { w: 110, onclick: () => close(true) })], 480));
        if (go) runOp('letter', { disk: d.number, part: p.number, letter: o.value === '(no letter)' ? '' : o.value[0] }, 'Changing the drive letter…');
      },
      async create(d, gap) {
        const si = sizeInput(Math.min(gap.size, 64 * MB), gap.size - MB, gap.size - MB), fs = fsOpt(), label = Entry({ w: 220, placeholder: 'Name (optional)' });
        const go = await Modal.custom((close) => modal('Create a partition', [para(`Free space available: ${fmt(gap.size)}. The new partition is formatted and gets a drive letter.`, 'var(--text_secondary)'),
          row('Size', si.el), row('File system', fs), row('Name', label)],
          [Btn('Cancel', { variant: 'ghost', w: 100, onclick: () => close(false) }), h('div', { class: 'grow' }), Btn('Create', { w: 110, onclick: () => close(true) })]));
        if (go) runOp('create', { disk: d.number, offset: gap.offset, size: si.bytes(), fs: fs.value, label: label.value }, 'Creating the partition…');
      },
      async wipe(d) {
        const ready = Check('Then make it ready to use (one partition, formatted)', { sm: true, checked: true });
        const fs = fsOpt(), label = Entry({ w: 200, placeholder: 'Name (optional)' }), style = Option(['GPT', 'MBR'], { w: 100, value: 'GPT' });
        const go = await dangerDialog({ title: `Wipe Disk ${d.number}?`, intro: `${d.name} (${fmt(d.size)}) - EVERYTHING on it will be erased: all ${d.partitions.length} partition(s) and all files.`,
          bullets: ['This can not be undone.', 'Make sure it is the right disk - check the name and size above.'], word: 'WIPE', yes: 'Wipe the disk',
          extra: h('div', { style: 'margin-top:8px' }, h('div', { style: 'margin:6px 0' }, ready), row('Layout', style), row('File system', fs), row('Name', label)) });
        if (go) runOp('wipe', { disk: d.number, then_format: ready.checked, fs: fs.value, label: label.value, style: style.value }, 'Wiping the disk…');
      },
      async init(d) {
        const style = Option(['GPT', 'MBR'], { w: 100, value: 'GPT' });
        const go = await Modal.custom((close) => modal(`Initialise Disk ${d.number}`, [para('This new disk has no partition table yet. Choose a layout - GPT is right for almost every modern PC and any disk over 2 TB; MBR only for very old systems.'), row('Layout', style)],
          [Btn('Cancel', { variant: 'ghost', w: 100, onclick: () => close(false) }), h('div', { class: 'grow' }), Btn('Initialise', { w: 120, onclick: () => close(true) })]));
        if (go) runOp('init', { disk: d.number, style: style.value }, 'Initialising the disk…');
      },
    };

    // ── drawing ─────────────────────────────────────────────────────────────────────────────────────
    function segments(d) {                                       // partitions + free-space gaps in disk order
      const segs = d.partitions.map((p) => ({ k: 'p', n: p.number, offset: p.offset, size: p.size, p }));
      d.gaps.forEach((g) => segs.push({ k: 'g', offset: g.offset, size: g.size, gap: g }));
      return segs.sort((a, b) => a.offset - b.offset);
    }
    const isSel = (d, s) => { const c = sel[d.number]; return !!c && c.k === s.k && (s.k === 'p' ? c.n === s.n : c.offset === s.offset); };
    const pick = (d, s) => { sel[d.number] = s.k === 'p' ? { k: 'p', n: s.n } : { k: 'g', offset: s.offset }; draw(); };

    function mapBar(d) {
      const segs = segments(d), total = Math.max(1, d.size);
      const bar = h('div', { style: 'display:flex;gap:3px;height:46px;margin:8px 0 4px' });
      segs.forEach((s) => {
        const p = s.p, used = p && p.vsize > 0 && p.free >= 0 ? Math.max(0, Math.min(1, (p.vsize - p.free) / p.vsize)) : 0;
        const bg = s.k === 'g' ? 'transparent' : p.kind === 'windows' ? 'color-mix(in srgb,var(--accent) 24%,var(--bg_input))' : p.kind === 'recovery' ? 'color-mix(in srgb,var(--warning) 16%,var(--bg_input))' : 'var(--bg_input)';
        const border = s.k === 'g' ? '1px dashed var(--text_disabled)' : `1px solid ${isSel(d, s) ? 'var(--accent)' : 'var(--border)'}`;
        const cell = h('div', { title: s.k === 'g' ? `Free space - ${fmt(s.size)}` : `${partName(p)} - ${fmt(s.size)}`, onclick: () => pick(d, s),
          style: `flex:${Math.max(s.size, total * 0.045)} 1 0;min-width:46px;position:relative;overflow:hidden;border-radius:6px;cursor:pointer;background:${bg};border:${border};${isSel(d, s) ? 'box-shadow:0 0 0 1px var(--accent);' : ''}` },
          h('div', { class: 'col', style: 'padding:4px 6px;gap:1px;position:relative;z-index:1;min-width:0' },
            h('span', { class: 'f10 b tp ell', text: s.k === 'g' ? 'Free space' : p.letter ? `${p.letter}:` : (KIND_NAME[p.kind] || 'Partition').replace('Microsoft ', '').replace(' System Partition', '') }),
            h('span', { class: 'f9 ts', text: fmt(s.size) })),
          s.k === 'p' && used ? h('div', { style: `position:absolute;left:0;bottom:0;height:4px;width:${(used * 100).toFixed(0)}%;background:var(--accent);opacity:.85` }) : null);
        bar.append(cell);
      });
      return bar;
    }

    function partRow(d, s) {
      const p = s.p, on_ = isSel(d, s);
      const badges = [p.kind === 'windows' ? 'Windows' : '', p.hidden ? 'Hidden' : '', p.kind === 'efi' || p.kind === 'msr' ? 'Protected' : ''].filter(Boolean);
      return h('div', { class: 'row', onclick: () => pick(d, s), style: `padding:6px 10px;margin:2px 0;border-radius:6px;gap:10px;cursor:pointer;background:var(${on_ ? '--bg_card' : '--bg_input'});${on_ ? 'outline:1px solid var(--accent)' : ''}` },
        h('div', { class: 'col grow', style: 'min-width:0' }, h('span', { class: 'f12 b tp ell', text: partName(p) }), h('span', { class: 'f10 ts ell', text: [p.fs || 'No file system', fmt(p.size), p.free >= 0 ? `${fmt(p.free)} free` : ''].filter(Boolean).join('  ·  ') })),
        ...badges.map((b) => h('span', { class: 'f9 b', text: b, style: 'background:var(--bg_card);border:1px solid var(--border);border-radius:4px;padding:0 6px' })));
    }

    function actionBar(d) {
      const c = sel[d.number], bar = h('div', { class: 'col', style: 'gap:8px;margin-top:8px;padding:10px 12px;border-radius:8px;background:var(--bg_input)' });
      if (!c) {
        // Show a prominent hint with icons of available actions so users know these features exist
        bar.append(
          h('span', { class: 'f11 b tp', text: '← Select a partition or free space above' }),
          h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap;margin-top:4px' },
            ...[['Resize…','resize'], ['Extend','extend'], ['Create partition…','create'], ['Rename…','rename'],
                ['Change letter…','letter'], ['Clear (erase)…','erase'], ['Delete…','delete']].map(([lbl]) =>
              h('span', { style: 'font-size:10px;padding:2px 8px;border-radius:4px;background:var(--bg_card);border:1px solid var(--border);color:var(--text_secondary)', text: lbl }))));
        return bar;
      }
      const btn = (label, ok, why, fn, variant) => { const b = Btn(label, { h: 28, f: 11, variant: variant || 'ghost', onclick: fn }); b.disabled = !admin || !ok; if (!ok && why) b.title = why; else if (!admin) b.title = 'Needs Administrator'; return b; };
      if (c.k === 'g') {
        const gap = d.gaps.find((g) => g.offset === c.offset);
        if (!gap) { delete sel[d.number]; return actionBar(d); }
        bar.append(h('span', { class: 'f12 b tp', text: `Free space - ${fmt(gap.size)}` }), h('span', { class: 'f11 ts', style: 'white-space:normal', text: 'This part of the disk is not used by any partition. You can turn it into a new drive, or give it to the partition on its left (select that one and press Extend).' }),
          h('div', { class: 'row', style: 'gap:6px' }, btn('Create partition…', d.can.create, 'This disk is not ready for partitions.', () => A.create(d, gap), 'primary')));
        return bar;
      }
      const p = d.partitions.find((x) => x.number === c.n);
      if (!p) { delete sel[d.number]; return actionBar(d); }
      bar.append(h('span', { class: 'f12 b tp', text: partName(p) }), h('span', { class: 'f11 ts', style: 'white-space:normal', text: KIND_HELP[p.kind] || '' }),
        h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' },
          btn('Resize…', p.can.resize, 'This partition can not be resized.', () => A.resize(d, p), 'primary'), btn('Extend', p.can.resize, 'This partition can not be extended.', () => A.extend(d, p)),
          btn('Rename…', p.can.label, 'There is no file system to name.', () => A.rename(d, p)), btn('Change letter…', p.can.letter, p.why || 'The drive letter of this partition can not be changed.', () => A.letter(d, p)),
          btn('Clear (erase)…', p.can.format, p.why || 'This partition is protected.', () => A.clear(d, p), 'danger'), btn('Delete…', p.can.delete, p.why || 'This partition is protected.', () => A.delete(d, p), 'danger')));
      return bar;
    }

    function diskCard(d) {
      const tags = [d.has_windows ? 'WINDOWS DISK' : '', d.bus === 'USB' ? 'USB' : '', d.offline ? 'OFFLINE' : '', d.readonly ? 'READ-ONLY' : '', (d.style || '').toUpperCase() === 'RAW' ? 'NOT INITIALISED' : ''].filter(Boolean);
      const head = h('div', { class: 'row', style: 'gap:8px;align-items:center' },
        h('div', { class: 'col grow', style: 'min-width:0' }, h('span', { class: 'f13 b tp ell', text: `Disk ${d.number}  ·  ${d.name || 'Disk'}` }),
          h('span', { class: 'f10 ts', text: `${fmt(d.size)}  ·  ${d.style === 'RAW' ? 'No partition table' : d.style}  ·  ${d.bus}${d.health && d.health !== 'Healthy' ? '  ·  ' + d.health : ''}` })),
        ...tags.map((t) => h('span', { class: 'f9 b', text: t, style: 'background:var(--accent);color:#000;border-radius:4px;padding:1px 7px' })),
        d.can.init ? (() => { const b = Btn('Initialise…', { h: 26, f: 10, onclick: () => A.init(d) }); b.disabled = !admin; return b; })() : null,
        (() => { const b = Btn('Wipe disk…', { variant: 'danger', h: 26, f: 10, onclick: () => A.wipe(d) }); b.disabled = !admin || !d.can.wipe; if (!d.can.wipe) b.title = d.protected_why || 'This disk can not be wiped.'; return b; })());
      const segs = segments(d).filter((s) => s.k === 'p');
      return Card([h('div', { style: 'padding:12px 14px' }, head, d.partitions.length || d.gaps.length ? mapBar(d) : h('div', { class: 'f11 ts', style: 'padding:10px 0', text: 'This disk is empty.' }),
        h('div', { style: 'margin-top:6px' }, ...segs.map((s) => partRow(d, s))), actionBar(d))], '', 'margin-bottom:10px');
    }

    function draw() {
      const top = list.scrollTop;
      list.textContent = '';
      if (loading && !inv) return list.append(h('div', { class: 'f12 ts', text: 'Reading your disks…', style: 'padding:24px;text-align:center' }));
      if (!inv || !inv.ok) return list.append(h('div', { class: 'f12', text: (inv && inv.error) || 'Could not read the disks.', style: 'padding:24px;text-align:center;color:var(--error)' }));
      if (!inv.disks.length) return list.append(h('div', { class: 'f12 ts', text: 'No disks found.', style: 'padding:24px;text-align:center' }));
      inv.disks.forEach((d) => list.append(diskCard(d)));
      list.scrollTop = top;
    }
    async function load() {
      if (loading) return;
      loading = true; refreshBtn.disabled = true; note.textContent = 'Reading your disks…'; draw();
      try { inv = await rpc('disks.list'); note.textContent = inv.ok ? `${inv.disks.length} disk${inv.disks.length === 1 ? '' : 's'}` : ''; }
      catch (e) { inv = { ok: false, error: e.message, disks: [] }; note.textContent = ''; }
      loading = false; refreshBtn.disabled = false; draw();
    }

    f.append(h('div', { class: 'row', style: 'gap:10px;align-items:center;flex-wrap:wrap' }, refreshBtn, note, h('div', { class: 'grow' }),
      h('span', { class: 'f10 ts', style: 'white-space:normal;max-width:560px;text-align:right', text: 'Changing partitions can destroy data. DWUT protects Windows\' own partitions, explains every change and asks before it does anything.' })), adminNote, list);
    draw();
    f.__load = async () => {
      try { const st = await rpc('disks.state'); admin = !!st.admin; adminNote.style.display = admin ? 'none' : ''; } catch { /* keep defaults */ }
      load();
    };
    return f;
  };
})();
