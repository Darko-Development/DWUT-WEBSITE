/*
 * DWUT V11 browser-preview bridge.
 * This file replaces only the Electron preload/backend connection. The renderer,
 * styles, page factories, controls and original Slime implementation remain the
 * app's own files. All calls are local fixtures; no Windows APIs or commands run.
 */
(() => {
  'use strict';
  const listeners = new Map();
  const emit = (name, data) => {
    (listeners.get(name) || []).forEach(fn => { try { fn(data); } catch (e) { console.error('[DWUT demo event]', name, e); } });
    (listeners.get('*') || []).forEach(fn => { try { fn(name, data); } catch {} });
    window.dispatchEvent(new CustomEvent('dwut-preview-event', { detail: { name, data } }));
  };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const config = {
    theme: 'dark', window_width: 1100, window_height: 740, sidebar_collapsed: false,
    start_page: 'dashboard', ui_font: 'Segoe UI Variable', ui_font_scale: 1,
    ui_text_color: '', ui_font_mono: '', ui_text_colors: {}, dashboard_refresh_ms: 2000,
    show_gpu_stats: true, power_mode: '', restore_on_game_close: true, fps_unlock_target: 240,
    proxy_timeout_s: 10, proxy_max_workers: 50, proxy_default_region: 'any',
    proxy_default_protocol: 'any', proxy_default_anonymity: 'elite', auto_restore_point: true,
    confirm_destructive: true, vpn_autostart: false, hotkey_taskmgr: true, hotkey_run: true,
    vpn_prefs: {}, netmon_prefs: {}, log_level: 'INFO', log_max_bytes: 5242880,
    log_backup_count: 3, is_admin: true, python: '3.12.7', logs_dir: 'C:\\DWUT-Demo\\Logs',
    backups_dir: 'C:\\DWUT-Demo\\Backups', version: '11.0.0',
  };
  const snap = {
    cpu_pct: 24.8, cpu_freq_mhz: 4180, cpu_core_count: 16, cpu_name: 'AMD Ryzen 7 7800X3D',
    ram_pct: 48.6, ram_used_gb: 15.6, ram_total_gb: 32, ram_avail_gb: 16.4,
    disk_pct: 62.4, disk_free_gb: 712, disk_total_gb: 1863, disk_active_pct: 3.2,
    disk_read_mb_s: 0.4, disk_write_mb_s: 1.8, uptime: 86400 * 3 + 7200,
    is_admin: true, windows_version: 'Windows 11 Pro · Build 22631', hostname: 'DWUT-DEMO',
    pending_reboot: false, cpu_temp_c: 48, cpu_temp_src: 'Demo hardware sensors',
    gpu: { name: 'NVIDIA GeForce RTX 4070', usage_pct: 38, temp_c: 56, vram_used_mb: 4210, vram_total_mb: 12288, source: 'nvml' },
    net: { bytes_sent: 897654321, bytes_recv: 9876543210, send_rate_kbps: 210, recv_rate_kbps: 1820, send_mbps: .21, recv_mbps: 1.82 },
  };
  const healthSummary = { total: 96, cpu: 98, ram: 96, disk: 94, uptime: 97, label: 'Excellent' };
  const tweaks = [
    ['disable_telemetry','Disable diagnostic telemetry','essential'],['disable_ads','Disable Windows suggestions and ads','essential'],
    ['disable_background_apps','Limit background apps','essential'],['enable_storage_sense','Enable Storage Sense','essential'],
    ['disable_delivery_opt','Disable Delivery Optimization peer sharing','advanced'],['disable_copilot','Disable Copilot integration','advanced'],
    ['show_file_extensions','Show file extensions','preference'],['show_hidden_files','Show hidden files','preference'],
    ['classic_context_menu','Classic context menu','preference'],['disable_mouse_accel','Disable mouse acceleration','gaming'],
  ].map(([key,name,category])=>({key,name,desc:`Demo option for ${name.toLowerCase()}. No Windows setting is changed in this browser preview.`,category,recommended:category==='essential',severity:category==='advanced'?'medium':'low',default:category==='essential'}));
  const sysopts = ['disable_hibernation','disable_game_dvr','disable_power_throttling','disable_telemetry','disable_scheduled_tasks','disable_edge_background','disable_widgets','disable_copilot','disable_ads','winget_update'].map((key)=>({key,name:key.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase()),desc:'Optional system optimization shown for demonstration.'}));
  const bloatEntries = [
    ['Microsoft.BingWeather','Microsoft','Weather','Weather app'],['Microsoft.GetHelp','Microsoft','Get Help','Support app'],
    ['Microsoft.Getstarted','Microsoft','Tips','Windows tips'],['Microsoft.MicrosoftSolitaireCollection','Microsoft','Solitaire','Games bundle'],
    ['Microsoft.People','Microsoft','People','Contacts app'],['Microsoft.PowerAutomateDesktop','Microsoft','Power Automate','Automation client'],
    ['Microsoft.WindowsFeedbackHub','Microsoft','Feedback Hub','Feedback app'],['Microsoft.ZuneMusic','Microsoft','Groove Music','Media app'],
    ['Microsoft.XboxApp','Microsoft','Xbox','Xbox app'],['Microsoft.YourPhone','Microsoft','Phone Link','Phone integration'],
  ].map(([pkg,vendor,name,desc])=>({pkg,vendor,name,desc,priority:'Low',kind:'app'}));
  const phaseNames = ['System preparation','Temporary files','Windows cleanup','Application cleanup','Component maintenance','Network maintenance','Final checks'];
  const cleanerPhases = phaseNames.map((name,i)=>({number:i+1,name,description:`Demo phase ${i+1}: ${name}.`,steps:[
    {id:`p${i+1}_a`,label:['Create restore point','User temp files','Windows temp files','Application caches','Component store','DNS resolver cache','Final status'][i],auto:true,win10:true,win11:true,enabled:true},
    {id:`p${i+1}_b`,label:['Capture current configuration','Thumbnail cache','Update cache','Browser cache','Old component versions','Network stack report','Write activity summary'][i],auto:true,win10:true,win11:true,enabled:true},
  ]}));
  const issueList = [
    ['Orphaned application reference','Unused uninstall registry reference','Low'],
    ['Missing shared component reference','A stale application registration was found','Medium'],
    ['Invalid file association','An outdated file handler is registered','Low'],
    ['Obsolete startup reference','A removed app left a startup entry','Medium'],
  ].map(([description,detail,priority],i)=>({i,description,detail,priority}));
  const diskCats = [
    ['temp','Temporary files',640,'Windows and user temporary files'],['cache','Application caches',420,'Common application cache files'],
    ['logs','Old log files',180,'Older diagnostic and log files'],['update','Windows update cache',720,'Downloaded update cache'],
    ['thumbs','Thumbnail cache',95,'Thumbnail database cache'],['recycle','Recycle Bin',128,'Items in the Recycle Bin'],
  ].map(([key,name,estimated_mb,description])=>({key,name,estimated_mb,description,checked:true,group:'system'}));
  const games = [
    {id:'minecraft',name:'Minecraft Java Edition',publisher:'Mojang',launcher:'Minecraft Launcher',exe_name:'javaw.exe',exe:'javaw.exe',appid:null,applied:false},
    {id:'fortnite',name:'Fortnite',publisher:'Epic Games',launcher:'Epic Games Launcher',exe_name:'FortniteClient-Win64-Shipping.exe',exe:'FortniteClient-Win64-Shipping.exe',appid:null,applied:false},
    {id:'roblox',name:'Roblox',publisher:'Roblox Corporation',launcher:'Roblox Player',exe_name:'RobloxPlayerBeta.exe',exe:'RobloxPlayerBeta.exe',applied:false},
  ];
  const catalog = { os: [
    {id:'win11',name:'Windows 11',family:'Windows',version:'11',arch:'x64',url:'#'},
    {id:'win10',name:'Windows 10',family:'Windows',version:'10',arch:'x64',url:'#'},
    {id:'ubuntu',name:'Ubuntu 24.04 LTS',family:'Linux',version:'24.04',arch:'x64',url:'#'},
    {id:'mint',name:'Linux Mint',family:'Linux',version:'22',arch:'x64',url:'#'},
    {id:'fedora',name:'Fedora Workstation',family:'Linux',version:'41',arch:'x64',url:'#'},
    {id:'debian',name:'Debian',family:'Linux',version:'12',arch:'x64',url:'#'},
  ], groups:[{name:'Windows',items:['win11','win10']},{name:'Linux',items:['ubuntu','mint','fedora','debian']}] };
  // Disk Manager fixtures follow the real page's byte-based inventory schema.
  // All operations remain routed to the no-op simulator below.
  const demoDrives = [
    {number:0,name:'Samsung SSD 990 PRO',size:1000204886016,bus:'NVMe',style:'GPT',has_windows:true,offline:false,readonly:false,health:'Healthy',
      can:{init:false,wipe:false,create:false},protected_why:'Protected system disk — Windows and boot partitions are present.',
      partitions:[
        {number:1,kind:'efi',label:'EFI System',letter:'',fs:'FAT32',size:272629760,offset:1048576,vsize:272629760,free:190000000,hidden:true,can:{resize:false,label:false,letter:false,format:false,delete:false},why:'EFI boot partition is protected.'},
        {number:2,kind:'windows',label:'Windows',letter:'C',fs:'NTFS',size:966367641600,offset:273678336,vsize:966367641600,free:712000000000,hidden:false,can:{resize:true,label:true,letter:false,format:false,delete:false},why:'The active Windows volume cannot be erased or deleted.'},
        {number:3,kind:'recovery',label:'Recovery',letter:'',fs:'NTFS',size:1073741824,offset:966641319936,vsize:1073741824,free:480000000,hidden:true,can:{resize:false,label:false,letter:false,format:false,delete:false},why:'Recovery partition protected in this demo.'}
      ],gaps:[{offset:967714578432,size:32490188800}]},
    {number:1,name:'WD Black SN850X',size:2000398934016,bus:'NVMe',style:'GPT',has_windows:false,offline:false,readonly:false,health:'Healthy',
      can:{init:false,wipe:true,create:true},protected_why:'',
      partitions:[{number:1,kind:'data',label:'Games',letter:'D',fs:'NTFS',size:1800000000000,offset:1048576,vsize:1800000000000,free:900000000000,hidden:false,can:{resize:true,label:true,letter:true,format:true,delete:true},why:''}],
      gaps:[{offset:1800001048576,size:200397885440}]}
  ];
  const targetGames = {games,presets:{performance:{name:'Performance',nv:{power:'prefer_max'},amd:{}},balanced:{name:'Balanced',nv:{},amd:{}},quality:{name:'Quality',nv:{quality:'high'},amd:{}}},schema:{},amd_schema:{},nvidia:true,amd:true};
  let vpnState = {on:false,busy:false,status:'off',server:'Automatic (free network)',ip:'',profile:'',opts:{kill_switch:true,dns_protect:true,ipv6_block:true,browser_protect:true,auto_reconnect:true}};
  let netState = null;
  let proxyActive = '';
  let proxyFetched = false;
  let proxyRows = [];
  const conn = (proc,proto,remote,port,threat=0)=>({proc,proto,status:'ESTABLISHED',l:'192.168.1.25',lm:false,r:remote,rm:false,port,threat,reason:threat?'Unusual remote endpoint':'Normal connection',age:120});
  const mkNet = () => ({running:true,filter:'all',nets:{
    vpn:{key:'vpn',label:'VPN',present:false,detail:'No VPN adapter is currently connected.',down:0,up:0,total:0,warn:0,danger:0,watch:0,hist_down:[],hist_up:[],session:null,adapters:[],listen:[],devices:[],conns:[],apps:[]},
    proxy:{key:'proxy',label:'Proxy',present:false,detail:'No system proxy is configured.',down:0,up:0,total:0,warn:0,danger:0,watch:0,hist_down:[],hist_up:[],conns:[],apps:[]},
    lan:{key:'lan',label:'Wi-Fi / Ethernet',present:true,detail:'Intel Wi-Fi 6E AX210 · 1.2 Gbps',down:1.82,up:.21,total:4,warn:0,danger:0,watch:0,hist_down:[.3,.5,.2,1,1.5,1.8],hist_up:[.1,.2,.15,.21,.25,.21],session:{down_b:823456789,up_b:123456789,peak_down:8.8,peak_up:1.6,since:Date.now()/1000-3800},adapters:[{label:'Wi-Fi',speed:1200,ip:'192.168.1.25',mac:'02:00:00:00:00:25',name:'Intel Wi-Fi 6E AX210'}],listen:[{proc:'System',proto:'TCP',port:445,service:'SMB',addr:'0.0.0.0',am:false,exposed:false}],devices:[{name:'Home Router',ip:'192.168.1.1',mac:'02:00:00:00:00:01',gateway:true,new:false,random:false},{name:'This PC',ip:'192.168.1.25',mac:'02:00:00:00:00:25',you:true,new:false}],dev_scanning:false,dev_scanned:Date.now()/1000-3600,conns:[conn('chrome.exe','TCP','142.250.72.14',443),conn('Discord.exe','TCP','162.159.134.234',443),conn('steam.exe','TCP','23.45.67.89',443),conn('OneDrive.exe','TCP','13.107.42.12',443)],apps:[{proc:'chrome.exe',down:1.2,up:.08,total:4},{proc:'Discord.exe',down:.4,up:.1,total:2}]}
  },targets:[{id:'cloudflare',text:'1.1.1.1',ip:'1.1.1.1',mine:false,up:true,rtt:14,hist:[14,15,14,13,14],live:[]}],events:[{time:Date.now()/1000-60,title:'New device discovered',detail:'A new network device was found on the LAN.',risk:0}],blocked:[],prefs:{nets:{vpn:true,proxy:true,lan:true},cols:3}});
  const dispatchAction = (method,params) => {
    // Every operation below is synthetic. We deliberately do not invoke native APIs.
    const ok = {ok:true,success:true,message:'Demo action completed. No Windows setting or file was changed.',note:'Simulated successfully — host system untouched.'};
    if (method==='proxy.fetch') {
      const preview=['203.0.113.10:8080  HTTP  DE  42ms','203.0.113.20:1080  SOCKS5  NL  58ms','203.0.113.30:1080  SOCKS5  CA  31ms'];
      setTimeout(()=>{proxyFetched=true;emit('proxy.fetch_done',{count:12,sources_total:90,sources_ok:84,sources_failed:6,source_errors:{timeout:4,blocked:2},preview});},650);
      return ok;
    }
    if (method==='proxy.check') {
      const rows=[
        {address:'203.0.113.30:1080',protocol:'SOCKS5',https:'Yes',country:'Canada',latency:31,throughput:'12.4 MB/s',jitter:'3 ms',anonymity:'Elite',score:98,tier:'gaming',yt:true,elite:true},
        {address:'203.0.113.20:1080',protocol:'SOCKS5',https:'Yes',country:'Netherlands',latency:58,throughput:'8.1 MB/s',jitter:'5 ms',anonymity:'Elite',score:92,tier:'excellent',yt:true,elite:true},
        {address:'203.0.113.10:8080',protocol:'HTTP',https:'Yes',country:'Germany',latency:88,throughput:'4.2 MB/s',jitter:'9 ms',anonymity:'Anonymous',score:76,tier:'good',yt:true,elite:false}
      ];
      proxyRows=rows;
      setTimeout(()=>{emit('proxy.check_progress',{completed:12,total:12,working:3,msg:'Demo check: verified 3 sample proxies'});emit('proxy.batch',rows);emit('proxy.check_done',{total:12,gaming:1,excellent:1,youtube:3,good:1,fair:0,rejected:9,elite:2,working:3,limit:150,min_speed:1,best_ping:31,scanned:12,elapsed:1.2,reasons:{dead:9},skipped_ports:0,relaxed:0,stopped:false});},700);
      return ok;
    }
    if (method==='proxy.enable' || method==='proxy.connect_best') { proxyActive=params?.ip?`${params.ip}:${params.port||8080}`:'203.0.113.30:1080'; emit('proxy.connect_progress','Connected to sample proxy (demo).'); return {ok:true,message:'Connected to sample proxy. No system proxy was changed.'}; }
    if (method==='proxy.disconnect' || method==='proxy.stop') { proxyActive=''; return ok; }
    if (method==='proxy.export') return {count:proxyRows.length,text:proxyRows.map(r=>r.address).join('\n')};
    if (method==='proxy.import') { proxyFetched=true; return {ok:true,count:3,added:3,duplicates:0,invalid:0,message:'3 sample proxies imported.'}; }
    if (method==='proxy.chain_candidates') { const used=params?.used||[]; const all=['203.0.113.30:1080','203.0.113.20:1080','203.0.113.10:8080']; const addrs=all.filter(a=>!used.includes(a)).slice(0,params?.limit||1); return {none:!proxyRows.length,addrs}; }
    if (method==='proxy.chain_info') return (params?.addrs||[]).map((address,i)=>({address,proto:i===2?'HTTP':'SOCKS5',latency:`${31+i*14} ms`}));
    if (method==='proxy.chain_test') return {success:true,exit_ip:'198.51.100.24',exit_ms:'104 ms',hops:(params?.nodes||[]).map(n=>[n,true])};
    if (method==='vpn.connect' || method==='vpn.reconnect') { vpnState={...vpnState,on:true,busy:false,status:'connected',server:'Automatic · Demo server',server_name:'Demo exit · Frankfurt',ip:'198.51.100.24',city:'Frankfurt',country:'Germany',latency:22,since:Date.now()/1000,notes:['Browser simulation only — no tunnel or firewall rules were created.']}; emit('vpn.state',vpnState); emit('vpn.progress',{value:1,status:'Connected (demo)'}); return ok; }
    if (method==='vpn.disconnect' || method==='vpn.panic') { vpnState={...vpnState,on:false,busy:false,status:'off',ip:'',city:'',country:'',since:null,notes:[]}; emit('vpn.state',vpnState); return ok; }
    if (method==='vpn.change_server') { vpnState.server='Demo server · Frankfurt'; emit('vpn.state',vpnState); return true; }
    if (method==='cleaner.start' || method==='cleaner.quick') {
      const steps=(params?.steps||['temp','cache','logs']).map((id,i)=>({id,label:`${id} (demo)`,state:'wait'}));
      emit('cleaner.started',{steps:steps.length});
      steps.forEach((s,i)=>setTimeout(()=>{emit('cleaner.phase_start',{num:Math.min(7,i+1),name:phaseNames[Math.min(6,i)]});emit('cleaner.step_start',{id:s.id,label:s.label});emit('cleaner.log',`[DEMO] ${s.label}`);emit('cleaner.step_done',{id:s.id,label:s.label,success:true});emit('cleaner.phase_done',{num:Math.min(7,i+1),name:phaseNames[Math.min(6,i)]});},250+i*420));
      setTimeout(()=>emit('cleaner.done',{ok:steps.length,total:steps.length,completed:true,files_deleted:124,mb_freed:486.2}),250+steps.length*420);
      return ok;
    }
    if (method==='oneclick.start') {
      const steps=['restore','debloat','cleanup','memory','gpu','tweaks','system','repair','network'].map((id,i)=>({id,label:['Create restore point','Review selected apps','Clean and optimize drives','Optimize memory','Graphics settings','Apply selected tweaks','System optimizations','System repair','Network stack'][i],state:'wait'}));
      setTimeout(()=>{emit('oneclick.log','[DEMO] Starting simulated 1 Click workflow.'); steps.forEach((s,i)=>setTimeout(()=>emit('oneclick.step',{id:s.id,label:s.label,state:'ok',idx:i,total:steps.length,note:'Demo'}),i*360));setTimeout(()=>emit('oneclick.done',{ok:steps.length,total:steps.length,results:steps.map(s=>({...s,state:'ok'}))}),steps.length*360+100);},80);
      return {ok:true,steps};
    }
    if (method==='health.scan') { const id='demo-health-scan'; const keys=['cpu','memory','storage','gpu','battery','thermal','network','firmware','drivers','windows']; keys.forEach((key,i)=>{setTimeout(()=>emit('health.progress',{scan:id,state:'start',key}),100+i*175);setTimeout(()=>emit('health.progress',{scan:id,key,cards:healthResult.cards.filter(c=>c.category===key)}),250+i*175);}); setTimeout(()=>emit('health.done',{scan:id,ok:true,result:healthResult}),2300);return {ok:true,scan:id}; }
    if (method==='debloat.remove') { setTimeout(()=>emit('debloat.progress',{pct:1,step:'Simulating selected app removal…'}),100);setTimeout(()=>emit('debloat.done',{applied:(params?.entries||[]).length,failed:[],total:(params?.entries||[]).length,results:[]}),800);return ok; }
    if (method==='usb.start' || method==='usb.restore' || method==='usb.backup' || method==='usb.ventoy_isos') { const stages=['download','checksum','prepare','write','verify']; let i=0; const t=setInterval(()=>{const stage=stages[i];emit('usb.log',`[DEMO] ${stage}: sample operation only`);emit('usb.progress',{overall:(i+1)/stages.length,stage,stages,msg:['Preparing an example OS image','Verifying the example checksum','Preparing a virtual USB workflow','Simulating the write stage','Verifying simulated output'][i],stage_frac:1});i++;if(i===stages.length){clearInterval(t);emit('usb.done',{ok:true,message:'Demo complete. No USB device was accessed or changed.'});}},360);return ok; }
    if (method==='vm.start') { const stages=['vbox','create','start']; stages.forEach((stage,i)=>setTimeout(()=>{emit('vm.log',`[DEMO] ${stage}: simulation only`);emit('vm.progress',{overall:(i+1)/stages.length,stage,stages,msg:['Preparing the VirtualBox example','Creating a sample VM configuration','Starting a demo virtual-machine walkthrough'][i],stage_frac:1});},180+i*400)); setTimeout(()=>emit('vm.done',{ok:true,message:'Demo VM ready. No hypervisor was installed and no VM was created.',guide:{title:'Demo VM ready',software:'VirtualBox (simulation)',specs:['4 CPU cores','8 GB RAM','80 GB virtual disk'],steps:['In a real installation, the hypervisor would be prepared.','The ISO would be downloaded and verified.','The VM would be created with the selected settings.'],folder:'C:\\DWUT-Demo\\VMs'}}),1550);return ok; }
    if (method==='disks.run') {
      const op=String(params?.op||'disk operation');
      emit('disks.progress',{text:`Demo: ${op} in progress…`});
      setTimeout(()=>emit('disks.done',{ok:true,message:`Demo ${op} completed. No partition, file system or disk was changed.`}),850);
      return {ok:true,message:'Simulated disk operation started.'};
    }
    if (method==='cleaner.manual_launch') { const id=params?.step_id||'manual-tool'; setTimeout(()=>emit('cleaner.tool_status',{id,ready:true,text:'Demo step is ready. No external tool was launched.',detail:'This browser preview does not download or execute third-party scanners.'}),180); return ok; }
    if (method==='cleaner.manual_reply') return true;
    if (method==='tools.open') { emit('demo.notice',{message:`${params?.name||'Windows tool'} would open on Windows. No external process was launched.`}); return {ok:true,message:'Simulated tool launch.'}; }
    if (method==='tools.startup_list') return [{i:0,name:'Discord',enabled:true,impact:'High',location:'Current user startup',command:'Discord.exe --start-minimized'},{i:1,name:'OneDrive',enabled:true,impact:'Medium',location:'Current user startup',command:'OneDrive.exe /background'},{i:2,name:'Steam Client Bootstrapper',enabled:true,impact:'High',location:'Current user startup',command:'steam.exe -silent'}];
    if (method==='tools.startup_set') { const n=(params?.indices||[]).length; emit('demo.notice',{message:`Simulated: ${n} startup item(s) would be disabled. Windows was not changed.`}); return n; }
    if (method==='health.restart' || method==='bios.restart_uefi') { emit('demo.notice',{message:'Restart is disabled in the browser preview. No restart request was sent.'}); return ok; }
    if (method==='os.open_folder' || method==='os.open_path' || method==='os.open_url' || method==='os.write_text') { emit('demo.notice',{message:'This Windows action is represented for preview only; nothing was opened or written.'}); return ok; }
    if (method==='games.launch' || method==='games.open_inspector' || method==='dashboard.install_gpu' || method==='cosmetics.audio' || method==='cosmetics.import_asset') { emit('demo.notice',{message:'This action is shown in the app but disabled in the safe browser simulation.'}); return ok; }
    if (method==='gaming.boost_apply') { emit('gaming.boost_progress',{step:'Simulating selected Game Booster settings…'});setTimeout(()=>emit('gaming.boost_changed',{active:true,game:'Demo Game',services_stopped:[],notes:['Browser preview only — no process priority changed.']}),500);return ok; }
    if (method==='gaming.boost_restore') { emit('gaming.boost_changed',{active:false,game:'',services_stopped:[],notes:['Demo settings restored.']});return ok; }
    if (method==='tools.disk_clean' || method==='tools.reg_clean' || method==='optimizer.apply_features' || method==='optimizer.install_win_features' || method==='games.apply' || method==='games.remove' || method==='bios.tweak' || method==='drivers.update' || method==='health.fix' || method==='health.driver_install' || method==='disks.run' || method==='debloat.apply_privacy' || method==='debloat.recall_disable' || method==='usb.delete_iso' || method==='vpn.profile_import' || method==='vpn.profile_remove') return ok;
    if (method==='call') return {ok:true,files_deleted:32,mb_freed:186.4,duration_s:1.2,notes:['Demo operation completed; no host action was run.']};
    if (method==='oneclick.cancel' || method==='cleaner.control' || method==='usb.cancel' || method==='usb.continue') return true;
    if (method==='tbok.run') { emit('demo.notice',{message:'TBOK would open in a separate console in the Windows app. Nothing was launched here.'}); return ok; }
    if (method==='netmon.start') { if(netState)netState.running=true; return ok; }
    if (method==='netmon.stop') { if(netState)netState.running=false; return ok; }
    if (method==='netmon.allow' || method==='netmon.unblock') { emit('demo.notice',{message:'Demo rule updated. No firewall rule was changed.'}); return ok; }
    if (method==='netmon.block') { emit('demo.notice',{message:'Demo block action recorded. No firewall rule was created.'}); return ok; }
    if (method==='netmon.device_trust') { const d=netState?.nets?.lan?.devices?.find(x=>x.ip===params?.ip); if(d)d.trusted=true; return ok; }
    if (method==='netmon.set_prefs') { if(netState)netState.prefs={...netState.prefs,...(params?.prefs||params)}; return ok; }
    if (method==='netmon.target_remove') { if(netState)netState.targets=netState.targets.filter(t=>t.id!==params?.id); return ok; }
    if (method==='netmon.target_scan' || method==='netmon.autostart_run') { emit('demo.notice',{message:'Network monitor demo action completed. No system service or monitor was changed.'}); return ok; }
    if (method==='netmon.target_add') { if(netState)netState.targets.push({id:'demo-target-'+Date.now(),text:params?.text||'example.com',ip:'203.0.113.10',mine:true,up:true,rtt:22,hist:[22,21,23],live:[]}); return ok; }
    if (method==='vpn.autostart_set') { config.vpn_autostart=!!params?.on; return true; }
    if (method==='vpn.autostart_run' || method==='vpn.startup_enable_existing') { config.vpn_autostart=true; return ok; }
    if (method==='vpn.profile_select') { vpnState.profile=params?.id||'demo-frankfurt'; vpnState.server='Frankfurt · Demo'; emit('vpn.state',vpnState); return ok; }
    if (method==='vpn.set_opts') { Object.assign(vpnState.opts,params?.opts||{}); return ok; }
    return ok;
  };
  const healthCategories = [
    ['cpu','Processor',98,'AMD','Ryzen 7 7800X3D'],['memory','Memory',96,'Corsair','Vengeance DDR5'],
    ['storage','Storage',94,'Samsung','990 PRO NVMe'],['gpu','Graphics',97,'NVIDIA','GeForce RTX 4070'],
    ['battery','Battery',null,'','Not present on desktop'],['thermal','Cooling & Thermals',95,'ASUS','ROG cooling telemetry'],
    ['network','Network',96,'Intel','Wi-Fi 6E AX210'],['firmware','Motherboard & Firmware',98,'ASUS','ROG STRIX B650E-F'],
    ['drivers','Drivers & Devices',94,'NVIDIA / Intel','Current demo driver set'],['windows','Windows',95,'Microsoft','Windows 11 Pro 23H2']
  ];
  const healthCards = healthCategories.filter(c=>c[2]!=null).map(([category,name,score,brand,model])=>({
    key:category,category,name,subtitle:'Example hardware and Windows readings',score,label:score>=95?'Excellent':'Good',status:score>=95?'excellent':'good',brand,model,
    identity:[{label:'Source',value:'Illustrative demo fixture'},{label:'Status',value:'Sample values'}],
    metrics:[{label:'Health',value:`${score}/100`,score,note:'Sample score only'},{label:'Status',value:'Healthy sample',score:null,note:'Not read from a real PC'}],
    findings:[]
  }));
  const healthResult = {
    overall:{score:96,label:'Excellent',categories:healthCards.map(c=>({key:c.category,score:c.score}))},
    cards:healthCards,findings:[],inventory:[{group:'CPU',brand:'AMD',model:'Ryzen 7 7800X3D',detail:'Demo fixture'},{group:'GPU',brand:'NVIDIA',model:'GeForce RTX 4070',detail:'Demo fixture'},{group:'Memory',brand:'Corsair',model:'32 GB DDR5',detail:'Demo fixture'}],
    duration:2.3,finished:'Demo scan',admin:true,created_at:new Date().toISOString()
  };
  function mock(method, params={}) {
    switch (method) {
      case 'config.get': return {...config};
      case 'config.set': Object.assign(config,params.values||{}); return {ok:true};
      case 'system.os_info': return {name:'Windows 11 Pro',version:'23H2',build:'22631',edition:'Professional',arch:'64-bit',is_home:false,windows_version:'Windows 11 Pro',product_name:'Windows 11 Pro'};
      case 'dashboard.snapshot': return {snap:{...snap},health:{...healthSummary}};
      case 'speedtest.run': { emit('speedtest.progress',{value:.3,status:'Measuring download…'});setTimeout(()=>emit('speedtest.progress',{value:.7,status:'Measuring upload…'}),450);setTimeout(()=>emit('speedtest.progress',{value:1,status:'Complete'}),900);return {ok:true,latency:14,ping:14,download:412.8,upload:68.4,download_mbps:412.8,upload_mbps:68.4}; }
      case 'oneclick.static': return {bloat:bloatEntries,tweaks,sysopt:sysopts,is_win11:true,running:false,power_active:'Balanced',has_battery:false,visual:{} };
      case 'oneclick.state': return {running:false,steps:[],log:[]};
      case 'optimizer.static': return {features:tweaks,win_features:[{key:'netfx3',name:'.NET Framework 3.5',desc:'Legacy application compatibility.'},{key:'virtualmachineplatform',name:'Virtual Machine Platform',desc:'Required by selected virtualization features.'},{key:'wsl',name:'Windows Subsystem for Linux',desc:'Run Linux environments on Windows.'}],dns_presets:['Cloudflare (1.1.1.1)','Google (8.8.8.8)','Quad9 (9.9.9.9)'],tools:[['Command Prompt','Open a command shell'],['PowerShell','Open PowerShell'],['Group Policy','Edit local group policy'],['Local Security Policy','Manage local security'],['Performance Options','Adjust Windows visual effects']],is_win11:true};
      case 'optimizer.power_state': return [false,false];
      case 'debloat.static': return {bloat:{'Windows 11':bloatEntries,'Windows 10':bloatEntries},privacy:[{key:'disable_ad_id',name:'Disable advertising ID',desc:'Reduce app-based advertising personalization.',default:true},{key:'disable_telemetry',name:'Reduce diagnostic data',desc:'Adjust optional diagnostic data settings.',default:false},{key:'disable_location',name:'Disable location access',desc:'Turn off location access for apps.',default:false},{key:'disable_feedback',name:'Disable feedback prompts',desc:'Reduce Windows feedback prompts.',default:true}],is_win11:true,os:'Windows 11'};
      case 'debloat.scan': return Object.fromEntries(bloatEntries.map(e=>[e.pkg.toLowerCase(),true]));
      case 'debloat.icons': return {};
      case 'debloat.recall_status': return {available:true,enabled:true,disabled:false,status:'Available (demo)'};
      case 'debloat.restore_point': case 'debloat.open_restore': return true;
      case 'vpn.state': return {...vpnState,opts:{...vpnState.opts}};
      case 'vpn.profiles': return {profiles:[{id:'demo-frankfurt',name:'Frankfurt · Demo',cc:'DE'}],selected:''};
      case 'proxy.active': return proxyActive;
      case 'proxy.counts': return {raw:proxyFetched?12:0,working:proxyRows.length};
      case 'proxy.defaults': return {workers:50,timeout:10,anonymity:'elite',protocol:'any'};
      case 'vpn.autostart_get': return !!config.vpn_autostart;
      case 'vpn.startup_status': return {registered:true,enabled:false};
      case 'vpn.check_ip': return {ip:vpnState.on?'198.51.100.24':'203.0.113.42',country:vpnState.on?'Germany':'Canada',city:vpnState.on?'Frankfurt':'Toronto',cc:vpnState.on?'DE':'CA'};
      case 'netmon.state': return netState||(netState=mkNet());
      case 'netmon.devices_scan': if(netState)netState.nets.lan.dev_scanning=false; return true;
      case 'netmon.events_clear': if(netState)netState.events=[]; return true;
      case 'gaming.system_stats': return {cpu:24,gpu:38,cpu_temp:48,gpu_temp:56,ram:49,cpu_temp_src:'Demo sensors',gpu_temp_src:'Demo sensors'};
      case 'gaming.detected_game': return {name:'Minecraft',process:'javaw.exe',running:true,pid:3210,game:'Minecraft',detected:true};
      case 'gaming.boost_candidates': return [{name:'Chrome',proc:'chrome.exe',count:12,ram_mb:842,selected:false},{name:'Discord',proc:'Discord.exe',count:8,ram_mb:420,selected:false},{name:'OneDrive',proc:'OneDrive.exe',count:4,ram_mb:110,selected:false},{name:'Teams',proc:'ms-teams.exe',count:5,ram_mb:280,selected:false}];
      case 'gaming.boost_state': return {active:false,game:'',services_stopped:[],notes:[]};
      case 'games.scan': return {...targetGames};
      case 'games.display_modes': return {modes:[{w:1920,h:1080},{w:2560,h:1440},{w:3840,h:2160}],current:[2560,1440]};
      case 'usb.drives': return [{number:2,disk:2,name:'SanDisk Ultra USB 3.0',model:'SanDisk Ultra',size:64000000000,size_gb:64,letter:'E:',letters:'E:',labels:'EXFAT',used:6000000000,system:false,removable:true,free_gb:58}];
      case 'usb.catalog': return catalog;
      case 'usb.library': return {files:[{name:'ubuntu-24.04.1-desktop-amd64.iso',size:6100000000,path:'C:\\DWUT-Demo\\ISOs\\ubuntu.iso'},{name:'Win11_23H2_English_x64.iso',size:5600000000,path:'C:\\DWUT-Demo\\ISOs\\win11.iso'}]};
      case 'usb.ventoy_check': return false;
      case 'vm.host': return {host:{cores:16,ram_gb:32,virt_enabled:true,hyperv:false},drives:[{letter:'C',label:'Windows',fs:'NTFS',free:712000000000,size:1000204886016},{letter:'D',label:'Games',fs:'NTFS',free:900000000000,size:2000398934016}],vbox_installed:true};
      case 'vm.defaults': return {host:{cores:16,ram_gb:32,virt_enabled:true,hyperv:false},drives:[],cpus:4,ram_gb:8,disk_gb:80,vram_mb:128,ostype:'Windows11_64',efi:true,tpm:true};
      case 'tools.disk_categories': return diskCats;
      case 'tools.disk_scan': return {total_bytes:2260*1048576,categories:diskCats};
      case 'tools.drives': return [{drive:'C:',used_pct:28.8,used_gb:288,total_gb:1000},{drive:'D:',used_pct:55,used_gb:1100,total_gb:2000}];
      case 'tools.reg_scan': return {issues:issueList,duration:2.4,high:0,medium:2,low:2};
      case 'tools.reg_clean': return {duration_s:1.2,deleted:(params.indices||[]).length,failed:[],backup_path:'Demo-only backup (not written)'};
      case 'tools.reg_backup': return 'C:\\DWUT-Demo\\Backups\\registry-demo.reg (not created)';
      case 'cleaner.static': return {win_ver:11,os_label:'Windows 11 Pro · Demo',light_steps:['temp','thumbs','logs'],quick_steps:['temp','cache','thumbs'],repair_steps:['dism','sfc'],phases:cleanerPhases};
      case 'cleaner.running_tasks': return [{name:'Demo maintenance preview',pid:1000,description:'Illustrative running task'}];
      case 'cleaner.check_links': case 'vm.check_links': case 'usb.check_links': return [{tool:'Windows ISO',ok:true,status:200,note:'Example check result'},{tool:'Ubuntu',ok:true,status:200,note:'Example check result'}];
      case 'bios.scan': return {ok:true,cpu:{name:'AMD Ryzen 7 7800X3D',manufacturer:'AuthenticAMD',cores:8,threads:16},board:{manufacturer:'ASUS',product:'ROG STRIX B650E-F GAMING WIFI',version:'Demo'},bios:{vendor:'American Megatrends',version:'1811',date:'2024-05-01',mode:'UEFI'},memory:{total_gb:32,speed_mhz:6000,sticks:2},secure_boot:true,tpm:true,rebar:true,xmp:true};
      case 'health.motherboard': return {ok:true,board:{board:{manufacturer:'ASUSTeK COMPUTER INC.',product:'ROG STRIX B650E-F GAMING WIFI'},system:{manufacturer:'System Manufacturer',model:'Demo System'},bios:{version:'1811',date:'2024-05-01'}}};
      case 'bios.assist': return {vendor:'ASUS',model:'ROG STRIX B650E-F GAMING WIFI',support_url:'https://www.asus.com/support/',search_url:'https://www.asus.com/support/',flash_note:'Use the manufacturer instructions and verify the exact board revision before any firmware update.',safety:['Confirm exact motherboard model.','Read the official release notes.','Keep stable power during firmware updates.']};
      case 'bios.export_plan': return {path:'C:\\DWUT-Demo\\bios-plan.txt'};
      case 'profiles': case 'games.state': return {...targetGames};
      case 'drivers.state': return {admin:true,busy:false,last:{ok:true,devices:[{name:'NVIDIA GeForce RTX 4070',vendor:'NVIDIA',version:'566.36',status:'Current'},{name:'Realtek Audio',vendor:'Realtek',version:'6.0.9700',status:'Current'}],updates:[],problems:[]}};
      case 'drivers.scan': return {ok:true,devices:[{name:'NVIDIA GeForce RTX 4070',vendor:'NVIDIA',version:'566.36',status:'Current'},{name:'Intel Wi-Fi 6E AX210',vendor:'Intel',version:'23.90',status:'Current'}],updates:[],problems:[]};
      case 'disks.list': return {ok:true,admin:true,free_letters:['E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z'],disks:demoDrives};
      case 'disks.state': return {ok:true,admin:true};
      case 'disks.resize_info': { const d=demoDrives.find(x=>x.number===Number(params.disk)); const part=d?.partitions.find(x=>x.number===Number(params.part)); if(!part)return {ok:false,error:'Demo partition not found.'}; const after=d.gaps.find(g=>g.offset>=part.offset+part.size); return {ok:true,min:Math.floor(part.size*.72),max:part.size+(after?after.size:0)}; }
      case 'health.last': return {ok:true,result:healthResult,running:null};
      case 'health.driver_check': return {ok:true,updates:[],problems:[]};
      case 'health.fix_plan': return {ok:true,items:[],steps:[]};
      case 'cosmetics.get_prefs': return {bg:null,particles:true,music:false,mascot:true,opacity:1,effects:true};
      case 'cosmetics.set_prefs': return {ok:true};
      case 'updates.winget_scan': return {known:[{id:'Google.Chrome',name:'Google Chrome',current:'131.0',available:'132.0',source:'winget'},{id:'7zip.7zip',name:'7-Zip',current:'24.08',available:'24.09',source:'winget'}],unknown:[]};
      default: return dispatchAction(method,params);
    }
  }
  window.dwut = {
    call: async (method, params={}) => { await Promise.resolve(); return mock(String(method),params||{}); },
    ready: async () => ({ok:true,demo:true}),
    on: (name,fn) => { if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);return ()=>listeners.get(name)?.delete(fn); },
    win: { minimize:()=>{},maximize:()=>{},close:()=>{},resize:()=>{},size:async()=>({width:1100,height:740}),setOpacity:()=>{} },
    dialog: { save:async opts=>opts?.defaultPath||'C:\\DWUT-Demo\\export.txt', open:async()=>['C:\\DWUT-Demo\\sample.conf'] },
    openExternal: url=>{emit('demo.notice',{message:'External links are disabled in the in-app preview.'});return true;},
    notify: (title,body)=>emit('demo.notice',{title,body}), updateNow:async()=>({ok:true}), relaunchAdmin:async()=>({ok:true}),
    perf:async()=>({cpu:24,ram:49,gpu:38}), self:async()=>true,
    hasStartup:async()=>true,addToStartup:async()=>true,removeFromStartup:async()=>true,startupState:async()=>({enabled:false}),
    copy: text=>{ try{navigator.clipboard?.writeText(String(text));}catch{} emit('demo.notice',{message:'Copied (demo).'}); },
    openTaskManager:()=>emit('demo.notice',{message:'Task Manager is intentionally outside this main-app preview.'}),
    openTerminal:()=>emit('demo.notice',{message:'Terminal windows are shown in the screenshot gallery, not the main-app preview.'}),
    openPerfOptions:()=>emit('demo.notice',{message:'Performance Options is a separate window, not included in the main-app preview.'}),
    pushTheme:()=>{},setThemeIcon:()=>{},
  };
  window.__DWUT_DEMO__ = true;
})();
