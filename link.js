/* HOST (any device + printer) <-> CAM (screen + camera). WebRTC via PeerJS; printing via Web Serial (SPP). */
(() => {
  const PRE = 'recibooth-';
  /* Saved with the app's other settings. */
  const H = () => cfg.hosting || (cfg.hosting = { on: false, role: 'host', code: '' });

  let peer, conn, last, retry, queue = Promise.resolve(), status = 'Off', draft = '';
  const waiting = new Map(), printed = new Set();

  const say = (t) => { status = t; const s = document.getElementById('lkS'); if (s) s.textContent = t; };
  const note = (t) => { say(t); toast(t); };

  /* The HOST prints with whatever is chosen in Settings > Print, on any device. */
  const route = () => {
    if (cfg.printerMode === 'portable') return cfg.portableLink === 'spp' ? 'spp' : 'ble';
    return window.pbPrint?.print && cfg.printerName ? 'windows' : 'spp';
  };

  /* "Enable hosting" switch: spring movement, with motion blur that follows the knob's speed. */
  let shown, pos = 0, vel = 0, raf = 0;
  const css = document.createElement('style');
  css.textContent = '.lksw{position:relative;display:inline-block;width:64px;height:44px;flex:none;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '.lksw input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;z-index:1}' +
    '.lksw svg{position:absolute;left:0;top:5px;overflow:visible;border-radius:17px}' +
    '.lksw input:focus-visible+svg{outline:3px solid var(--a);outline-offset:3px}';
  document.head.appendChild(css);
  const toggle = (on) => `<label class="lksw"><input type="checkbox" role="switch" aria-label="Enable hosting" id="lkOn"${on ? ' checked' : ''}>` +
    '<svg width="64" height="34" viewBox="0 0 64 34" aria-hidden="true">' +
    '<filter id="lkBlur" filterUnits="userSpaceOnUse" x="-16" y="-4" width="96" height="42"><feGaussianBlur stdDeviation="0 0"/></filter>' +
    '<rect width="64" height="34" rx="17" style="fill:var(--lo)"/><rect id="lkFill" width="64" height="34" rx="17" style="fill:var(--acc)"/>' +
    '<rect x=".75" y=".75" width="62.5" height="32.5" rx="16.25" fill="none" style="stroke:var(--edge)" stroke-width="1.5"/>' +
    '<ellipse id="lkKnob" cy="17" rx="13" ry="13"/></svg></label>';

  function slide(el, on) {
    const knob = el.querySelector('#lkKnob'), fill = el.querySelector('#lkFill'), blur = el.querySelector('#lkBlur feGaussianBlur');
    const to = on ? 1 : 0;
    const draw = () => {
      const speed = Math.abs(vel) * 30, stretch = Math.min(7, speed * .03), p = Math.max(0, Math.min(1, pos));
      knob.setAttribute('cx', 17 + pos * 30);
      knob.setAttribute('rx', 13 + stretch);
      knob.setAttribute('ry', 13 - stretch * .3);
      knob.style.fill = `color-mix(in srgb, var(--bg) ${p * 100}%, var(--mute))`;
      fill.style.opacity = p;
      blur.setAttribute('stdDeviation', `${Math.min(6, speed * .025)} 0`);
      if (speed > 4) knob.setAttribute('filter', 'url(#lkBlur)'); else knob.removeAttribute('filter');
    };
    cancelAnimationFrame(raf);
    if (shown === undefined || matchMedia('(prefers-reduced-motion: reduce)').matches) { shown = on; pos = to; vel = 0; return draw(); }
    shown = on;
    let before = performance.now();
    const step = (now) => {
      const dt = Math.max(0, Math.min(.032, (now - before) / 1000)); before = now;
      vel += (260 * (to - pos) - 24 * vel) * dt;
      pos += vel * dt;
      if (Math.abs(to - pos) < .002 && Math.abs(vel) < .03) { pos = to; vel = 0; return draw(); }
      draw();
      if (knob.isConnected) raf = requestAnimationFrame(step);
    };
    draw();
    if (pos !== to || vel) raf = requestAnimationFrame(step);
  }

  function panel() {
    const h = H(), host = h.role === 'host';
    let el = document.getElementById('lkSec');
    if (!el) {
      el = document.createElement('div'); el.id = 'lkSec';
      (document.querySelector('#sbody .spane[data-t="Print"]') || document.getElementById('sbody')).appendChild(el);
    }
    const sel = (id, list, v) => `<select id="${id}">` + list.map(([k, n]) => `<option value="${k}"${k == v ? ' selected' : ''}>${n}</option>`).join('') + '</select>';
    const row = (label, x) => `<div class="rw"><span>${label}</span>${x}</div>`;
    el.innerHTML = '<div class="sec">Hosting</div>' +
      row('Enable hosting', toggle(h.on)) +
      row('This device', sel('lkRole', [['host', 'HOST'], ['cam', 'CAM']], h.role)) +
      row('Offline mode', `<input type="checkbox" id="lkNet"${h.offline ? ' checked' : ''}>`) +
      row('Status', '<b id="lkS"></b>') +
      `<div class="rw"${h.offline ? '' : ' style="opacity:.4"'}><span>Same Wi-Fi or hotspot</span><button class="btn sm pri" id="lkQr"${h.offline ? '' : ' disabled'}>Connect via QR</button></div>` +
      (host
        ? (h.offline ? '' : row('Code', `<b>${h.code || '-'}</b>`)) +
          (route() === 'spp' ? row('Printer (SPP)', '<button class="btn sm" id="lkPort">Choose printer</button>') : '') +
          row('Last received', '<button class="btn sm" id="lkAgain">Print again</button>') +
          '<p class="hint">The printer and its settings are under Settings > Print.</p>' +
          '<p class="hint">Photos from CAM are in the Event gallery, under events ending in " - Hosting".</p>'
        : h.offline ? '' : row('Type code', `<input id="lkCode" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="TYPE CODE"><button class="btn sm pri" id="lkJoin">Join</button>`));
    const changed = shown !== undefined && shown !== h.on;
    slide(el, h.on);
    /* Hosting off: everything under "Enable hosting" is grayed out and cannot be clicked. */
    if (!h.on) el.querySelectorAll('.rw, .hint').forEach((r, i) => {
      if (!i) return;
      r.style.opacity = '.4';
      r.querySelectorAll('select, input, button').forEach((x) => (x.disabled = true));
    });
    /* The rows below fade smoothly when the switch changes. */
    if (changed) el.querySelectorAll('.rw, .hint').forEach((r, i) => {
      if (i) r.animate([{ opacity: h.on ? .4 : 1 }, { opacity: r.style.opacity || 1 }], { duration: 380, easing: 'ease' });
    });
    say(status);
    const on = (id, ev, fn) => { const x = el.querySelector('#' + id); if (x) x[ev] = fn; };
    on('lkOn', 'onchange', (e) => apply({ on: e.target.checked }));
    on('lkRole', 'onchange', (e) => apply({ role: e.target.value, code: '' }));
    on('lkNet', 'onchange', (e) => apply({ offline: e.target.checked }));
    on('lkQr', 'onclick', () => pairQr().catch((e) => note(e.message)));
    on('lkPort', 'onclick', pickPort);
    on('lkAgain', 'onclick', () => (last ? print(last).catch((e) => note(e.message)) : note('Nothing received yet')));
    const box = el.querySelector('#lkCode');
    if (box) { box.value = draft || h.code; box.oninput = () => { draft = box.value.toUpperCase().trim(); box.value = draft; }; }
    on('lkJoin', 'onclick', () => { const c = box.value.trim(); if (c.length !== 8) return note('The code is 8 characters'); apply({ code: c }); });
  }

  function apply(change) {
    const h = Object.assign(H(), change);
    if (h.on && h.role === 'host' && !h.code) h.code = newCode();
    save(); draft = ''; start(); panel();
  }

  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');

  function start() {
    clearTimeout(retry);
    pc?.close(); pc = null;
    const old = peer; peer = conn = null; old?.destroy();
    const h = H(), host = h.role === 'host';
    if (!h.on) return say('Off');
    if (h.offline) return say('Offline: tap "Connect via QR"');
    if (!host && !h.code) return say('Type the HOST code');
    if (!window.Peer) return say('No internet: PeerJS did not load');
    peer = host ? new Peer(PRE + h.code) : new Peer();
    say(host ? 'Waiting for iPad…' : 'Connecting to HOST…');
    peer.on('open', () => { if (!host) wire(peer.connect(PRE + h.code, { reliable: true })); });
    peer.on('connection', wire);
    peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.reconnect(), 2000));
    peer.on('error', (e) => { say('Connection: ' + e.type); if (e.type !== 'peer-unavailable' && e.type !== 'unavailable-id' && e.type !== 'network') return; clearTimeout(retry); retry = setTimeout(start, 4000); });
  }

  /* ---- Offline: direct WebRTC on the same network, offer and answer passed as QR codes ---- */
  const LIBS = ['https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js', 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'];
  LIBS.forEach((src) => document.head.appendChild(Object.assign(document.createElement('script'), { src })));
  let pc;

  /* Makes a data channel look like a PeerJS connection, so the rest of this file works unchanged. */
  function wrap(dc) {
    const on = {}, PART = 16384;
    let head = null, parts = [], got = 0, line = Promise.resolve();
    const c = { get open() { return dc.readyState === 'open'; }, on: (ev, fn) => (on[ev] = fn) };
    c.send = (m) => {
      if (!m.buf) return dc.send(JSON.stringify(m));
      line = line.then(async () => {
        dc.send(JSON.stringify({ ...m, buf: undefined, size: m.buf.byteLength }));
        for (let i = 0; i < m.buf.byteLength; i += PART) {
          while (dc.bufferedAmount > 1e6) await new Promise((r) => setTimeout(r, 20));
          dc.send(m.buf.slice(i, i + PART));
        }
      }).catch((e) => note('Could not send: ' + e.message));
    };
    dc.binaryType = 'arraybuffer';
    dc.onopen = () => on.open?.();
    dc.onclose = () => on.close?.();
    dc.onmessage = async ({ data }) => {
      if (typeof data === 'string') {
        const m = JSON.parse(data);
        if (m.size) { head = m; parts = []; got = 0; } else on.data?.(m);
      } else if (head) {
        parts.push(data); got += data.byteLength;
        if (got >= head.size) { const m = head; head = null; m.buf = await new Blob(parts).arrayBuffer(); on.data?.(m); }
      }
    };
    return c;
  }

  const gathered = (p) => new Promise((res) => {
    if (p.iceGatheringState === 'complete') return res();
    p.addEventListener('icegatheringstatechange', () => p.iceGatheringState === 'complete' && res());
    setTimeout(res, 3000);
  });

  /* QR text: "RB1", then O (offer) or A (answer), then the SDP. */
  const pack = (d) => 'RB1' + (d.type === 'offer' ? 'O' : 'A') + d.sdp;

  function box() {
    const d = document.createElement('dialog');
    d.style.cssText = 'background:#fff;color:#000;text-align:center;border:0;border-radius:12px;padding:16px;width:min(92vw,520px)';
    d.innerHTML = '<p></p><div></div><button class="btn sm pri" data-a="next"></button> <button class="btn sm" data-a="flip">Switch camera</button> <button class="btn sm" data-a="no">Cancel</button>';
    document.body.appendChild(d); d.showModal();
    return d;
  }
  const ui = (d, text, next, flip) => {
    d.querySelector('p').textContent = text;
    const n = d.querySelector('[data-a=next]'); n.textContent = next || ''; n.hidden = !next;
    d.querySelector('[data-a=flip]').hidden = !flip;
    return d.querySelector('div');
  };

  function showQr(d, text, hint, next) {
    const q = qrcode(0, 'L'); q.addData(text); q.make();
    const area = ui(d, hint, next);
    area.innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
    return new Promise((res, rej) => {
      d.querySelector('[data-a=next]').onclick = res;
      d.querySelector('[data-a=no]').onclick = d.oncancel = () => rej(new Error('Cancelled'));
      d.done = res; /* lets a successful connection close this screen */
    });
  }

  async function scanQr(d, kind, hint) {
    const area = ui(d, hint, null, true), v = document.createElement('video'), cv = document.createElement('canvas');
    v.muted = v.playsInline = true; v.style.cssText = 'width:100%;max-height:60vh';
    area.replaceChildren(v);
    let stream, timer, facing = 'environment';
    const stop = () => { clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
    const open = async () => {
      stop();
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 } } });
      v.srcObject = stream; await v.play();
    };
    try {
      await open();
      return await new Promise((res, rej) => {
        const read = () => {
          if (!v.videoWidth) return;
          cv.width = v.videoWidth; cv.height = v.videoHeight;
          const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0);
          const hit = jsQR(x.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
          if (hit?.data.startsWith('RB1' + kind)) { clearInterval(timer); res({ type: kind === 'O' ? 'offer' : 'answer', sdp: hit.data.slice(4) }); }
        };
        timer = setInterval(read, 200);
        d.querySelector('[data-a=flip]').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; open().then(() => (timer = setInterval(read, 200)), rej); };
        d.querySelector('[data-a=no]').onclick = d.oncancel = () => rej(new Error('Cancelled'));
      });
    } finally { stop(); }
  }

  async function pairQr() {
    if (!window.qrcode || !window.jsQR) throw new Error('QR tools are not loaded yet. Open the app once with internet first.');
    const host = H().role === 'host';
    pc?.close(); conn = null;
    const p = (pc = new RTCPeerConnection({ iceServers: [] })), d = box();
    let linked = false;
    const hook = (dc) => {
      const c = wrap(dc);
      wire(c);
      dc.addEventListener('open', () => { linked = true; d.done?.(); d.close(); d.remove(); });
    };
    p.onconnectionstatechange = () => { if (p === pc && p.connectionState === 'failed') { conn = null; note('Cannot connect. Are both on the same Wi-Fi?'); p.close(); } };
    try {
      if (host) {
        hook(p.createDataChannel('strip'));
        await p.setLocalDescription(await p.createOffer()); await gathered(p);
        await showQr(d, pack(p.localDescription), '1. Scan this with the CAM, then tap Next.', 'Next');
        if (!linked) await p.setRemoteDescription(await scanQr(d, 'A', '2. Point at the QR on the CAM.'));
        say('Connecting…');
      } else {
        p.ondatachannel = (e) => hook(e.channel);
        await p.setRemoteDescription(await scanQr(d, 'O', '1. Point at the QR on the HOST.'));
        await p.setLocalDescription(await p.createAnswer()); await gathered(p);
        await showQr(d, pack(p.localDescription), '2. Let the HOST scan this. It closes by itself once connected.');
      }
    } catch (e) {
      if (!linked) { p.close(); throw e; }
    } finally {
      if (d.isConnected && (!host || !linked)) { d.close(); d.remove(); }
    }
  }

  function wire(c) {
    c.on('open', () => { conn = c; note(H().role === 'host' ? 'CAM connected ✓' : 'HOST connected ✓'); });
    c.on('data', (m) => {
      if (!m) return;
      if (H().role === 'host' && m.type === 'strip') queue = queue.then(() => receive(c, m));
      if (H().role === 'cam' && (m.type === 'result' || m.type === 'progress')) waiting.get(m.id)?.(m);
    });
    c.on('close', () => { if (conn !== c) return; conn = null; note('Connection lost'); if (H().role === 'cam') retry = setTimeout(start, 2000); });
  }

  /* HOST: save into the app's own gallery database first, then print. */
  function store(id, blob, event) {
    return new Promise((res, rej) => {
      const r = indexedDB.open('pbdata', 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('sessions', { keyPath: 'id' }); d.createObjectStore('blobs', { keyPath: 'id' }).createIndex('sid', 'sid'); d.createObjectStore('kv', { keyPath: 'k' }); };
      r.onerror = () => rej(r.error);
      r.onsuccess = () => {
        const d = r.result, t = d.transaction(['sessions', 'blobs'], 'readwrite'), now = Date.now();
        t.objectStore('sessions').put({ id, event, t: now, layout: 'From CAM', lk: '', tid: '', people: 1, shots: 0, status: 'final' });
        t.objectStore('blobs').put({ id: id + ':final', sid: id, kind: 'final', v: 0, t: now, blob });
        t.oncomplete = () => { d.close(); res(); };
        t.onerror = t.onabort = () => { d.close(); rej(t.error); };
      };
    });
  }

  async function receive(c, m) {
    const reply = (x) => c.send({ type: 'result', id: m.id, ...x });
    try {
      const blob = new Blob([m.buf], { type: 'image/png' });
      await store('cam-' + (m.sid || m.id), blob, (m.event || 'General') + ' - Hosting');
      last = blob;
      if (!printed.has(m.id)) { await print(blob, (p) => c.send({ type: 'progress', id: m.id, p })); printed.add(m.id); }
      reply({ ok: true });
    } catch (e) { say(e.message); reply({ ok: false, error: e.message, uncertain: !!e.uncertain }); }
  }

  async function pickPort() {
    try { await window.pbSpp.connect(true); say('Printer connected'); } catch (e) { say(e.message); }
  }

  let printing = Promise.resolve();
  /* One job at a time. */
  const print = (blob, onProgress) => {
    const job = printing.then(() => printNow(blob, onProgress));
    printing = job.catch(() => {});
    return job;
  };

  async function printNow(blob, onProgress = () => {}) {
    const via = route();
    if (via === 'windows') return printWindows(blob, onProgress);
    const img = await createImageBitmap(blob);
    say('Printing…');
    /* Heartbeat so the CAM does not time out during a long strip. */
    const beat = setInterval(() => onProgress(50), 10000);
    try {
      if (via === 'spp') await window.pbSpp.printImage(img);
      else {
        const driver = window.pbGenericBle?.ready() ? window.pbGenericBle : window.pbBlePrinter;
        await driver.printImage(img, cfg.blePrintQuality || 'graphics', cfg.blePaperType || 'continuous', cfg.blePrintDensity || 'normal');
      }
    } finally { clearInterval(beat); }
    onProgress(100);
    say('Sent to the printer ✓');
  }

  async function printWindows(blob, onProgress) {
    const name = cfg.printerName;
    const st = await window.pbPrint.status(name);
    if (!st.ok) throw new Error('Printer not ready: ' + st.text);
    const img = await createImageBitmap(blob);
    let src = document.createElement('canvas'); src.width = img.width; src.height = img.height;
    src.getContext('2d').drawImage(img, 0, 0);
    const mm = pbThermal();
    let paper = {};
    if (!mm) { const P = pbSheet(src, pbDpi(src.width, src.height)); src = P.cv; paper = { paper: P.key, paperWidthIn: P.pw, paperHeightIn: P.ph }; }
    say('Printing on ' + name + '…');
    const r = await window.pbPrint.print({ printer: name, data: src.toDataURL('image/png'), w: src.width, h: src.height, copies: 1, bleed: true, thermalMm: mm, thermalDarkness: cfg.thermalDensity || 'normal', ...paper });
    if (!r?.ok) throw new Error(r?.error || 'The printer did not accept the job.');
    onProgress(100);
    say('Printing finished ✓');
  }

  /* iPad: send the finished strip and wait for the laptop's answer. */
  async function send(canvas, sid, { job, event, onProgress } = {}) {
    if (!conn || !conn.open) throw new Error('The HOST is not connected.');
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    /* id = one print job; sid = the session, so a reprint does not make a second gallery entry on the HOST. */
    const id = String(job || sid), buf = await blob.arrayBuffer();
    event = (event || cfg.event || '').trim() || 'General';
    const res = await new Promise((resolve, reject) => {
      let timer;
      const arm = () => { clearTimeout(timer); timer = setTimeout(() => { waiting.delete(id); reject(Object.assign(new Error('No reply from the HOST. Check the printer.'), { uncertain: true })); }, 90000); };
      arm();
      waiting.set(id, (m) => {
        if (m.type === 'progress') { arm(); onProgress?.(m.p); const el = document.getElementById('pbProg'); if (el) el.textContent = 'Printing ' + m.p + '%'; return; }
        clearTimeout(timer); waiting.delete(id); resolve(m); });
      conn.send({ type: 'strip', id, sid: String(sid), buf, event });
    });
    if (!res.ok) throw Object.assign(new Error('HOST: ' + res.error), { uncertain: res.uncertain });
  }

  /* iPad Event gallery: on CAM, Print goes to the HOST instead of a printer on the iPad. */
  let openId = null, sending = false;
  async function galleryPrint() {
    if (sending) return toast('Still sending. Please wait.');
    const btn = document.getElementById('gPrint'), label = btn.textContent;
    const copies = parseInt(document.getElementById('gCp').textContent, 10) || 1;
    const id = openId;
    sending = true; btn.disabled = true;
    try {
      const session = (await PB.list()).find((r) => r.id == id);
      const final = (await PB.blobs(id)).filter((b) => b.kind === 'final').sort((a, b) => b.t - a.t)[0];
      if (!final) throw new Error('This session has no final strip.');
      const img = await createImageBitmap(final.blob);
      /* A narrow strip is printed two side by side, same as the normal gallery print. */
      const up = img.width < 700 && img.height > img.width * 2 ? 2 : 1;
      const cv = document.createElement('canvas'); cv.width = img.width * up; cv.height = img.height;
      for (let i = 0; i < up; i++) cv.getContext('2d').drawImage(img, i * img.width, 0);
      for (let n = 1; n <= copies; n++) {
        const head = copies > 1 ? `Copy ${n}/${copies} ` : '';
        btn.textContent = head + 'Sending…';
        await send(cv, id, { job: `${id}-${Date.now()}-${n}`, event: session?.event, onProgress: (p) => (btn.textContent = `${head}${p}%`) });
      }
      toast('Printed on the HOST ✓');
    } catch (e) {
      toast(e.uncertain ? 'Check the printer before trying again. ' + e.message : e.message);
    } finally {
      sending = false; btn.disabled = false; btn.textContent = label;
    }
  }
  const openSession = GAL.open, localPrint = GAL.print;
  GAL.open = function (id) { openId = id; return openSession.apply(this, arguments); };
  GAL.print = function () { return window.pbLink.isCam() ? galleryPrint() : localPrint.apply(this, arguments); };

  window.pbLink = { isCam: () => H().on && H().role === 'cam', send };
  const before = sbody;
  sbody = function () { before(); try { panel(); } catch (e) { console.warn(e); } };
  start();
})();
