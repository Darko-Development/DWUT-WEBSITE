(() => {
  'use strict';

  const INSTALL_COMMAND = 'irm https://raw.githubusercontent.com/supportpantheon-sys/Darkos-Windows-Utility-Tool-DWUT/main/bootstrap.ps1 | iex';
  const REPO = 'Darko-Development/Darkos-Windows-Utility-Tool-DWUT';
  const RELEASES_URL = `https://github.com/${REPO}/releases`;
  const RELEASE_API = `https://api.github.com/repos/${REPO}/releases?per_page=10`;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const gallery = Array.isArray(window.DWUT_GALLERY) ? window.DWUT_GALLERY : [];
  const state = { filter: 'all', query: '', filtered: gallery, lightboxIndex: -1, currentPage: 'dashboard', currentTab: null, toastTimer: null, demoTimer: null };

  const pageCatalog = [
    {id:'dashboard',label:'Dashboard',icon:'◈',src:'01-main-pages/dashboard.webp',kicker:'SYSTEM OVERVIEW',title:'The system at a glance',description:'A single starting point for telemetry, quick actions, One Click and system activity.',action:'Preview a dashboard flow',tabs:['dashboard']},
    {id:'optimizer',label:'Optimizer',icon:'⌁',src:'01-main-pages/optimizer.webp',kicker:'REPAIR & PERFORMANCE',title:'Tune and repair Windows',description:'Browse repair, cleanup, configuration, update and performance-plan workflows.',action:'Preview a repair flow',tabs:['optimizer']},
    {id:'gaming',label:'Game Booster',icon:'✦',src:'01-main-pages/gaming.webp',kicker:'GAMING',title:'Game Booster controls',description:'Explore the Game Booster interface for supported game detection and configurable boost settings.',action:'Preview a Game Booster flow',tabs:[]},
    {id:'debloat',label:'Debloat',icon:'◇',src:'01-main-pages/debloat.webp',kicker:'APP & PRIVACY CONTROL',title:'Choose what stays',description:'Review app removal, privacy controls, Windows Recall options and restore workflows.',action:'Preview a selection flow',tabs:['debloat']},
    {id:'proxy',label:'Proxy Center',icon:'⌘',src:'01-main-pages/proxy.webp',kicker:'PROXY TOOLS',title:'Check and manage proxy connections',description:'Explore the checker, proxy configuration, generator and history screens.',action:'Preview a proxy check',tabs:['proxy']},
    {id:'vpn',label:'VPN',icon:'⬡',src:'01-main-pages/vpn.webp',kicker:'CONNECTION PRIVACY',title:'VPN connection controls',description:'View the VPN interface, connection states, location controls and protection options.',action:'Preview a connection state',tabs:[]},
    {id:'network',label:'Network Monitor',icon:'⌁',src:'01-main-pages/network.webp',kicker:'NETWORK ACTIVITY',title:'See app-level network activity',description:'Explore the network monitoring interface and live per-application usage layout.',action:'Preview a network report',tabs:[]},
    {id:'usb',label:'USB Flasher',icon:'▤',src:'01-main-pages/usb.webp',kicker:'BOOT MEDIA',title:'Prepare bootable USB media',description:'Explore ISO selection, image verification, USB writing, Ventoy and restore workflows.',action:'Preview a USB workflow',tabs:[]},
    {id:'vm',label:'VM Builder',icon:'▣',src:'01-main-pages/vm.webp',kicker:'VIRTUAL MACHINES',title:'Build a virtual machine',description:'Browse virtual machine setup options for operating system, storage and specifications.',action:'Preview a VM setup',tabs:[]},
    {id:'tools',label:'Tools',icon:'⚒',src:'01-main-pages/tools.webp',kicker:'INTEGRATED UTILITIES',title:'Everyday tools in one place',description:'Explore Health, Registry Cleaner, Disk Cleanup, Storage, Drivers and Disk Manager.',action:'Preview a tool workflow',tabs:['tools']},
    {id:'cleaner',label:'Cleaner',icon:'✧',src:'01-main-pages/cleaner.webp',kicker:'CLEANUP',title:'Clean with context and control',description:'Switch between cleanup modes, exclusions and advanced options with progress detail.',action:'Preview a cleanup flow',tabs:['cleaner']},
    {id:'bios',label:'BIOS & Firmware',icon:'⌬',src:'01-main-pages/bios.webp',kicker:'FIRMWARE',title:'Firmware and hardware controls',description:'Explore detection, update assistance, firmware settings and Windows-side related tweaks.',action:'Preview a firmware overview',tabs:['bios']},
    {id:'profiles',label:'Game Profiles',icon:'◌',src:'01-main-pages/profiles.webp',kicker:'GAME PROFILES',title:'Profiles for your games',description:'Explore the profile manager for NVIDIA and Windows game-specific settings.',action:'Preview a profile selection',tabs:[]},
    {id:'settings',label:'Settings',icon:'⚙',src:'01-main-pages/settings.webp',kicker:'PERSONALIZATION',title:'Make DWUT feel like yours',description:'Themes, effects, typography, safety preferences, shortcuts, version information and updates.',action:'Preview personalization',tabs:['settings']}
  ];

  const pageTabs = {
    dashboard:[['QUICK ACTIONS','dashboard--quick-actions'],['ONE CLICK','dashboard--one-click'],['TELEMETRY','dashboard--telemetry'],['ACTIVITY','dashboard--activity']],
    optimizer:[['REPAIRS','optimizer--01'],['CLEANUP','optimizer--02'],['TWEAKS','optimizer--03'],['CONFIG TOOLS','optimizer--04'],['UPDATES','optimizer--05']],
    debloat:[['APP REMOVAL','debloat--01'],['PRIVACY','debloat--02'],['RECALL','debloat--03'],['BACKUPS','debloat--04'],['CONFIRMATIONS','debloat--05']],
    proxy:[['CHECKER','proxy--checker'],['CONFIGURE','proxy--configure'],['GENERATOR','proxy--generator'],['HISTORY','proxy--history']],
    cleaner:[['QUICK / DEEP','cleaner--01'],['OPTIONS','cleaner--02'],['PROGRESS','cleaner--03'],['ADVANCED','cleaner--04']],
    bios:[['DETECTION','bios--01'],['UPDATE ASSIST','bios--02'],['FIRMWARE SETTINGS','bios--03'],['WINDOWS TWEAKS','bios--04']],
    settings:[['THEMES','settings--01'],['PERSONALIZE','settings--02'],['TYPOGRAPHY','settings--03'],['SAFEGUARDS','settings--04'],['ABOUT & UPDATES','settings--05']],
    tools:[['REGISTRY CLEANER','tools--01'],['DISK CLEANUP','tools--02'],['STORAGE','tools--03'],['HEALTH','tools--04'],['DRIVERS','tools--05'],['DISK MANAGER','tools--06']]
  };

  const featureInfo = {
    dashboard:{title:'The system at a glance',text:'Central telemetry, quick actions, One Click and recent activity — the main entry point to DWUT.'},
    optimizer:{title:'Repair and performance tools',text:'Browse DISM / SFC, network repair, cleanup, power plans, configuration tools and update controls.'},
    gaming:{title:'Game Booster',text:'The main Game Booster interface. The separate GamingOverlay is intentionally not part of this preview.'},
    debloat:{title:'Make deliberate changes',text:'Review apps and features, privacy-related options, Recall settings and restore workflows.'},
    proxy:{title:'Proxy Center',text:'Explore proxy checking, generator, configuration and history screens.'},
    vpn:{title:'VPN controls',text:'A visual overview of connection options and state. This preview does not establish a tunnel.'},
    network:{title:'Network activity',text:'See how per-app usage and connection information are organized.'},
    usb:{title:'USB Flasher',text:'Browse the boot-media flow. Real flashing can erase the selected USB drive.'},
    vm:{title:'VM Builder',text:'Explore the virtual machine setup interface and configuration flow.'},
    tools:{title:'Integrated utility modules',text:'Health, Registry Cleaner, Disk Cleanup, Storage, Drivers and Disk Manager are grouped here.'},
    cleaner:{title:'Cleanup workflows',text:'Explore the available modes and how options, progress, phases and logs are presented.'},
    bios:{title:'BIOS and firmware',text:'Browse firmware information and configuration-related screens. Hardware support varies.'},
    profiles:{title:'Game profiles',text:'Explore game-specific Windows and NVIDIA profile management.'},
    settings:{title:'Personalize and configure',text:'Themes, effects, typography, safeguards, shortcuts and update information live here.'}
  };

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  }

  function getGalleryEntryByPrefix(prefix) {
    return gallery.find(item => {
      const file = item.src.split('/').pop().replace('.webp','');
      return file.startsWith(prefix);
    });
  }

  function renderSimulatorNav() {
    const nav = $('#simulatorNav');
    nav.innerHTML = pageCatalog.map(page => `<button class="sim-nav-item${page.id === state.currentPage ? ' active' : ''}" type="button" data-page="${page.id}"><span class="sim-nav-icon">${page.icon}</span>${page.label}</button>`).join('');
    $$('.sim-nav-item', nav).forEach(button => button.addEventListener('click', () => selectPreviewPage(button.dataset.page)));
  }

  function renderSimulatorTabs(page) {
    const subnav = $('#simulatorSubnav');
    const choices = pageTabs[page.id] || [];
    if (!choices.length) {
      subnav.innerHTML = '<span class="sim-tab active" aria-label="Main view">MAIN VIEW</span>';
      state.currentTab = null;
      return;
    }
    subnav.innerHTML = choices.map(([label,prefix], index) => `<button class="sim-tab${index === 0 ? ' active' : ''}" type="button" data-tab="${prefix}">${label}</button>`).join('');
    state.currentTab = choices[0][1];
    $$('.sim-tab[data-tab]', subnav).forEach(button => button.addEventListener('click', () => {
      $$('.sim-tab', subnav).forEach(tab => tab.classList.toggle('active', tab === button));
      const match = getGalleryEntryByPrefix(button.dataset.tab);
      if (match) setSimulatorImage(match.src, match.title, match.description);
    }));
  }

  function setSimulatorImage(src, title, description) {
    const image = $('#simulatorScreen');
    image.src = src;
    image.alt = `DWUT V11 preview — ${title}`;
    $('#simulatorDetailTitle').textContent = title;
    $('#simulatorDetailText').textContent = description;
    $('#simulatorScreenTag').textContent = title.toUpperCase();
  }

  function selectPreviewPage(id) {
    const page = pageCatalog.find(item => item.id === id) || pageCatalog[0];
    state.currentPage = page.id;
    renderSimulatorNav();
    renderSimulatorTabs(page);
    $('#simulatorPageTitle').textContent = page.label;
    $('#simulatorBreadcrumb').textContent = page.label.toUpperCase();
    const info = featureInfo[page.id] || {title:page.label,text:page.description};
    setSimulatorImage(`assets/screenshots/${page.src}`, info.title, info.text);
  }

  function openDemoModal(infoOnly = false) {
    const page = pageCatalog.find(item => item.id === state.currentPage) || pageCatalog[0];
    const modal = $('#demoModal');
    const progress = $('#demoProgressBar');
    const log = $('#demoLog');
    const title = $('#demoModalTitle');
    const text = $('#demoModalText');
    clearInterval(state.demoTimer);
    progress.style.width = '0%';
    if (infoOnly) {
      title.textContent = `${page.label} · preview notes`;
      text.textContent = 'The screenshots are genuine V11 UI captures. The content below explains the workflow at a high level; nothing is sent to Windows.';
      log.textContent = `PAGE: ${page.label}\nMODE: BROWSER-ONLY\nBACKEND: NOT CONNECTED\nSYSTEM CHANGES: NONE`;
      progress.style.width = '100%';
    } else {
      title.textContent = `${page.label} · demo flow`;
      text.textContent = 'Watch a fictional sequence to understand how a guided action can be presented. This does not execute a Windows task.';
      const steps = [
        '[DEMO] Preparing a preview workflow…',
        '[DEMO] Showing the review / confirmation stage…',
        '[DEMO] Illustrating progress and status feedback…',
        '[DEMO] Preview complete. No system action was performed.'
      ];
      let index = 0;
      log.textContent = steps[0];
      state.demoTimer = setInterval(() => {
        index += 1;
        progress.style.width = `${Math.min(100,index/3*100)}%`;
        log.textContent += `\n${steps[index] || ''}`;
        if (index >= 3) clearInterval(state.demoTimer);
      }, 650);
    }
    modal.classList.add('open');
    modal.setAttribute('aria-hidden','false');
    $('#demoModalClose').focus();
  }

  function closeDemoModal() {
    const modal = $('#demoModal');
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden','true');
    clearInterval(state.demoTimer);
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

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }

  function openLightbox(index) {
    if (!state.filtered.length) return;
    state.lightboxIndex = Math.max(0,Math.min(index,state.filtered.length-1));
    const item = state.filtered[state.lightboxIndex];
    $('#lightboxImage').src = item.src;
    $('#lightboxImage').alt = item.alt;
    $('#lightboxTitle').textContent = item.title;
    $('#lightboxDescription').textContent = item.description;
    const modal = $('#lightbox');
    modal.classList.add('open');
    modal.setAttribute('aria-hidden','false');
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
    modal.setAttribute('aria-hidden','true');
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
    $('#commandCopyStatus').textContent = ok ? 'COPIED ✓' : 'COPY FAILED';
    $('#copyInstallCommand').innerHTML = ok ? '<span>✓</span> Installer command copied' : '<span>!</span> Select command above';
    showToast(ok ? 'Installer command copied to clipboard.' : 'Copy was unavailable — select the command text manually.');
    setTimeout(() => {
      $('#commandCopyStatus').textContent = 'CLICK TO COPY';
      $('#copyInstallCommand').innerHTML = '<span>⌘</span> Copy one-line installer';
    }, 2600);
  }

  function formatDate(value) {
    try { return new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}).format(new Date(value)); }
    catch (_) { return value || 'Date not available'; }
  }

  async function loadLatestRelease() {
    const heroText = $('#heroReleaseText');
    const releaseTitle = $('#releaseTitle');
    const releaseDescription = $('#releaseDescription');
    const releaseStatus = $('#releaseStatus');
    const releaseButton = $('#releaseDownloadButton');
    const releaseButtonText = $('#releaseButtonText');
    try {
      const response = await fetch(RELEASE_API,{headers:{Accept:'application/vnd.github+json'},cache:'no-store'});
      if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
      const releases = await response.json();
      const release = Array.isArray(releases) ? releases.filter(item => !item.draft).sort((a,b) => new Date(b.published_at || b.created_at)-new Date(a.published_at || a.created_at))[0] : null;
      if (!release) {
        throw new Error('No published release found');
      }
      const assets = Array.isArray(release.assets) ? release.assets : [];
      const zipAsset = assets.find(asset => /\.zip$/i.test(asset.name) && /(electron|dwut)/i.test(asset.name)) || assets.find(asset => /\.zip$/i.test(asset.name));
      heroText.textContent = `Latest published release: ${release.tag_name || release.name || 'release'} · ${formatDate(release.published_at || release.created_at)}`;
      if (zipAsset && zipAsset.browser_download_url) {
        releaseTitle.textContent = `${release.name || release.tag_name} is available`;
        releaseDescription.textContent = `${zipAsset.name} · ${formatBytes(zipAsset.size)} · published ${formatDate(release.published_at || release.created_at)}`;
        releaseStatus.textContent = 'DOWNLOAD READY';
        releaseStatus.style.color = 'var(--green)';
        releaseButton.href = zipAsset.browser_download_url;
        releaseButton.removeAttribute('aria-disabled');
        releaseButton.classList.remove('button-disabled');
        releaseButtonText.textContent = `Download ${release.tag_name || 'latest'}`;
        releaseButton.setAttribute('download','');
      } else {
        releaseTitle.textContent = `${release.tag_name || 'Latest release'} is published`;
        releaseDescription.textContent = 'No suitable DWUT ZIP asset was found in this release. Open GitHub to view its files.';
        releaseStatus.textContent = 'NO ZIP ASSET';
        releaseStatus.style.color = '#edbf7b';
        releaseButton.href = release.html_url || RELEASES_URL;
        releaseButton.removeAttribute('download');
        releaseButtonText.textContent = 'View release files';
      }
    } catch (error) {
      heroText.textContent = 'Release status is read directly from GitHub when available.';
      releaseTitle.textContent = error.message.includes('No published release') ? 'No published release found yet' : 'Could not check GitHub Releases';
      releaseDescription.textContent = 'The release link remains available; the one-line installer is shown below. No download file is assumed.';
      releaseStatus.textContent = 'CHECK RELEASES';
      releaseStatus.style.color = '#edbf7b';
      releaseButton.href = RELEASES_URL;
      releaseButton.removeAttribute('download');
      releaseButtonText.textContent = 'View GitHub releases';
    }
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes)) return 'File size n/a';
    const units = ['B','KB','MB','GB'];
    let value = bytes, unit = 0;
    while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
    return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
  }

  function setupObservers() {
    const elements = $$('.reveal');
    if (!('IntersectionObserver' in window)) { elements.forEach(element => element.classList.add('visible')); return; }
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
    }),{threshold:.08});
    elements.forEach(element => observer.observe(element));
    document.body.classList.add('js-ready');
  }

  function setupMobileNav() {
    const toggle = $('#mobileMenuToggle');
    const nav = $('#mainNav');
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded',String(open));
      toggle.setAttribute('aria-label',open ? 'Close navigation' : 'Open navigation');
    });
    $$('a',nav).forEach(link => link.addEventListener('click',() => { nav.classList.remove('open'); toggle.setAttribute('aria-expanded','false'); }));
  }

  function setupEvents() {
    $('#copyInstallCommand').addEventListener('click',copyInstallCommand);
    $('#simulatorActionButton').addEventListener('click',() => openDemoModal(false));
    $('#simulatorInfoButton').addEventListener('click',() => openDemoModal(true));
    $('#demoModalClose').addEventListener('click',closeDemoModal);
    $('#demoModalDone').addEventListener('click',closeDemoModal);
    $('#demoModal').addEventListener('click',event => { if (event.target.id === 'demoModal') closeDemoModal(); });
    $('#lightboxClose').addEventListener('click',closeLightbox);
    $('#lightboxPrev').addEventListener('click',() => moveLightbox(-1));
    $('#lightboxNext').addEventListener('click',() => moveLightbox(1));
    $('#lightbox').addEventListener('click',event => { if (event.target.id === 'lightbox') closeLightbox(); });
    $('#gallerySearch').addEventListener('input',event => { state.query = event.target.value; renderGallery(); });
    $$('.filter-chip').forEach(button => button.addEventListener('click',() => setGalleryFilter(button.dataset.filter)));
    $$('[data-gallery-filter]').forEach(link => link.addEventListener('click',() => setGalleryFilter(link.dataset.galleryFilter)));
    $$('[data-preview-page]').forEach(button => button.addEventListener('click',() => {
      selectPreviewPage(button.dataset.previewPage);
      $('#preview').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',block:'start'});
    }));
    document.addEventListener('keydown',event => {
      if (event.key === 'Escape') { closeLightbox(); closeDemoModal(); }
      if ($('#lightbox').classList.contains('open') && event.key === 'ArrowLeft') moveLightbox(-1);
      if ($('#lightbox').classList.contains('open') && event.key === 'ArrowRight') moveLightbox(1);
    });
    setupMobileNav();
  }

  function setupReleaseRefresh() {
    loadLatestRelease();
    // Recheck while the page remains open; deployments do not need an edit for every release.
    setInterval(loadLatestRelease, 10 * 60 * 1000);
  }

  function init() {
    $('#installCommandText').textContent = INSTALL_COMMAND;
    renderSimulatorNav();
    selectPreviewPage('dashboard');
    renderGallery();
    setupEvents();
    setupObservers();
    setupReleaseRefresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
