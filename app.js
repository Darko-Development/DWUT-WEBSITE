(() => {
  'use strict';

  const INSTALL_COMMAND = 'irm https://raw.githubusercontent.com/supportpantheon-sys/Darkos-Windows-Utility-Tool-DWUT/main/bootstrap.ps1 | iex';
  const REPO = 'Darko-Development/Darkos-Windows-Utility-Tool-DWUT';
  const RELEASES_URL = `https://github.com/${REPO}/releases`;
  const RELEASE_API = `https://api.github.com/repos/${REPO}/releases?per_page=10`;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const gallery = Array.isArray(window.DWUT_GALLERY) ? window.DWUT_GALLERY : [];
  const state = { filter: 'all', query: '', filtered: gallery, lightboxIndex: -1, toastTimer: null, previewReady: false, pendingPreviewPage: null };

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  function renderGallery() {
    const grid = $('#galleryGrid');
    if (!grid) return;
    const q = state.query.trim().toLowerCase();
    state.filtered = gallery.filter(item => {
      const filterMatch = state.filter === 'all' || item.category === state.filter;
      const textMatch = !q || `${item.title} ${item.description} ${item.categoryLabel} ${item.src}`.toLowerCase().includes(q);
      return filterMatch && textMatch;
    });
    grid.innerHTML = state.filtered.map((item, index) => `
      <article class="gallery-card" tabindex="0" role="button" aria-label="Open ${escapeHtml(item.title)} screenshot" data-gallery-index="${index}">
        <div class="gallery-card-image"><img src="${item.src}" alt="${escapeHtml(item.alt)}" loading="lazy" decoding="async"></div>
        <div class="gallery-card-meta"><span class="gallery-card-cat">${escapeHtml(item.categoryLabel.toUpperCase())}</span><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.description)}</p></div>
      </article>`).join('');
    $('#galleryEmpty').hidden = state.filtered.length > 0;
    $$('[data-gallery-index]', grid).forEach(card => {
      const open = () => openLightbox(Number(card.dataset.galleryIndex));
      card.addEventListener('click', open);
      card.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } });
    });
  }

  function openLightbox(index) {
    if (!state.filtered.length) return;
    state.lightboxIndex = Math.max(0, Math.min(index, state.filtered.length - 1));
    const item = state.filtered[state.lightboxIndex];
    $('#lightboxImage').src = item.src;
    $('#lightboxImage').alt = item.alt;
    $('#lightboxTitle').textContent = item.title;
    $('#lightboxDescription').textContent = item.description;
    const modal = $('#lightbox');
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    $('#lightboxClose').focus();
  }

  function moveLightbox(delta) {
    if (state.lightboxIndex < 0 || !state.filtered.length) return;
    state.lightboxIndex = (state.lightboxIndex + delta + state.filtered.length) % state.filtered.length;
    const item = state.filtered[state.lightboxIndex];
    $('#lightboxImage').src = item.src;
    $('#lightboxImage').alt = item.alt;
    $('#lightboxTitle').textContent = item.title;
    $('#lightboxDescription').textContent = item.description;
  }

  function closeLightbox() {
    const modal = $('#lightbox');
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    state.lightboxIndex = -1;
  }

  function setGalleryFilter(filter) {
    state.filter = filter;
    $$('.filter-chip').forEach(button => button.classList.toggle('active', button.dataset.filter === filter));
    renderGallery();
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    }
  }

  async function copyInstallCommand() {
    const ok = await copyText(INSTALL_COMMAND);
    const status = $('#commandCopyStatus');
    const button = $('#copyInstallCommand');
    if (status) status.textContent = ok ? 'COPIED ✓' : 'COPY FAILED';
    if (button) button.innerHTML = ok ? '<span>✓</span> Installer command copied' : '<span>!</span> Select command above';
    showToast(ok ? 'Installer command copied to clipboard.' : 'Copy was unavailable — select the command text manually.');
    setTimeout(() => {
      if (status) status.textContent = 'CLICK TO COPY';
      if (button) button.innerHTML = '<span>⌘</span> Copy one-line installer';
    }, 2600);
  }

  function formatDate(value) {
    try { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)); }
    catch (_) { return value || 'Date not available'; }
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes)) return 'File size n/a';
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes, unit = 0;
    while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
    return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
  }

  async function loadLatestRelease() {
    const heroText = $('#heroReleaseText');
    const releaseTitle = $('#releaseTitle');
    const releaseDescription = $('#releaseDescription');
    const releaseStatus = $('#releaseStatus');
    const releaseButton = $('#releaseDownloadButton');
    const releaseButtonText = $('#releaseButtonText');
    if (!releaseButton) return;
    try {
      const response = await fetch(RELEASE_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
      const releases = await response.json();
      const release = Array.isArray(releases) ? releases.filter(item => !item.draft).sort((a, b) => new Date(b.published_at || b.created_at) - new Date(a.published_at || a.created_at))[0] : null;
      if (!release) throw new Error('No published release found');
      const assets = Array.isArray(release.assets) ? release.assets : [];
      const zipAsset = assets.find(asset => /\.zip$/i.test(asset.name) && /(electron|dwut)/i.test(asset.name)) || assets.find(asset => /\.zip$/i.test(asset.name));
      if (heroText) heroText.textContent = `Latest published release: ${release.tag_name || release.name || 'release'} · ${formatDate(release.published_at || release.created_at)}`;
      if (zipAsset && zipAsset.browser_download_url) {
        releaseTitle.textContent = `${release.name || release.tag_name} is available`;
        releaseDescription.textContent = `${zipAsset.name} · ${formatBytes(zipAsset.size)} · published ${formatDate(release.published_at || release.created_at)}`;
        releaseStatus.textContent = 'DOWNLOAD READY';
        releaseStatus.style.color = 'var(--green)';
        releaseButton.href = zipAsset.browser_download_url;
        releaseButton.removeAttribute('aria-disabled');
        releaseButton.classList.remove('button-disabled');
        releaseButtonText.textContent = `Download ${release.tag_name || 'latest'}`;
        releaseButton.setAttribute('download', '');
      } else {
        releaseTitle.textContent = `${release.tag_name || 'Latest release'} is published`;
        releaseDescription.textContent = 'No suitable DWUT ZIP asset was found in this release. Open GitHub to view its files.';
        releaseStatus.textContent = 'NO ZIP ASSET';
        releaseStatus.style.color = '#FFB300';
        releaseButton.href = release.html_url || RELEASES_URL;
        releaseButton.removeAttribute('download');
        releaseButtonText.textContent = 'View release files';
      }
    } catch (error) {
      if (heroText) heroText.textContent = 'Release status is read directly from GitHub when available.';
      releaseTitle.textContent = error.message.includes('No published release') ? 'No published release found yet' : 'Could not check GitHub Releases';
      releaseDescription.textContent = 'The release link remains available; the one-line installer is shown below. No download file is assumed.';
      releaseStatus.textContent = 'CHECK RELEASES';
      releaseStatus.style.color = '#FFB300';
      releaseButton.href = RELEASES_URL;
      releaseButton.removeAttribute('download');
      releaseButtonText.textContent = 'View GitHub releases';
    }
  }

  function mountExactSlime() {
    if (!window.Slime || typeof window.Slime.create !== 'function') return;
    $$('[data-exact-slime]').forEach(host => {
      if (host.dataset.mounted === '1') return;
      const size = Number(host.dataset.slimeSize || (host.classList.contains('frame-slime') ? 25 : host.classList.contains('window-slime') ? 23 : 34));
      const slime = window.Slime.create({ size });
      host.textContent = '';
      host.append(slime.el);
      host.dataset.mounted = '1';
      host.addEventListener('pointermove', event => {
        const r = host.getBoundingClientRect();
        slime.look((event.clientX - r.left - r.width / 2) / Math.max(1, r.width / 2), (event.clientY - r.top - r.height / 2) / Math.max(1, r.height / 2));
      });
      host.addEventListener('pointerleave', () => slime.look(0, 0));
      host.addEventListener('click', () => slime.jiggle());
    });
    const icon = $('link[rel="icon"]');
    if (icon && window.Slime.sprite) {
      const match = window.Slime.sprite.match(/^url\(["']?(.*?)["']?\)$/);
      if (match) icon.href = match[1];
    }
  }

  function navigatePreview(page) {
    const frame = $('#dwutAppFrame');
    if (!frame || !page) return;
    if (!state.previewReady) {
      state.pendingPreviewPage = page;
    } else {
      frame.contentWindow.postMessage({ type: 'dwut:nav', page }, location.origin);
    }
    $('#preview').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  function setPreviewExpanded(expanded) {
    const liveFrame = $('#dwutLiveFrame');
    const button = $('#previewExpandToggle');
    if (!liveFrame || !button) return;
    liveFrame.classList.toggle('is-expanded', expanded);
    document.body.classList.toggle('preview-expanded', expanded);
    button.setAttribute('aria-pressed', String(expanded));
    button.innerHTML = expanded
      ? '<span aria-hidden="true">×</span> Close full-screen demo'
      : '<span aria-hidden="true">⤢</span> Expand interactive demo';
    if (expanded) {
      button.dataset.previousFocus = document.activeElement?.id || '';
      $('#previewCloseOverlay')?.focus();
    } else {
      $('#previewExpandToggle')?.focus();
    }
  }

  function setupObservers() {
    const elements = $$('.reveal');
    if (!('IntersectionObserver' in window)) { elements.forEach(element => element.classList.add('visible')); return; }
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
    }), { threshold: .08 });
    elements.forEach(element => observer.observe(element));
    document.body.classList.add('js-ready');
  }

  function setupMobileNav() {
    const toggle = $('#mobileMenuToggle');
    const nav = $('#mainNav');
    if (!toggle || !nav) return;
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    });
    $$('a', nav).forEach(link => link.addEventListener('click', () => { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }));
  }

  function setupEvents() {
    $('#copyInstallCommand')?.addEventListener('click', copyInstallCommand);
    $('#previewExpandToggle')?.addEventListener('click', () => {
      const open = !$('#dwutLiveFrame')?.classList.contains('is-expanded');
      setPreviewExpanded(open);
    });
    $('#previewCloseOverlay')?.addEventListener('click', () => setPreviewExpanded(false));
    $('#lightboxClose')?.addEventListener('click', closeLightbox);
    $('#lightboxPrev')?.addEventListener('click', () => moveLightbox(-1));
    $('#lightboxNext')?.addEventListener('click', () => moveLightbox(1));
    $('#lightbox')?.addEventListener('click', event => { if (event.target.id === 'lightbox') closeLightbox(); });
    $('#gallerySearch')?.addEventListener('input', event => { state.query = event.target.value; renderGallery(); });
    $$('.filter-chip').forEach(button => button.addEventListener('click', () => setGalleryFilter(button.dataset.filter)));
    $$('[data-gallery-filter]').forEach(link => link.addEventListener('click', () => setGalleryFilter(link.dataset.galleryFilter)));
    $$('[data-preview-page]').forEach(button => button.addEventListener('click', () => navigatePreview(button.dataset.previewPage)));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeLightbox();
        if ($('#dwutLiveFrame')?.classList.contains('is-expanded')) setPreviewExpanded(false);
      }
      if ($('#lightbox')?.classList.contains('open') && event.key === 'ArrowLeft') moveLightbox(-1);
      if ($('#lightbox')?.classList.contains('open') && event.key === 'ArrowRight') moveLightbox(1);
    });
    window.addEventListener('message', event => {
      if (!event.data || event.source !== $('#dwutAppFrame')?.contentWindow) return;
      if (event.origin !== location.origin && !(event.origin === 'null' && location.origin === 'null')) return;
      if (event.data.type === 'dwut:ready') {
        state.previewReady = true;
        if (state.pendingPreviewPage) {
          $('#dwutAppFrame')?.contentWindow?.postMessage({ type: 'dwut:nav', page: state.pendingPreviewPage }, location.origin);
          state.pendingPreviewPage = null;
        }
      }
    });
    $('#dwutAppFrame')?.addEventListener('load', () => {
      // Ping after the load event so an early child-ready message cannot be missed.
      state.previewReady = false;
      $('#dwutAppFrame')?.contentWindow?.postMessage({ type: 'dwut:ping' }, '*');
    });
    setupMobileNav();
  }

  function setupReleaseRefresh() {
    loadLatestRelease();
    setInterval(loadLatestRelease, 10 * 60 * 1000);
  }

  function init() {
    const command = $('#installCommandText');
    if (command) command.textContent = INSTALL_COMMAND;
    renderGallery();
    setupEvents();
    setupObservers();
    mountExactSlime();
    setupReleaseRefresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
