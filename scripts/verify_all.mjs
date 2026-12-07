import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = process.cwd();
const PORT = 18088;
const BASE = `http://127.0.0.1:${PORT}`;
const DB_PATH = path.join(ROOT, 'data', 'sistem_msi.sqlite');

// Tiny valid 1x1 PNG data URL for attachment & photo upload tests
const TINY_PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

class CookieClient {
  constructor() {
    this.cookies = new Map();
    this.csrf = '';
  }
  cookieHeader() {
    return Array.from(this.cookies.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
  }
  async raw(urlPath, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    const ch = this.cookieHeader();
    if (ch) headers['Cookie'] = ch;
    if (opts.method && opts.method !== 'GET' && this.csrf) {
      headers['X-CSRF-Token'] = this.csrf;
    }
    const res = await fetch(BASE + urlPath, { ...opts, headers });
    const setCookies = typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);
    for (const sc of setCookies) {
      const pair = sc.split(';')[0];
      const eq = pair.indexOf('=');
      if (eq > 0) {
        const name = pair.slice(0, eq).trim();
        const val = pair.slice(eq + 1).trim();
        if (val === '' || /expires=Thu, 01[- ]Jan[- ]1970/i.test(sc) || /max-age=0/i.test(sc)) {
          this.cookies.delete(name);
        } else {
          this.cookies.set(name, val);
        }
      }
    }
    return res;
  }
  async api(action, opts = {}) {
    const q = new URLSearchParams({ action, ...(opts.query || {}) });
    const method = opts.method || 'GET';
    const headers = { ...(opts.headers || {}) };
    if (method !== 'GET') headers['Content-Type'] = 'application/json';
    const res = await this.raw('/api.php?' + q.toString(), {
      method,
      headers,
      body: method !== 'GET' ? JSON.stringify(opts.body || {}) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }
    if (json && json.csrf_token) this.csrf = json.csrf_token;
    return { status: res.status, headers: res.headers, json, text };
  }
  async login(identity, pin = '123456', rememberMe = false) {
    await this.api('me');
    const r = await this.api('login', { method: 'POST', body: { identity, pin, remember_me: rememberMe } });
    assert.equal(r.status, 200, `Login failed for ${identity}: ${r.text}`);
    assert.equal(r.json.ok, true);
    return r.json;
  }
}

async function waitForServer(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch { }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Server did not start in time');
}

async function runCdpBrowserChecks() {
  const browserPath = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].find((p) => fs.existsSync(p));
  if (!browserPath) throw new Error('No Chromium browser found for UI verification.');

  const cdpPort = 19222;
  const userDataDir = path.join(ROOT, 'data', '.cdp_profile_tmp');
  fs.rmSync(userDataDir, { recursive: true, force: true });

  const chrome = spawn(browserPath, [
    `--remote-debugging-port=${cdpPort}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { stdio: 'ignore' });

  try {
    await waitForServer(`http://127.0.0.1:${cdpPort}/json/version`, 10000);
    const pages = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const pageTarget = pages.find((p) => p.type === 'page') || pages[0];
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let msgId = 0;
    const pending = new Map();
    const consoleErrors = [];
    const pageErrors = [];

    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(msg.params.exceptionDetails?.text || 'Uncaught exception');
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        consoleErrors.push(msg.params.entry.text);
      }
    };

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++msgId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

    const evalJs = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) {
        throw new Error('JS Eval Error: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      }
      return r.result?.value;
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: BASE + '/' });
    for (let i = 0; i < 40; i++) {
      const ready = await evalJs(`typeof window.MSI !== 'undefined' && Boolean(document.getElementById('login-view')) && !document.getElementById('login-view').hidden`);
      if (ready) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    // Confirm React 19 + Bootstrap 5 + PWA + Motion/GSAP/Lenis runtime active
    const libs = await evalJs(`(async () => {
      const rootEl = document.getElementById('root');
      const bsPrimary = getComputedStyle(document.documentElement).getPropertyValue('--bs-primary').trim().toLowerCase();
      const manifestHref = document.querySelector('link[rel="manifest"]')?.getAttribute('href') || '';
      const swRegs = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : [];
      return {
        reactMounted: Boolean(rootEl && rootEl.children.length > 0),
        bootstrapLoaded: bsPrimary === '#146638',
        motionReady: Boolean(window.MSI && window.MSI.motion && typeof window.MSI.motion.initSmoothScroll === 'function'),
        manifestLinked: manifestHref === 'manifest.webmanifest',
        swRegistered: swRegs.length > 0,
        loginVisible: Boolean(document.getElementById('login-view')) && !document.getElementById('login-view').hidden,
      };
    })()`);
    assert.equal(libs.reactMounted, true, 'React 19 must mount cleanly into #root');
    assert.equal(libs.bootstrapLoaded, true, 'Bootstrap 5 CSS with MSI --bs-primary token must be loaded');
    assert.equal(libs.motionReady, true, 'Motion/GSAP/Lenis runtime must be active');
    assert.equal(libs.manifestLinked, true, 'PWA manifest must be linked in index.php');
    assert.equal(libs.loginVisible, true, 'Login view should be visible initially');

    // Verify loader system: boot loader hides cleanly, top API loader cycles cleanly, and module loader card renders contextual text
    const loaderCheck = await evalJs(`(async () => {
      await new Promise(r => setTimeout(r, 320));
      const bootHidden = document.getElementById('app-boot-loader')?.hidden === true;
      const topBar = document.getElementById('top-api-loader');
      window.MSI.motion.startTopLoader();
      const topActive = topBar?.classList.contains('active') === true;
      window.MSI.motion.stopTopLoader();
      await new Promise(r => setTimeout(r, 260));
      const topInactive = topBar?.classList.contains('active') === false;
      const cardHtml = window.MSI.renderLoading('Memuat antrean uji...');
      const hasCard = cardHtml.includes('msi-loader-card') && cardHtml.includes('msi-spinner-svg') && cardHtml.includes('Memuat antrean uji...');
      return { bootHidden, topActive, topInactive, hasCard };
    })()`);
    assert.equal(loaderCheck.bootHidden && loaderCheck.topActive && loaderCheck.topInactive && loaderCheck.hasCard, true, 'Loader check failed: ' + JSON.stringify(loaderCheck));

    // Verify Lupa PIN modal & Ingat saya checkbox on login screen before logging in
    const loginUi = await evalJs(`(async () => {
      const rememberChecked = document.getElementById('login-remember')?.checked === true;
      const lupaBtn = document.getElementById('forgot-pin-btn');
      lupaBtn.focus();
      lupaBtn.click();
      await new Promise(r => setTimeout(r, 150));
      const modalOpen = !document.getElementById('modal-root').hidden;
      const hasStep1 = !!document.getElementById('fpin-request-btn');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await new Promise(r => setTimeout(r, 120));
      const modalClosed = document.getElementById('modal-root').hidden;
      const focusBack = document.activeElement === lupaBtn;
      return { rememberChecked, modalOpen, hasStep1, modalClosed, focusBack };
    })()`);
    assert.equal(loginUi.rememberChecked && loginUi.modalOpen && loginUi.hasStep1 && loginUi.modalClosed && loginUi.focusBack, true, 'Lupa PIN modal & Ingat saya UI check failed: ' + JSON.stringify(loginUi));

    // Click demo login for admin.msi, then test logout + re-login without reload, then verify all viewports
    await evalJs(`(async () => {
      document.querySelector('[data-demo-user="admin.msi"]').click();
      await new Promise(r => setTimeout(r, 900));
      await window.MSI.logout();
      await new Promise(r => setTimeout(r, 400));
      document.querySelector('[data-demo-user="admin.msi"]').click();
      await new Promise(r => setTimeout(r, 900));
      return !document.getElementById('app-shell').hidden;
    })()`);
    const logosLoaded = await evalJs(`Array.from(document.querySelectorAll('#sidebar-brand img')).every(i => i.complete && i.naturalWidth > 0)`);
    assert.equal(logosLoaded, true, 'Official MSI logo in sidebar must load cleanly');

    // Verify accordion sidebar expand/collapse + direct sub-tab routing
    const accRes = await evalJs(`(async () => {
      const mktToggle = document.querySelector('[data-acc-toggle="grp_marketing"]');
      if (!mktToggle) return { ok: false };
      mktToggle.click();
      await new Promise(r => setTimeout(r, 260));
      const opened = mktToggle.getAttribute('aria-expanded') === 'true';
      const subBtn = document.querySelector('[data-nav="marketing"][data-sub="produk"]');
      subBtn.click();
      await new Promise(r => setTimeout(r, 350));
      const onProdTab = !!document.getElementById('prod-search-btn');
      return { ok: true, opened, onProdTab };
    })()`);
    assert.equal(accRes.ok && accRes.opened && accRes.onProdTab, true, 'Sidebar accordion expand & sub-tab navigation failed: ' + JSON.stringify(accRes));

    // Verify wheel scrolling inside sidebar menu does not get hijacked by Lenis
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 700, deviceScaleFactor: 1, mobile: false });
    const navWheelTarget = await evalJs(`(async () => {
      for (const k of ['grp_uc', 'grp_sdm']) {
        const b = document.querySelector('[data-acc-toggle="' + k + '"]');
        if (b && b.getAttribute('aria-expanded') !== 'true') b.click();
      }
      await new Promise(r => setTimeout(r, 280));
      const nav = document.getElementById('sidebar-nav');
      nav.scrollTop = 0;
      const btn = document.querySelector('[data-acc-toggle="grp_marketing"]');
      const r = btn.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), canScroll: nav.scrollHeight > nav.clientHeight };
    })()`);
    assert.equal(navWheelTarget.canScroll, true, 'Expanded sidebar must overflow vertically at 700px height');
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: navWheelTarget.x, y: navWheelTarget.y });
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: navWheelTarget.x, y: navWheelTarget.y, deltaX: 0, deltaY: 220 });
    await new Promise((r) => setTimeout(r, 150));
    const navScrolled = await evalJs(`document.getElementById('sidebar-nav').scrollTop`);
    assert.ok(navScrolled > 50, 'Sidebar menu must scroll when wheeling over menu items, got scrollTop=' + navScrolled);

    // Verify all 3 Laporan Logistik sub-menus (Penjualan Keluar, Stok Masuk, Surat Pesanan Akan Keluar)
    const log3Tabs = await evalJs(`(async () => {
      const grp = document.querySelector('[data-acc-toggle="grp_logistik"]');
      if (grp && grp.getAttribute('aria-expanded') !== 'true') grp.click();
      await new Promise(r => setTimeout(r, 240));
      const has3Links =
        !!document.querySelector('[data-nav="logistik"][data-sub="penjualan"]') &&
        !!document.querySelector('[data-nav="logistik"][data-sub="stok_masuk"]') &&
        !!document.querySelector('[data-nav="logistik"][data-sub="sp"]');
      document.querySelector('[data-nav="logistik"][data-sub="stok_masuk"]').click();
      await new Promise(r => setTimeout(r, 360));
      const onStockIn = !!document.getElementById('sin-add-btn');
      document.querySelector('[data-nav="logistik"][data-sub="sp"]').click();
      await new Promise(r => setTimeout(r, 360));
      const onSp = !!document.getElementById('po-add-btn');
      document.querySelector('[data-nav="logistik"][data-sub="penjualan"]').click();
      await new Promise(r => setTimeout(r, 360));
      const onSales = !!document.getElementById('log-add-btn');
      return { has3Links, onStockIn, onSp, onSales };
    })()`);
    assert.equal(log3Tabs.has3Links && log3Tabs.onStockIn && log3Tabs.onSp && log3Tabs.onSales, true, 'All 3 Laporan Logistik sub-menus must load cleanly: ' + JSON.stringify(log3Tabs));

    const modulesToTest = ['beranda', 'absensi', 'marketing', 'uc', 'pembayaran', 'keuangan', 'logistik', 'data_induk', 'perusahaan', 'pengguna', 'penggajian', 'sop', 'profil'];
    const widths = [360, 390, 768, 1024, 1440];
    const viewportReport = [];

    for (const w of widths) {
      const isMobile = w < 768;
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: isMobile });
      await new Promise((r) => setTimeout(r, 180));

      for (const mod of modulesToTest) {
        await evalJs(`window.MSI.navigate('${mod}')`);
        await new Promise((r) => setTimeout(r, 260));
        const check = await evalJs(`({
          mod: '${mod}',
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
          hasOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          allMenuVisible: getComputedStyle(document.getElementById('all-menu-btn')).display !== 'none',
          bottomNavCount: document.querySelectorAll('#mobile-bottom-nav .bottom-nav-btn').length,
          bottomNavVisible: getComputedStyle(document.getElementById('mobile-bottom-nav')).display !== 'none',
        })`);
        assert.equal(check.hasOverflow, false, `Horizontal overflow at ${w}px on module ${mod}: scrollW=${check.scrollW} > innerW=${check.innerW}`);
        if (w < 768) {
          assert.equal(check.allMenuVisible, true, `"Semua menu" button must be visible at ${w}px`);
          assert.equal(check.bottomNavVisible, true, `Mobile bottom nav must be visible at ${w}px`);
          assert.ok(check.bottomNavCount >= 1 && check.bottomNavCount <= 4, `Mobile bottom shortcuts must be 1..4 at ${w}px`);
        }
      }
      viewportReport.push(`${w}px: 0 horizontal overflow across ${modulesToTest.length} modules`);
    }

    // Test signature pad interaction on Marketing at 390px mobile
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await evalJs(`window.MSI.navigate('marketing', null, true, 'form')`);
    await new Promise((r) => setTimeout(r, 300));
    const sigRes = await evalJs(`(async () => {
      const c = document.getElementById('pic-sig-canvas');
      if (!c) return { ok: false };
      const ctx = c.getContext('2d');
      ctx.beginPath(); ctx.moveTo(20, 40); ctx.lineTo(180, 90); ctx.stroke();
      document.getElementById('sig-preview-btn').click();
      await new Promise(r => setTimeout(r, 60));
      const previewVisible = !document.getElementById('sig-preview-wrap').hidden;
      document.getElementById('sig-clear-btn').click();
      await new Promise(r => setTimeout(r, 60));
      const cleared = document.getElementById('sig-preview-wrap').hidden;
      return { ok: true, previewVisible, cleared };
    })()`);
    assert.equal(sigRes.ok && sigRes.previewVisible && sigRes.cleared, true, 'Signature pad draw, preview, and clear must work');

    // Test modal keyboard Escape & focus restoration
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 844, deviceScaleFactor: 1, mobile: false });
    await evalJs(`window.MSI.navigate('beranda')`);
    await new Promise((r) => setTimeout(r, 300));
    const focusRes = await evalJs(`(async () => {
      const trigger = document.getElementById('btn-config-widgets');
      trigger.focus();
      trigger.click();
      await new Promise(r => setTimeout(r, 150));
      const modalOpen = !document.getElementById('modal-root').hidden;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await new Promise(r => setTimeout(r, 120));
      const modalClosed = document.getElementById('modal-root').hidden;
      const focusRestored = document.activeElement === trigger;
      return { modalOpen, modalClosed, focusRestored };
    })()`);
    assert.equal(focusRes.modalOpen && focusRes.modalClosed && focusRes.focusRestored, true, 'Modal Escape close & focus restoration failed: ' + JSON.stringify(focusRes));

    // Test mobile keyboard-open class & touch target minimums on primary buttons
    await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
    await evalJs(`window.MSI.navigate('uc')`);
    await new Promise((r) => setTimeout(r, 300));
    const tapCheck = await evalJs(`(() => {
      document.body.classList.add('keyboard-open');
      const bottomHiddenOnKb = getComputedStyle(document.getElementById('mobile-bottom-nav')).display === 'none';
      document.body.classList.remove('keyboard-open');
      const btns = Array.from(document.querySelectorAll('#app-shell button')).filter(b => b.offsetParent !== null);
      const undersized = btns.filter(b => {
        const r = b.getBoundingClientRect();
        return r.width < 43.5 || r.height < 43.5;
      }).map(b => b.textContent.trim() + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height));
      return { bottomHiddenOnKb, undersized };
    })()`);
    assert.equal(tapCheck.bottomHiddenOnKb, true, 'Bottom nav must hide when mobile keyboard opens');
    assert.equal(tapCheck.undersized.length, 0, 'Undersized touch targets found: ' + tapCheck.undersized.join(', '));

    // Test prefers-reduced-motion: reduce emulation
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const rmCheck = await evalJs(`(() => {
      window.MSI.motion.initSmoothScroll();
      return window.MSI.motion.prefersReducedMotion();
    })()`);
    assert.equal(rmCheck, true, 'prefers-reduced-motion must be detected and respected');

    assert.equal(pageErrors.length, 0, 'Uncaught page errors: ' + pageErrors.join('; '));
    assert.equal(consoleErrors.length, 0, 'Console errors: ' + consoleErrors.join('; '));

    ws.close();
    return { libs, viewportReport, sigRes, focusRes, tapCheck, rmCheck };
  } finally {
    chrome.kill('SIGKILL');
    await new Promise((r) => setTimeout(r, 300));
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

async function main() {
  // Start with a fresh DB so tests are 100% deterministic
  for (const suffix of ['', '-wal', '-shm']) {
    if (fs.existsSync(DB_PATH + suffix)) fs.rmSync(DB_PATH + suffix, { force: true });
  }

  const php = spawn('C:\\xampp\\php\\php.exe', ['-S', `127.0.0.1:${PORT}`, 'router.php'], {
    cwd: ROOT,
    stdio: 'ignore',
  });

  try {
    await waitForServer(BASE + '/api.php?action=me', 10000);
    console.log('[1/8] Server started & SQLite seeded cleanly.');

    // Verify internal data/ and src/ direct HTTP access is blocked (403)
    const secDb = await fetch(BASE + '/data/sistem_msi.sqlite');
    assert.equal(secDb.status, 403, 'Direct access to SQLite file must return 403');
    const secSrc = await fetch(BASE + '/src/Auth.php');
    assert.equal(secSrc.status, 403, 'Direct access to src/ must return 403');

    const staffMsi = new CookieClient();
    const mgrMsi = new CookieClient();
    const admin = new CookieClient();
    const staffBuma = new CookieClient();
    const satpam = new CookieClient();

    const sLogin = await staffMsi.login('Budi Santoso (Demo)', '123456', true); // Login via Nama User + PIN + Ingat saya!
    assert.equal(staffMsi.cookies.has('SISTEM_MSI_REMEMBER'), true, 'Remember-me cookie must be issued when Ingat saya is checked');

    // Simulate closing/reopening browser: drop PHP session cookie, keep ONLY remember cookie -> must auto-authenticate!
    const rememberClient = new CookieClient();
    rememberClient.cookies.set('SISTEM_MSI_REMEMBER', staffMsi.cookies.get('SISTEM_MSI_REMEMBER'));
    const autoMe = await rememberClient.api('me');
    assert.equal(autoMe.json.authenticated, true, 'Ingat saya cookie must restore session without re-login');
    assert.equal(autoMe.json.user.username, 'sales.msi');
    // Explicit logout must clear remember token so subsequent me() is unauthenticated
    await rememberClient.api('logout', { method: 'POST', body: {} });
    assert.equal(rememberClient.cookies.has('SISTEM_MSI_REMEMBER'), false, 'Logout must expire remember cookie');

    // Re-login staffMsi normally for remaining tests
    await staffMsi.login('sales.msi', '123456', false);
    const mLogin = await mgrMsi.login('manajer.msi', '123456', false);
    await admin.login('admin.msi', '123456', false);
    await staffBuma.login('sales.buma', '123456', false);
    await satpam.login('satpam.msi', '123456', false);

    // Verify Lupa PIN end-to-end on sales2.msi (request -> confirm new PIN 654321 -> old PIN fails -> new PIN succeeds)
    const fpClient = new CookieClient();
    await fpClient.api('me');
    const fpReq = await fpClient.api('forgot_pin_request', { method: 'POST', body: { identity: 'Siti Rahayu (Demo)', verify_hint: 'MSI-0019' } });
    assert.equal(fpReq.status, 200, 'Forgot PIN request must succeed: ' + fpReq.text);
    assert.ok(/^[0-9]{6}$/.test(fpReq.json.demo_reset_code), 'Forgot PIN must issue 6-digit code');
    const fpConf = await fpClient.api('forgot_pin_confirm', {
      method: 'POST',
      body: { identity: 'Siti Rahayu (Demo)', verification_code: fpReq.json.demo_reset_code, new_pin: '654321' },
    });
    assert.equal(fpConf.status, 200, 'Forgot PIN confirm must succeed: ' + fpConf.text);
    const oldPinFail = await fpClient.api('login', { method: 'POST', body: { identity: 'sales2.msi', pin: '123456' } });
    assert.equal(oldPinFail.status, 401, 'Old PIN must fail after Lupa PIN reset');
    const newPinOk = await fpClient.login('sales2.msi', '654321', false);
    assert.equal(newPinOk.user.username, 'sales2.msi');
    console.log('[2/8] Login (Nama User + PIN), Ingat saya persistent restore, and Lupa PIN end-to-end verified.');

    // --- TEST: ABSENSI ---
    const attOv = await staffMsi.api('attendance_overview');
    const msiCo = attOv.json.active_company;
    const lat = Number(msiCo.lat);
    const lng = Number(msiCo.lng);
    const radius = Number(msiCo.attendance_radius_m);

    // 1) Check-out without check-in -> rejected
    const outNoIn = await staffMsi.api('attendance_clock', {
      method: 'POST',
      body: { mode: 'OUT', company_id: msiCo.id, lat, lng, accuracy_m: 12 },
    });
    assert.equal(outNoIn.status, 422, 'Absen keluar without absen masuk must fail');

    // 2) Location missing / denied -> rejected
    const noLoc = await staffMsi.api('attendance_clock', {
      method: 'POST',
      body: { mode: 'IN', company_id: msiCo.id, lat: null, lng: null, accuracy_m: 15 },
    });
    assert.equal(noLoc.status, 422, 'Missing location must fail');

    // 3) Low accuracy -> rejected
    const lowAcc = await staffMsi.api('attendance_clock', {
      method: 'POST',
      body: { mode: 'IN', company_id: msiCo.id, lat, lng, accuracy_m: 250 },
    });
    assert.equal(lowAcc.status, 422, 'Low GPS accuracy must fail');

    // 4) Outside radius WITHOUT photo -> rejected with requires_photo=true
    const outLat = lat + ((radius + 180) / 111320);
    const outNoPhoto = await staffMsi.api('attendance_clock', {
      method: 'POST',
      body: { mode: 'IN', company_id: msiCo.id, lat: outLat, lng, accuracy_m: 15, photo_data_url: '' },
    });
    assert.equal(outNoPhoto.status, 422, 'Outside radius without photo must fail');
    assert.equal(outNoPhoto.json.requires_photo, true);

    // 5) Exact boundary radius WITHOUT photo -> ALLOWED! (use staffBuma on PT BUMA for boundary test)
    const bumaOv = await staffBuma.api('attendance_overview');
    const bumaCo = bumaOv.json.active_company;
    const boundaryLat = Number(bumaCo.lat) + ((Number(bumaCo.attendance_radius_m) - 0.5) / 111320);
    const boundaryIn = await staffBuma.api('attendance_clock', {
      method: 'POST',
      headers: { 'X-Idempotency-Key': 'test-boundary-buma' },
      body: { mode: 'IN', company_id: bumaCo.id, lat: boundaryLat, lng: Number(bumaCo.lng), accuracy_m: 10, photo_data_url: '' },
    });
    assert.equal(boundaryIn.status, 200, 'At boundary radius photo must be optional: ' + boundaryIn.text);
    assert.equal(boundaryIn.json.outside_radius, false);

    // 6) Outside radius WITH photo -> ALLOWED + double submit prevented!
    const idemKey = 'test-double-clock-msi';
    const outWithPhoto = await staffMsi.api('attendance_clock', {
      method: 'POST',
      headers: { 'X-Idempotency-Key': idemKey },
      body: { mode: 'IN', company_id: msiCo.id, lat: outLat, lng, accuracy_m: 15, photo_data_url: TINY_PNG_DATA_URL },
    });
    assert.equal(outWithPhoto.status, 200, 'Outside radius with photo must succeed: ' + outWithPhoto.text);
    assert.equal(outWithPhoto.json.outside_radius, true);

    // Replay same idempotency key -> same record_id, no duplicate
    const replayClock = await staffMsi.api('attendance_clock', {
      method: 'POST',
      headers: { 'X-Idempotency-Key': idemKey },
      body: { mode: 'IN', company_id: msiCo.id, lat: outLat, lng, accuracy_m: 15, photo_data_url: TINY_PNG_DATA_URL },
    });
    assert.equal(replayClock.json.record_id, outWithPhoto.json.record_id, 'Idempotent retry must not duplicate');

    // Second submit with new key -> 409 conflict duplicate prevented
    const dupClock = await staffMsi.api('attendance_clock', {
      method: 'POST',
      body: { mode: 'IN', company_id: msiCo.id, lat, lng, accuracy_m: 12 },
    });
    assert.equal(dupClock.status, 409, 'Second check-in same day must return 409');

    // 7) Cross-midnight shift check-out for satpam.msi links to yesterday!
    const satOut = await satpam.api('attendance_clock', {
      method: 'POST',
      body: { mode: 'OUT', company_id: msiCo.id, lat, lng, accuracy_m: 12 },
    });
    assert.equal(satOut.status, 200, 'Overnight shift check-out must succeed: ' + satOut.text);
    assert.equal(satOut.json.cross_midnight_linked, true, 'Overnight shift check-out must link to yesterday shift date');
    console.log('[3/8] Absensi verified (boundary, outside w/o & w/ photo, denied/low acc, double-submit, cross-midnight).');

    // --- TEST: MARKETING ---
    const mktVisit = await staffMsi.api('marketing_create', {
      method: 'POST',
      body: {
        company_id: msiCo.id,
        report_type: 'Kunjungan',
        outlet_type: 'RSUD',
        outlet_name: 'RSUD Uji Verifikasi',
        pic_name: 'dr. Rina (Demo)',
        pic_phone: '081200009999',
        pic_role: 'Kepala IGD',
        prospect_status: 'Penawaran',
        visit_type: 'Presentasi Produk',
        obstacle: 'Menunggu persetujuan PPK',
        competitor: 'PT Kompetitor Uji',
        result: 'Diminta penawaran 2 unit Syringe Pump',
        signature_data_url: TINY_PNG_DATA_URL,
        photo_data_url: TINY_PNG_DATA_URL,
      },
    });
    assert.equal(mktVisit.status, 200, 'Marketing Kunjungan failed: ' + mktVisit.text);

    const mktOffice = await staffMsi.api('marketing_create', {
      method: 'POST',
      body: {
        company_id: msiCo.id,
        report_type: 'Aktivitas Kantor',
        activity_detail: 'Penyusunan dokumen TKDN dan e-Katalog',
        result: 'Dokumen siap unggah',
      },
    });
    assert.equal(mktOffice.status, 200, 'Marketing Aktivitas Kantor failed: ' + mktOffice.text);

    const prodSearch = await staffMsi.api('marketing_search_products', { query: { company_id: msiCo.id, category: 'BMHP' } });
    assert.ok(prodSearch.json.items.length >= 2 && prodSearch.json.items.every((p) => p.category === 'BMHP' && p.packaging));
    console.log('[4/8] Marketing verified (Kunjungan + TTD/foto, Aktivitas Kantor, Cari Produk w/ kemasan).');

    // --- TEST: UC EXACT CASE (Estimasi 800k, Panjar 400k, Pencairan 400k, Realisasi 760k => Sisa dibayar 360k) ---
    const ucCreate = await staffMsi.api('uc_save', {
      method: 'POST',
      body: {
        company_id: msiCo.id,
        destination_city: 'Semarang',
        purpose: 'Presentasi alat ruang ICU RSUP',
        depart_date: '2026-12-10',
        return_date: '2026-12-11',
        companions: ['Siti Rahayu (Demo)'],
        transport_type: 'Kereta',
        payment_mode: 'PANJAR_50',
        items: [
          { description: 'Tiket Kereta PP', qty: 1, unit_price: 450000 },
          { description: 'Penginapan 1 malam', qty: 1, unit_price: 250000 },
          { description: 'Konsumsi 2 hari', qty: 2, unit_price: 50000 },
        ],
      },
    });
    assert.equal(ucCreate.status, 200, 'UC create failed: ' + ucCreate.text);
    assert.equal(ucCreate.json.estimated_total, 800000);
    assert.equal(ucCreate.json.panjar_amount, 400000);
    const ucId = ucCreate.json.id;
    const ucNo = ucCreate.json.uc_number;

    // Invalid earlier return date rejected
    const ucBadDate = await staffMsi.api('uc_save', {
      method: 'POST',
      body: {
        company_id: msiCo.id, destination_city: 'Solo', purpose: 'Uji', depart_date: '2026-12-12', return_date: '2026-12-10',
        payment_mode: 'FULL', items: [{ description: 'Tol', qty: 1, unit_price: 50000 }],
      },
    });
    assert.equal(ucBadDate.status, 422, 'Earlier return date must be rejected');

    // Manager requests revision with reason -> Staff resubmits SAME UC number
    const ucRev = await mgrMsi.api('uc_decide', { method: 'POST', body: { id: ucId, decision: 'Direvisi', reason: 'Cantumkan kode kereta' } });
    assert.equal(ucRev.status, 200);
    const ucResub = await staffMsi.api('uc_save', {
      method: 'POST',
      body: {
        id: ucId,
        company_id: msiCo.id,
        destination_city: 'Semarang',
        purpose: 'Presentasi alat ruang ICU RSUP (KA Argo)',
        depart_date: '2026-12-10',
        return_date: '2026-12-11',
        companions: ['Siti Rahayu (Demo)'],
        transport_type: 'Kereta',
        payment_mode: 'PANJAR_50',
        items: [
          { description: 'Tiket Kereta PP', qty: 1, unit_price: 450000 },
          { description: 'Penginapan 1 malam', qty: 1, unit_price: 250000 },
          { description: 'Konsumsi 2 hari', qty: 2, unit_price: 50000 },
        ],
      },
    });
    assert.equal(ucResub.json.uc_number, ucNo, 'Resubmitted UC must keep the exact same UC number');

    // Manager ACC + Disburse Rp400.000
    assert.equal((await mgrMsi.api('uc_decide', { method: 'POST', body: { id: ucId, decision: 'ACC' } })).status, 200);
    const ucDisb = await mgrMsi.api('uc_disburse', { method: 'POST', body: { id: ucId, disbursed_amount: 400000 } });
    assert.equal(ucDisb.status, 200);
    assert.equal(ucDisb.json.disbursed_amount, 400000);

    // Staff submits result with MISSING receipt -> Menunggu nota -> Manager CANNOT approve yet!
    const ucResIncomplete = await staffMsi.api('uc_submit_result', {
      method: 'POST',
      body: {
        id: ucId,
        result_note: 'Nota penginapan masih menyusul',
        items: [
          { description: 'Tiket Kereta PP', qty: 1, unit_price: 430000, receipt_data_url: TINY_PNG_DATA_URL },
          { description: 'Penginapan & konsumsi', qty: 1, unit_price: 330000, receipt_data_url: '' },
        ],
      },
    });
    assert.equal(ucResIncomplete.json.result_status, 'Menunggu nota');
    const blockedApprove = await mgrMsi.api('uc_decide_result', { method: 'POST', body: { id: ucId, decision: 'Setujui', approved_actual_total: 760000 } });
    assert.equal(blockedApprove.status, 422, 'Approving result while Menunggu nota must fail');

    // Staff completes all receipts -> Siap ditinjau -> Manager approves Rp760.000 => Sisa dibayar Rp360.000!
    const ucResComplete = await staffMsi.api('uc_submit_result', {
      method: 'POST',
      body: {
        id: ucId,
        result_note: 'Seluruh nota lengkap',
        items: [
          { description: 'Tiket Kereta PP', qty: 1, unit_price: 430000, receipt_data_url: TINY_PNG_DATA_URL },
          { description: 'Penginapan & konsumsi', qty: 1, unit_price: 330000, receipt_data_url: TINY_PNG_DATA_URL },
        ],
      },
    });
    assert.equal(ucResComplete.json.result_status, 'Siap ditinjau');
    const ucFinal = await mgrMsi.api('uc_decide_result', { method: 'POST', body: { id: ucId, decision: 'Setujui', approved_actual_total: 760000 } });
    assert.equal(ucFinal.status, 200);
    assert.equal(ucFinal.json.settlement_label, 'Sisa dibayar');
    assert.equal(ucFinal.json.settlement_diff, 360000);

    // Download UC PDF archive -> genuine %PDF-1.4
    const pdfRes = await mgrMsi.raw(`/api.php?action=uc_pdf&id=${ucId}`);
    assert.equal(pdfRes.status, 200);
    const pdfBytes = await pdfRes.text();
    assert.ok(pdfBytes.startsWith('%PDF-1.4'), 'UC PDF must start with %PDF-1.4');
    console.log('[5/8] UC full lifecycle verified (Rp800k -> Panjar Rp400k -> Revisi -> Menunggu nota -> Realisasi Rp760k -> Sisa dibayar Rp360k + PDF).');

    // --- TEST: SECURITY ISOLATION, LIMITS (5th shortcut & 11th widget), FEATURE REVOCATION ---
    // Find PT BUMA UC id & PT BUMA payment id via admin
    const adminUcs = (await admin.api('uc_list', { query: { company_id: bumaCo.id } })).json.items;
    const bumaUcId = adminUcs[0].id;
    const adminPays = (await admin.api('payment_list', { query: { company_id: bumaCo.id } })).json.items;
    const bumaPayId = adminPays[0].id;
    const bumaAttId = adminPays[0].evidence_attachment_id;

    // sales.msi tries accessing PT BUMA UC, Payment, Attachment, and Export -> ALL 403!
    assert.equal((await staffMsi.api('uc_detail', { query: { id: bumaUcId } })).status, 403, 'Cross-PT UC detail must be 403');
    assert.equal((await staffMsi.api('payment_detail', { query: { id: bumaPayId } })).status, 403, 'Cross-PT Payment detail must be 403');
    assert.equal((await staffMsi.raw(`/api.php?action=attachment&id=${bumaAttId}`)).status, 403, 'Cross-PT attachment must be 403');
    assert.equal((await staffMsi.raw(`/api.php?action=logistics_export&company_id=${bumaCo.id}`)).status, 403, 'Cross-PT export must be 403');

    // sales.msi tries downloading another employee's slip gaji PDF (both PT BUMA and another MSI employee!)
    const allSlips = (await admin.api('payroll_list', { query: { year: new Date().getFullYear(), month: 0 } })).json.items;
    const otherEmpSlip = allSlips.find((s) => Number(s.user_id) !== Number(sLogin.user.id));
    assert.ok(otherEmpSlip, 'Need another employee slip for isolation test');
    const slipHack = await staffMsi.raw(`/api.php?action=payroll_slip_pdf&id=${otherEmpSlip.id}`);
    assert.equal(slipHack.status, 403, 'Downloading another employee slip PDF must be 403');

    // 5th shortcut rejected (422)
    const sc5 = await staffMsi.api('profile_preferences', {
      method: 'POST',
      body: { mobile_shortcuts: ['beranda', 'absensi', 'marketing', 'uc', 'pembayaran'] },
    });
    assert.equal(sc5.status, 422, '5th mobile shortcut must be rejected with 422');

    // 11th widget rejected (422)
    const wd11 = await staffMsi.api('profile_preferences', {
      method: 'POST',
      body: { dashboard_widgets: ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w11'] },
    });
    assert.equal(wd11.status, 422, '11th dashboard widget must be rejected with 422');

    // Feature revocation: SUPERADMIN revokes 'marketing' from sales.msi -> sales.msi gets 403 immediately -> restore!
    const allUsers = (await admin.api('users_list')).json.items;
    const targetSales = allUsers.find((u) => u.username === 'sales.msi');
    const permsRevoked = { ...targetSales.permissions, marketing: false };
    assert.equal((await admin.api('users_save', { method: 'POST', body: { ...targetSales, password: '', permissions: permsRevoked } })).status, 200);
    assert.equal((await staffMsi.api('marketing_list')).status, 403, 'Revoked feature must immediately return 403');
    // Restore permission & confirm blank PIN preserved original PIN
    assert.equal((await admin.api('users_save', { method: 'POST', body: { ...targetSales, password: '', permissions: { ...targetSales.permissions, marketing: true } } })).status, 200);
    const reLoginCheck = new CookieClient();
    await reLoginCheck.login('sales.msi', '123456');
    console.log('[6/8] Access control, PT/slip isolation, 5th shortcut, 11th widget, and feature revocation verified.');

    // --- TEST: FINANCE PARTIAL PIUTANG, LOGISTICS 5,000 ROWS (<2s), PO DEDUP, PAYROLL PUBLISH & PDF ---
    const finBefore = (await mgrMsi.api('finance_list', { query: { entry_type: 'PIUTANG', company_id: msiCo.id } })).json;
    const openPiutang = finBefore.items.find((x) => Number(x.remaining_balance) >= 10000000);
    const remBefore = Number(openPiutang.remaining_balance);
    const partialPay = 5000000;
    const mutRes = await mgrMsi.api('finance_add_mutation', {
      method: 'POST',
      body: { finance_entry_id: openPiutang.id, amount: partialPay, mutation_date: '2026-12-03', reference_no: 'BYR-TEST-01', notes: 'Bayar sebagian uji' },
    });
    assert.equal(mutRes.status, 200);
    assert.equal(mutRes.json.remaining_balance, remBefore - partialPay);
    const finAfter = (await mgrMsi.api('finance_list', { query: { entry_type: 'PIUTANG', company_id: msiCo.id } })).json;
    assert.equal(Number(finAfter.summary.total_remaining), Number(finBefore.summary.total_remaining) - partialPay);

    // Logistics 5,000 rows benchmark (20 filtered queries, 50/page -> >=95% under 2000ms) & CSV match
    const times = [];
    for (let i = 0; i < 20; i++) {
      const t0 = performance.now();
      const lr = await admin.api('logistics_list', {
        query: { company_id: 'ALL', item_type: i % 2 === 0 ? 'BMHP' : 'Alat', page: (i % 5) + 1, per_page: 50 },
      });
      const dt = performance.now() - t0;
      assert.equal(lr.status, 200);
      assert.equal(lr.json.items.length <= 50, true);
      times.push(dt);
    }
    const sorted = [...times].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95) - 1] || sorted[sorted.length - 1];
    assert.ok(p95 < 2000, `p95 logistics filter latency ${p95}ms exceeded 2000ms`);

    const logFull = (await admin.api('logistics_list', { query: { company_id: msiCo.id, item_type: 'Alat', year: new Date().getFullYear() } })).json;
    const logCsv = await (await admin.raw(`/api.php?action=logistics_export&company_id=${msiCo.id}&item_type=Alat&year=${new Date().getFullYear()}`)).text();
    const csvLines = logCsv.trim().split(/\r?\n/).slice(1);
    assert.equal(csvLines.length, Number(logFull.summary.trx_count), 'Logistics CSV row count must match filtered summary count');

    // Laporan Stok (Barang Masuk) list, create (+ auto sync into warehouse_stock), CSV export, and cross-PT 403 isolation
    const sinBefore = (await mgrMsi.api('logistics_stock_in_list', { query: { company_id: msiCo.id } })).json;
    assert.ok(Number(sinBefore.summary.trx_count) >= 4, 'Seeded MSI stock-in records must exist');
    const stkBefore = (await mgrMsi.api('stock_list', { query: { company_id: msiCo.id } })).json.items.find((x) => x.item_name === 'Infusion Set Dewasa Steril');
    const sinCreate = await mgrMsi.api('logistics_stock_in_create', {
      method: 'POST',
      body: {
        company_id: msiCo.id,
        receipt_date: '2026-12-03',
        supplier_name: 'PT Medika Nusantara Sejahtera',
        item_type: 'BMHP',
        product_name: 'Infusion Set Dewasa Steril',
        batch_no: 'LOT-TEST-99',
        qty: 25,
        unit: 'Box',
        unit_cost: 260000,
      },
    });
    assert.equal(sinCreate.status, 200, 'Stock-in create must succeed: ' + sinCreate.text);
    const stkAfter = (await mgrMsi.api('stock_list', { query: { company_id: msiCo.id } })).json.items.find((x) => x.item_name === 'Infusion Set Dewasa Steril');
    assert.equal(Number(stkAfter.qty_on_hand), Number(stkBefore.qty_on_hand) + 25, 'Stock-in create must increment warehouse_stock qty_on_hand');
    const sinAfter = (await mgrMsi.api('logistics_stock_in_list', { query: { company_id: msiCo.id } })).json;
    const sinCsv = await (await mgrMsi.raw(`/api.php?action=logistics_stock_in_export&company_id=${msiCo.id}`)).text();
    assert.equal(sinCsv.trim().split(/\r?\n/).slice(1).length, Number(sinAfter.summary.trx_count), 'Stock-in CSV row count must match filtered summary');
    assert.equal((await staffMsi.raw(`/api.php?action=logistics_stock_in_export&company_id=${bumaCo.id}`)).status, 403, 'Cross-PT stock-in export must be 403');

    // PO multi-item invoice deduplication check
    const poRes = (await mgrMsi.api('po_list', { query: { company_id: msiCo.id } })).json;
    assert.equal(poRes.summary.line_count > poRes.summary.unique_invoices, true, 'Multi-item invoice should have more lines than unique invoices');
    assert.ok(Number(poRes.summary.pending_qty) > 0, 'PO summary must expose pending_qty for barang yang akan keluar');
    const tarakanTop = poRes.top10_outlets.find((o) => o.outlet_name === 'RSUD Tarakan Jakarta');
    assert.equal(Number(tarakanTop.invoice_count), 1, 'Multi-item FKT-MSI-9001 must count as 1 invoice');
    assert.equal(Number(tarakanTop.total_invoice_value), 42500000, 'Multi-item FKT-MSI-9001 total must not be tripled');

    // Payroll generate + publish + THP formula + PDF download by owner
    const curY = new Date().getFullYear();
    const curM = new Date().getMonth() + 1;
    const genRes = await mgrMsi.api('payroll_generate', { method: 'POST', body: { company_id: msiCo.id, year: curY, month: curM } });
    assert.equal(genRes.status, 200);
    const slipsNow = (await mgrMsi.api('payroll_list', { query: { company_id: msiCo.id, year: curY, month: curM } })).json.items;
    const salesSlip = slipsNow.find((s) => Number(s.user_id) === Number(sLogin.user.id));
    assert.ok(salesSlip, 'Generated slip for sales.msi must exist');
    assert.equal(Number(salesSlip.thp), Number(salesSlip.total_earnings) - Number(salesSlip.total_deductions), 'THP must equal total_earnings - total_deductions (excluding bpjs_employer)');
    assert.equal((await mgrMsi.api('payroll_publish', { method: 'POST', body: { id: salesSlip.id } })).status, 200);
    const ownSlipPdf = await staffMsi.raw(`/api.php?action=payroll_slip_pdf&id=${salesSlip.id}`);
    assert.equal(ownSlipPdf.status, 200);
    assert.ok((await ownSlipPdf.text()).startsWith('%PDF-1.4'), 'Published slip PDF must be valid %PDF-1.4');
    console.log(`[7/8] Finance partial piutang, Logistics 5,000-row p95=${p95.toFixed(1)}ms, PO dedup, and Payroll THP+PDF verified.`);

    // --- TEST: PWA MANIFEST, SERVICE WORKER & ICONS ---
    const mfRes = await fetch(BASE + '/manifest.webmanifest');
    assert.equal(mfRes.status, 200, 'manifest.webmanifest must return HTTP 200');
    const mfJson = await mfRes.json();
    assert.equal(mfJson.display, 'standalone', 'PWA manifest display must be standalone');
    assert.ok(Array.isArray(mfJson.icons) && mfJson.icons.length >= 3, 'PWA manifest must provide 192/512/maskable icons');
    assert.ok(Array.isArray(mfJson.shortcuts) && mfJson.shortcuts.length >= 4, 'PWA manifest must provide app shortcuts');
    for (const ic of mfJson.icons) {
      const icRes = await fetch(BASE + '/' + ic.src);
      assert.equal(icRes.status, 200, `PWA icon ${ic.src} must return HTTP 200`);
      const buf = await icRes.arrayBuffer();
      assert.ok(buf.byteLength > 100, `PWA icon ${ic.src} must not be empty`);
    }
    const swRes = await fetch(BASE + '/sw.js');
    assert.equal(swRes.status, 200, 'sw.js must return HTTP 200');
    assert.equal(swRes.headers.get('service-worker-allowed'), '/', 'sw.js must emit Service-Worker-Allowed header');
    const swTxt = await swRes.text();
    assert.ok(swTxt.includes('CACHE_NAME'), 'sw.js must define cache logic');

    // --- TEST: HEADLESS CHROMIUM ACROSS 360, 390, 768, 1024, 1440 px ---
    const browserResults = await runCdpBrowserChecks();
    console.log('[8/8] Headless Chromium React + Bootstrap 5 + PWA + responsive/a11y/reduced-motion verified:');
    browserResults.viewportReport.forEach((line) => console.log('      -', line));

    // Also scan all React/UI source files for stray em-dashes (R-02 check)
    const walkFiles = (dir) => {
      const out = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walkFiles(full));
        else if (/\.(js|jsx|css)$/.test(entry.name)) out.push(path.relative(ROOT, full));
      }
      return out;
    };
    const filesToScan = ['index.php', 'manifest.webmanifest', 'sw.js', ...walkFiles(path.join(ROOT, 'frontend', 'src'))];
    for (const f of filesToScan) {
      const txt = fs.readFileSync(path.join(ROOT, f), 'utf8');
      assert.equal(txt.includes('—'), false, `Found forbidden em-dash in ${f}`);
    }
    console.log('[PASS] Zero em dashes in React/Bootstrap/PWA UI source files. ALL CHECKS PASSED!');
  } finally {
    php.kill('SIGKILL');
    // Re-seed clean SQLite DB so the workspace is left clean for the user!
    await new Promise((r) => setTimeout(r, 300));
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(DB_PATH + suffix)) fs.rmSync(DB_PATH + suffix, { force: true });
    }
  }
}

main().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
