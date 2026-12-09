// Record the gameplay video frame by frame on a virtual clock, so slow software rendering still gives smooth 30 fps.
// node scripts/capture-video.cjs <url> <outdir>
// Writes <outdir>/frames/f00000.jpg … and <outdir>/audio-log.json (every sound the game played, in video time).
// scripts/mix-video-audio.py rebuilds the soundtrack from the game's own audio files using that log.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [url, out] = process.argv.slice(2);
const FPS = 30;
const W = 1920;
const H = 1080;
fs.mkdirSync(path.join(out, 'frames'), { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await page.clock.install();
  await page.addInitScript(() => {
    const log = (window.__thinWallsAudioLog = []);
    let n = 0;
    const P = HTMLMediaElement.prototype;
    const play = P.play;
    const pause = P.pause;
    const vol = Object.getOwnPropertyDescriptor(P, 'volume');
    P.play = function () {
      this.__id ??= ++n;
      log.push({ kind: 'play', id: this.__id, src: new URL(this.src).pathname, vol: this.volume, loop: this.loop, t: performance.now() });
      return play.call(this);
    };
    P.pause = function () {
      if (this.__id) log.push({ kind: 'pause', id: this.__id, t: performance.now() });
      return pause.call(this);
    };
    Object.defineProperty(P, 'volume', {
      configurable: true,
      get() {
        return vol.get.call(this);
      },
      set(v) {
        if (this.__id) log.push({ kind: 'vol', id: this.__id, vol: v, t: performance.now() });
        vol.set.call(this, v);
      },
    });
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__thinWalls);
  await page.clock.pauseAt(Date.now() + 2000);
  // warm the model cache so props don't pop in late
  const names = ['bed', 'cello', 'musicbox', 'parrot', 'typewriter', 'radio', 'dog', 'baby', 'sewing', 'clock', 'laughter', 'footsteps', 'purr', 'harmonica', 'kettle', 'snore', 'cough', 'drip', 'keyrack', 'bell'];
  for (const n of names) await page.evaluate((n) => window.__thinWalls.probeModel(n), n);
  await page.evaluate(() => {
    const c = document.createElement('div');
    c.id = '__cursor';
    c.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M3 2l7 19 2.5-7.5L20 11z" fill="#fff" stroke="#000" stroke-width="1.5"/></svg>';
    c.style.cssText = 'position:fixed;left:960px;top:700px;z-index:99999;pointer-events:none;';
    document.body.appendChild(c);
    const card = document.createElement('div');
    card.id = '__card';
    card.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#0a0f1e;color:#f3e6c8;display:none;flex-direction:column;align-items:center;justify-content:center;font-family:Georgia,serif;text-align:center;';
    document.body.appendChild(card);
  });

  const t0 = await page.evaluate(() => performance.now());
  let frame = 0;
  let cur = { x: 960, y: 700 };
  async function tick(n = 1) {
    for (let k = 0; k < n; k++) {
      const ms = Math.round(((frame + 1) * 1000) / FPS) - Math.round((frame * 1000) / FPS);
      await page.clock.runFor(ms);
      await page.screenshot({ path: path.join(out, 'frames', `f${String(frame).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
      frame++;
    }
  }
  const sec = (s) => tick(Math.round(s * FPS));
  async function moveTo(p, s = 0.6) {
    const from = { ...cur };
    const n = Math.max(1, Math.round(s * FPS));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      cur = { x: from.x + (p.x - from.x) * e, y: from.y + (p.y - from.y) * e };
      await page.evaluate(({ x, y }) => Object.assign(document.getElementById('__cursor').style, { left: `${x}px`, top: `${y}px` }), cur);
      await tick();
    }
  }
  async function click(p, s) {
    await moveTo(p, s);
    await page.mouse.click(p.x, p.y);
    await tick(2);
  }
  const el = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const pos = (kind, id) => page.evaluate(([k, i]) => window.__thinWalls.screenPos(k, i), [kind, id]);
  const waitReal = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 180000 });
  async function card(html, s) {
    await page.evaluate((h) => {
      const c = document.getElementById('__card');
      c.innerHTML = h;
      c.style.display = 'flex';
    }, html);
    await sec(s);
    await page.evaluate(() => (document.getElementById('__card').style.display = 'none'));
  }
  async function listen(pointId, s = 5.3) {
    await click(await pos('point', pointId), 0.7);
    await sec(s);
  }
  async function hang(guest, room) {
    await click(await el(`.guest[data-id="${guest}"]`), 0.45);
    await click(await pos('room', room), 0.55);
  }
  async function room(r) {
    await click(await pos('room', r), 0.5);
  }
  async function startNight(i) {
    await page.evaluate((i) => window.__thinWalls.start(i), i);
    await waitReal(() => !document.querySelector('#voicemail').hidden);
    await page.waitForTimeout(8000); // real time for the bed models to load
  }

  // ---- title ----
  await sec(2.5);
  await click(await el('#play'), 0.8);
  await waitReal(() => !document.querySelector('#voicemail').hidden);
  await page.waitForTimeout(8000);

  // ---- night 1: full voicemail, listen at three doors, a wrong guess, then the fix ----
  await sec(16.6);
  await click(await el('#vm-close'), 0.6);
  await listen('door-101');
  await listen('door-102');
  await listen('door-103');
  await hang('okafor', '102');
  await hang('pell', '101');
  await hang('ruiz', '103');
  await click(await el('#bell'), 0.6);
  await sec(2.5);
  await room('101'); // pick up Pell's key
  await room('102'); // hang it on 102, picks up Okafor's key
  await room('101'); // hang Okafor on 101
  await click(await el('#bell'), 0.6);
  await page.waitForTimeout(3000);
  await sec(3.5);
  await page.waitForTimeout(3000);
  await sec(3.5);
  await moveTo({ x: 1500, y: 900 }, 0.4);
  await sec(1);

  // ---- jump to the last night ----
  await page.evaluate(() => (document.querySelector('#done').hidden = true));
  await page.evaluate(() => {
    const c = document.getElementById('__card');
    c.innerHTML = '<div style="font-size:64px">Night 6</div><div style="font-size:30px;margin-top:18px;opacity:.8">Eight rooms, two floors. Through the walls, every sound is muffled and mixed.</div>';
    c.style.display = 'flex';
  });
  await startNight(5);
  await sec(2.8);
  await page.evaluate(() => (document.getElementById('__card').style.display = 'none'));
  await sec(9.5);
  await click(await el('#vm-close'), 0.6);
  await listen('wall-101-102');
  await listen('vent-104-204');
  const sol = await page.evaluate(() => window.__thinWalls.level.solution);
  for (const [g, r] of Object.entries(sol)) await hang(g, r);
  await click(await el('#bell'), 0.6);
  await page.waitForTimeout(4000);
  await sec(2);
  await page.waitForTimeout(5000);
  await sec(2);
  await page.waitForTimeout(3000);
  await moveTo({ x: 1700, y: 1000 }, 0.4);
  await sec(7);

  // ---- end card ----
  await card(
    '<div style="font-size:84px;letter-spacing:4px">THIN WALLS</div>' +
      '<div style="font-size:30px;margin-top:16px;opacity:.85">A listening puzzle in six nights at the Hotel Halcyon</div>' +
      '<div style="font-size:34px;margin-top:48px">Play free in your browser</div>' +
      '<div style="font-size:34px;margin-top:8px;color:#ffc27a">christu117.github.io/thin-walls</div>' +
      '<div style="font-size:24px;margin-top:56px;opacity:.7">3D props: Hyper3D Rodin · Voice, sound effects and music: ElevenLabs · Code: Claude</div>',
    5,
  );

  const log = await page.evaluate((t0) => window.__thinWallsAudioLog.map((e) => ({ ...e, t: (e.t - t0) / 1000 })), t0);
  fs.writeFileSync(path.join(out, 'audio-log.json'), JSON.stringify({ fps: FPS, frames: frame, events: log }, null, 1));
  console.log(`frames ${frame} (${(frame / FPS).toFixed(1)} s), audio events ${log.length}`);
  await browser.close();
})();
