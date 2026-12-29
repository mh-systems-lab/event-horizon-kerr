import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

const BROWSER_BIN = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!BROWSER_BIN) {
  throw new Error('No Chrome/Edge binary found for headless WebGL verification.');
}

const PORT = Number(process.env.TEST_PORT || 3000);
const CDP_PORT = Number(process.env.CDP_PORT || 9333);
const SCREENSHOT_DIR = path.resolve('tests/screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        `Runtime exception: ${res.exceptionDetails.text} ${JSON.stringify(res.exceptionDetails.exception)}`
      );
    }
    return res.result?.value;
  }

  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bh-cdp-'));
  const browser = spawn(
    BROWSER_BIN,
    [
      '--headless=new',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--force-device-scale-factor=1',
      '--window-size=1280,720',
      `http://127.0.0.1:${PORT}`,
    ],
    { stdio: 'ignore' }
  );

  let client;
  try {
    await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/list`, 15000);
    let pageTarget;
    for (let i = 0; i < 20; i += 1) {
      const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) break;
      await sleep(250);
    }
    assert.ok(pageTarget, 'Expected CDP page target');

    client = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Log.enable');

    await waitForHttp(`http://127.0.0.1:${PORT}`);
    for (let i = 0; i < 40; i += 1) {
      const ready = await client.eval(
        `document.readyState === 'complete' && Boolean(document.querySelector('canvas'))`
      );
      if (ready) break;
      await sleep(250);
    }
    await sleep(1600);

    const canvasDiag = await client.eval(`(() => {
      const c = document.querySelector('canvas');
      if (!c) return { ok: false, reason: 'no canvas' };
      const rect = c.getBoundingClientRect();
      const coverLines = Array.from(document.querySelectorAll('[data-cover-line]'));
      const coverVisible = coverLines.length === 3 && coverLines.every((el) => parseFloat(getComputedStyle(el).opacity) > 0.9);
      return { ok: rect.width > 100 && rect.height > 100, w: rect.width, h: rect.height, coverVisible };
    })()`);
    assert.ok(canvasDiag.ok, `Canvas dimensions invalid: ${JSON.stringify(canvasDiag)}`);
    assert.equal(canvasDiag.coverVisible, true, 'Expected IntroCover GSAP split-line reveal to complete');

    // Screenshot 1: Cover over live Kerr Black Hole (should be clean pitch-black shadow, no jet smudge)
    const shot1 = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCREENSHOT_DIR, '01-cover.png'), Buffer.from(shot1.data, 'base64'));
    console.log('step: 01-cover saved');

    // Verify wheel AND keyboard scroll behind cover do NOT advance page or show vertical overflow
    const coverLockDiag = await client.eval(`(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))()`);
    assert.ok(
      coverLockDiag.scrollHeight <= coverLockDiag.innerHeight + 2,
      `Expected no vertical page overflow while IntroCover is active: ${JSON.stringify(coverLockDiag)}`
    );
    await client.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: 640,
      y: 360,
      deltaX: 0,
      deltaY: 500,
    });
    await client.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key: 'PageDown',
      code: 'PageDown',
      windowsVirtualKeyCode: 34,
    });
    await client.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'PageDown',
      code: 'PageDown',
      windowsVirtualKeyCode: 34,
    });
    await sleep(300);
    const scrollBeforeEnter = await client.eval(`window.scrollY`);
    assert.equal(scrollBeforeEnter, 0, 'Expected wheel & keyboard scroll to stay locked at 0 behind cover');

    // Enter silently, then also verify Audio toggle + Act 00 GSAP reveal
    const entered = await client.eval(`(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const silentBtn = btns.find((b) => b.textContent?.includes('ENTRAR EN SILENCIO'));
      if (!silentBtn) return false;
      silentBtn.click();
      return true;
    })()`);
    assert.equal(entered, true, 'Expected silent enter button');
    await sleep(1200);

    const mainDiag = await client.eval(`(() => {
      const main = document.querySelector('main');
      const chapters = document.querySelectorAll('[data-bh-chapter]').length;
      const h1s = Array.from(document.querySelectorAll('h1')).filter((el) => !el.closest('dialog') && !el.closest('[inert]'));
      const act0Lines = Array.from(document.querySelectorAll('[data-bh-chapter="0"] [data-split-line]'));
      const act0Visible = act0Lines.every((el) => parseFloat(getComputedStyle(el).opacity) > 0.9);
      return {
        inert: main?.hasAttribute('inert'),
        chapters,
        visibleH1Count: h1s.length,
        act0Visible,
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    })()`);
    assert.equal(mainDiag.inert, false);
    assert.equal(mainDiag.chapters, 6);
    assert.equal(mainDiag.visibleH1Count, 1);
    assert.equal(mainDiag.act0Visible, true, 'Expected Act 00 split-text reveal to complete after entry');
    assert.equal(mainDiag.overflowX, false, 'Unexpected horizontal overflow on desktop');

    // Test RelativisticReticle under real pointer movement across center shadow & left disk wing
    await client.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 640,
      y: 320,
      pointerType: 'mouse',
    });
    await sleep(220);
    const reticleCenter = await client.eval(`(() => {
      const container = document.querySelector('.z-20.will-change-transform');
      return {
        opacity: container ? getComputedStyle(container).opacity : null,
        text: container?.textContent ?? '',
      };
    })()`);
    assert.equal(reticleCenter.opacity, '1', 'Expected RelativisticReticle visible over canvas');
    assert.ok(reticleCenter.text.includes('CAPTURA') || reticleCenter.text.includes('Δθ'), `Unexpected reticle readout: ${reticleCenter.text}`);

    // Hover over bottom dock -> reticle must hide cleanly
    await client.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 640,
      y: 690,
      pointerType: 'mouse',
    });
    await sleep(320);
    const reticleOverDock = await client.eval(`(() => {
      const container = document.querySelector('.z-20.will-change-transform');
      return container ? Number(getComputedStyle(container).opacity) : null;
    })()`);
    assert.ok(reticleOverDock !== null && reticleOverDock < 0.05, `Expected RelativisticReticle to fade out over bottom dock, got ${reticleOverDock}`);

    // Test real pointer drag orbit + Centrar reset button
    await client.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: 640,
      y: 300,
      button: 'left',
      clickCount: 1,
      pointerType: 'mouse',
    });
    for (let step = 1; step <= 6; step += 1) {
      await client.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: 640 + step * 28,
        y: 300 - step * 8,
        button: 'left',
        pointerType: 'mouse',
      });
      await sleep(25);
    }
    await client.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: 808,
      y: 252,
      button: 'left',
      clickCount: 1,
      pointerType: 'mouse',
    });
    await sleep(260);
    const hasResetBtn = await client.eval(
      `Boolean(document.querySelector('button[aria-label="Centrar órbita de cámara"]'))`
    );
    assert.equal(hasResetBtn, true, 'Expected Centrar orbit button to appear after canvas drag');
    await client.eval(`document.querySelector('button[aria-label="Centrar órbita de cámara"]')?.click()`);
    await sleep(260);
    const resetBtnAfter = await client.eval(
      `Boolean(document.querySelector('button[aria-label="Centrar órbita de cámara"]'))`
    );
    assert.equal(resetBtnAfter, false, 'Expected Centrar orbit button to clear after camera reset');
    console.log('step: reticle + orbit drag + reset verified');

    // Test Audio toggle & Pause/Resume (without aria-pressed on Pause)
    await client.eval(`document.querySelector('button[aria-label="Activar síntesis relativista"]')?.click()`);
    await sleep(120);
    const audioAfterClick = await client.eval(`(() => {
      const audioBtn = document.querySelector('button[aria-label="Silenciar síntesis relativista"]');
      return audioBtn?.getAttribute('aria-pressed');
    })()`);
    assert.equal(audioAfterClick, 'true', 'Expected Audio button to activate');

    const hasAriaPressedOnPause = await client.eval(`(() => {
      const pauseBtn = document.querySelector('button[aria-label="Pausar simulación relativista"]');
      const hasAttr = pauseBtn?.hasAttribute('aria-pressed');
      pauseBtn?.click();
      return hasAttr;
    })()`);
    assert.equal(hasAriaPressedOnPause, false);
    await sleep(120);
    const pausedOk = await client.eval(`(() => {
      const resumeBtn = document.querySelector('button[aria-label="Reanudar simulación relativista"]');
      const ok = Boolean(resumeBtn);
      resumeBtn?.click();
      return ok;
    })()`);
    assert.equal(pausedOk, true);
    await sleep(120);

    // Navigate to Act 01 (Photon Sphere) & capture clean lateral 3D Geodesics
    await client.eval(`document.querySelectorAll('nav button')[1]?.click()`);
    await sleep(1450);
    await client.eval(`document.querySelector('button[aria-label="Mostrar geodésicas de luz en 3D"]')?.click()`);
    await sleep(750);
    const shot2 = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(
      path.join(SCREENSHOT_DIR, '02-photon-sphere-geodesics.png'),
      Buffer.from(shot2.data, 'base64')
    );
    console.log('step: 02-photon-sphere saved');

    // Navigate to Act 03 (Kerr Ergosphere) -> gravitationally-lensed Ergosphere + ISCO + spin axis
    await client.eval(`document.querySelectorAll('nav button')[3]?.click()`);
    await sleep(1450);
    await client.eval(`(() => {
      const geoBtn = document.querySelector('button[aria-label="Mostrar geodésicas de luz en 3D"]');
      if (geoBtn?.getAttribute('aria-pressed') === 'true') geoBtn.click();
      const ergoBtn = document.querySelector('button[aria-label="Mostrar malla de la ergosfera e ISCO"]');
      if (ergoBtn?.getAttribute('aria-pressed') !== 'true') ergoBtn?.click();
    })()`);
    await sleep(750);
    const shot3 = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(
      path.join(SCREENSHOT_DIR, '03-kerr-ergosphere.png'),
      Buffer.from(shot3.data, 'base64')
    );
    console.log('step: 03-kerr-ergosphere saved');

    // Bidirectional scroll choreography check: jump backward from Act 03 -> Act 01 and verify re-reveal
    await client.eval(`document.querySelectorAll('nav button')[1]?.click()`);
    await sleep(1400);
    const act1BackDiag = await client.eval(`(() => {
      const lines = Array.from(document.querySelectorAll('[data-bh-chapter="1"] [data-split-line]'));
      const cta = document.querySelector('[data-bh-chapter="1"] [data-chapter-cta]');
      return {
        linesVisible: lines.length > 0 && lines.every((el) => parseFloat(getComputedStyle(el).opacity) > 0.9),
        ctaVisible: cta ? parseFloat(getComputedStyle(cta).opacity) > 0.9 : false,
      };
    })()`);
    assert.equal(act1BackDiag.linesVisible, true, 'Expected Act 01 split lines to re-reveal on backward navigation');
    assert.equal(act1BackDiag.ctaVisible, true, 'Expected Act 01 CTA to re-reveal on backward navigation');

    // Navigate to Act 04 (Time Dilation) -> verify clock ticks, widget reveal, dock clearance, slider updates lapse, and LIGO Chirp fires cleanly
    await client.eval(`document.querySelectorAll('nav button')[4]?.click()`);
    await sleep(1400);
    const act4Diag = await client.eval(`(() => {
      const ergoBtn = document.querySelector('button[aria-label="Mostrar malla de la ergosfera e ISCO"]');
      if (ergoBtn?.getAttribute('aria-pressed') === 'true') ergoBtn.click();
      const widget = document.querySelector('[data-bh-chapter="4"] [data-widget-panel]');
      const widgetVisible = widget ? parseFloat(getComputedStyle(widget).opacity) > 0.9 : false;
      const widgetRect = widget?.getBoundingClientRect();
      const dockRect = document.querySelector('footer.bh-surface')?.getBoundingClientRect();
      const gapPx = widgetRect && dockRect ? Math.round(dockRect.top - widgetRect.bottom) : -999;
      const slider = document.getElementById('probe-radius-slider');
      if (!slider) return { ok: false };
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(slider, '1.30');
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
      const chirpBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('EMITIR CHIRP LIGO'));
      chirpBtn?.click();
      return { ok: true, widgetVisible, gapPx, valueText: slider.getAttribute('aria-valuetext') };
    })()`);
    assert.equal(act4Diag.ok, true);
    assert.equal(act4Diag.widgetVisible, true, 'Expected Act 04 TimeDilationClockWidget panel to reveal cleanly');
    assert.ok(act4Diag.gapPx >= 16, `Expected Act 04 widget to clear bottom dock by >=16px, got ${act4Diag.gapPx}px`);
    assert.ok(act4Diag.valueText?.includes('1.30'));
    await sleep(600);
    const shot4a = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCREENSHOT_DIR, '04a-time-dilation.png'), Buffer.from(shot4a.data, 'base64'));
    console.log('step: 04 time dilation & LIGO chirp verified');

    // Navigate to Act 05 (Observatory Lab) & test ALL 5 presets
    await client.eval(`document.querySelectorAll('nav button')[5]?.click()`);
    await sleep(1450);

    const presetTests = [
      { label: 'M87*', expectedSpin: '0.940', shot: '04-observatory-m87.png' },
      { label: 'Sagitario A*', expectedSpin: '0.900', shot: '04b-sgra.png' },
      { label: 'Schwarzschild Puro', expectedSpin: '0.000', shot: '04c-schwarzschild.png' },
      { label: 'Cygnus X-1', expectedSpin: '0.990', shot: '04d-cygnus.png' },
      { label: 'Gargantua', expectedSpin: '0.998', shot: null },
    ];

    for (const pt of presetTests) {
      await client.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === '${pt.label}');
        btn?.click();
      })()`);
      await sleep(180);
      const spinValue = await client.eval(`document.getElementById('lab-spin-slider')?.value`);
      assert.ok(
        Math.abs(Number(spinValue) - Number(pt.expectedSpin)) < 0.005,
        `Expected spin ${pt.expectedSpin} for ${pt.label}, got ${spinValue}`
      );
      await sleep(750);
      if (pt.shot) {
        const s = await client.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(SCREENSHOT_DIR, pt.shot), Buffer.from(s.data, 'base64'));
      }
    }

    const labLayout = await client.eval(`(() => {
      const h2 = document.getElementById('bh-title-5')?.getBoundingClientRect();
      const lab = document.getElementById('lab-spin-slider')?.closest('.bh-surface')?.getBoundingClientRect();
      const dock = document.querySelector('footer.bh-surface')?.getBoundingClientRect();
      return {
        h2Visible: Boolean(h2 && h2.top >= 0 && h2.bottom <= window.innerHeight),
        labVisible: Boolean(lab && lab.top >= 0 && lab.bottom <= window.innerHeight),
        noDockOverlap: Boolean(lab && dock && lab.bottom <= dock.top + 2),
      };
    })()`);
    assert.ok(labLayout.h2Visible, 'Expected Act 05 headline visible inside viewport');
    assert.ok(labLayout.labVisible, 'Expected Act 05 Observatory Lab fully inside viewport');
    assert.ok(labLayout.noDockOverlap, 'Expected Observatory Lab not to overlap bottom pill dock');

    // Verify Act 05 stays fully revealed even at maxScroll (bottom colophon)
    await client.eval(`window.scrollTo({ top: document.documentElement.scrollHeight - window.innerHeight, behavior: 'instant' })`);
    await sleep(300);
    const act5BottomDiag = await client.eval(`(() => {
      const lab = document.querySelector('[data-bh-chapter="5"] [data-widget-panel]');
      const lines = Array.from(document.querySelectorAll('[data-bh-chapter="5"] [data-split-line]'));
      return {
        labOpacity: lab ? Number(getComputedStyle(lab).opacity) : 0,
        linesOpacity: lines.map((el) => Number(getComputedStyle(el).opacity)),
      };
    })()`);
    assert.ok(act5BottomDiag.labOpacity > 0.9, `Expected Act 05 lab visible at maxScroll, got ${act5BottomDiag.labOpacity}`);
    assert.ok(act5BottomDiag.linesOpacity.every((o) => o > 0.9), `Expected Act 05 title lines visible at maxScroll`);
    console.log('step: all 5 Observatory presets verified');

    // Open native <dialog> Expediente Relativista -> switch to Astrophysics mode -> Esc dismiss
    await client.eval(`(() => {
      const expBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Expediente'));
      expBtn?.click();
    })()`);
    await sleep(450);
    await client.eval(`(() => {
      const astroBtn = Array.from(document.querySelectorAll('dialog button')).find((b) => b.textContent?.includes('ASTROFÍSICO'));
      astroBtn?.click();
    })()`);
    await sleep(300);
    const dialogState = await client.eval(`(() => {
      const d = document.querySelector('dialog');
      return {
        open: Boolean(d?.open),
        hasFormula: Boolean(d?.textContent?.includes('Formulación relativista')),
      };
    })()`);
    assert.equal(dialogState.open, true, 'Expected native <dialog> to open via showModal()');
    assert.equal(dialogState.hasFormula, true, 'Expected Astrophysics mode equation box inside dialog');
    const shot5 = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCREENSHOT_DIR, '05-deepdive-dialog.png'), Buffer.from(shot5.data, 'base64'));

    await client.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
      nativeVirtualKeyCode: 27,
    });
    await client.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
      nativeVirtualKeyCode: 27,
    });
    await sleep(450);
    const dialogAfterEsc = await client.eval(`Boolean(document.querySelector('dialog')?.open)`);
    assert.equal(dialogAfterEsc, false, 'Expected Esc to dismiss native <dialog>');

    // Mobile viewport (390x844) on Act 04 & Act 05: zero horizontal overflow & widgets clear dock
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(300);
    await client.eval(`(() => {
      const ch4 = document.getElementById('chapter-time-dilation');
      if (ch4) {
        const y = ch4.getBoundingClientRect().top + window.scrollY + Math.round(window.innerHeight * 0.1);
        window.scrollTo({ top: y, behavior: 'instant' });
      }
    })()`);
    await sleep(450);
    const mobileAct4Diag = await client.eval(`(() => {
      const widget = document.querySelector('[data-bh-chapter="4"] [data-widget-panel]')?.getBoundingClientRect();
      const dock = document.querySelector('footer.bh-surface')?.getBoundingClientRect();
      return {
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        gapPx: widget && dock ? Math.round(dock.top - widget.bottom) : -999,
      };
    })()`);
    assert.equal(mobileAct4Diag.overflowX, false, 'Unexpected horizontal overflow on mobile Act 04');
    assert.ok(mobileAct4Diag.gapPx >= 12, `Expected mobile Act 04 widget to clear dock cleanly, got ${mobileAct4Diag.gapPx}px`);

    await client.eval(`(() => {
      const ch5 = document.getElementById('chapter-free-observatory');
      if (ch5) {
        const y = ch5.getBoundingClientRect().top + window.scrollY + Math.round(window.innerHeight * 0.1);
        window.scrollTo({ top: y, behavior: 'instant' });
      }
    })()`);
    await sleep(500);
    const mobileDiag = await client.eval(`(() => {
      const lab = document.getElementById('lab-spin-slider')?.closest('.bh-surface')?.getBoundingClientRect();
      const dock = document.querySelector('footer.bh-surface')?.getBoundingClientRect();
      return {
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        labBottom: lab?.bottom ?? null,
        dockTop: dock?.top ?? null,
        labBottomOk: Boolean(lab && dock && lab.bottom <= dock.top + 2),
      };
    })()`);
    assert.equal(mobileDiag.overflowX, false, 'Unexpected horizontal overflow on mobile 390px');
    assert.equal(
      mobileDiag.labBottomOk,
      true,
      `Expected mobile Observatory Lab not to collide with dock: ${JSON.stringify(mobileDiag)}`
    );
    const shot6 = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCREENSHOT_DIR, '06-mobile-act05.png'), Buffer.from(shot6.data, 'base64'));

    // Reset to desktop & test initial load with prefers-reduced-motion: reduce active BEFORE navigation
    await client.send('Emulation.clearDeviceMetricsOverride');
    await client.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    await client.send('Page.navigate', { url: `http://127.0.0.1:${PORT}` });
    await sleep(1200);
    const rmInitial = await client.eval(`(() => {
      const coverLines = Array.from(document.querySelectorAll('[data-cover-line]'));
      const silentBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('ENTRAR EN SILENCIO'));
      const coverVisible = coverLines.length === 3 && coverLines.every((el) => parseFloat(getComputedStyle(el).opacity) > 0.9);
      silentBtn?.click();
      return { coverVisible };
    })()`);
    assert.equal(rmInitial.coverVisible, true, 'Expected IntroCover immediately visible on initial reduced-motion load');
    await sleep(300);
    const rmAfterEnter = await client.eval(`(() => {
      const act0Lines = Array.from(document.querySelectorAll('[data-bh-chapter="0"] [data-split-line]'));
      const act1Lines = Array.from(document.querySelectorAll('[data-bh-chapter="1"] [data-split-line]'));
      return {
        act0Visible: act0Lines.every((el) => parseFloat(getComputedStyle(el).opacity) > 0.9),
        act1Visible: act1Lines.every((el) => parseFloat(getComputedStyle(el).opacity) > 0.9),
      };
    })()`);
    assert.equal(rmAfterEnter.act0Visible, true, 'Expected Act 00 immediately visible under reduced motion');
    assert.equal(rmAfterEnter.act1Visible, true, 'Expected Act 01 static visible under reduced motion');

    const runtimeErrors = client.events.filter((ev) => {
      if (ev.method === 'Runtime.exceptionThrown') return true;
      if (ev.method === 'Log.entryAdded' && ev.params?.entry?.level === 'error') return true;
      if (ev.method === 'Runtime.consoleAPICalled' && ev.params?.type === 'error') return true;
      return false;
    });
    assert.equal(
      runtimeErrors.length,
      0,
      `Console/Runtime errors detected: ${JSON.stringify(runtimeErrors, null, 2)}`
    );

    console.log('E2E_VERIFICATION_PASSED: full WebGL + reticle + drag + audio/pause + all 5 presets + dialog + mobile + reduced-motion verified with 0 errors.');
  } finally {
    client?.close();
    browser.kill('SIGTERM');
    await sleep(350);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Ignore locked temp profile files on Windows after browser termination
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
