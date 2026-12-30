/* HOST (any device + printer) <-> CAM (screen + camera). WebRTC via PeerJS; printing via Web Serial (SPP). */
(() => {
  const PRE = 'recibooth-';
  /* Saved with the app's other settings. */
  const H = () => cfg.hosting || (cfg.hosting = { on: false, role: 'host', code: '' });

  let peer, conn, last, retry, queue = Promise.resolve(), status = 'Naka-off', draft = '';
  const waiting = new Map(), printed = new Set();

  const say = (t) => { status = t; const s = document.getElementById('lkS'); if (s) s.textContent = t; };
  const note = (t) => { say(t); toast(t); };

  /* The HOST prints with whatever is chosen in Settings > Print, on any device. */
  const route = () => {
    if (cfg.printerMode === 'portable') return cfg.portableLink === 'spp' ? 'spp' : 'ble';
    return window.pbPrint?.print && cfg.printerName ? 'windows' : 'spp';
  };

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
      row('Enable hosting', `<input type="checkbox" id="lkOn"${h.on ? ' checked' : ''}>`) +
      row('Device na ito', sel('lkRole', [['host', 'HOST'], ['cam', 'CAM']], h.role)) +
      row('Offline mode', `<input type="checkbox" id="lkNet"${h.offline ? ' checked' : ''}>`) +
      row('Status', '<b id="lkS"></b>') +
      `<div class="rw"${h.offline ? '' : ' style="opacity:.4"'}><span>Parehong Wi-Fi o hotspot</span><button class="btn sm pri" id="lkQr"${h.offline ? '' : ' disabled'}>Ikonekta via QR</button></div>` +
      (host
        ? (h.offline ? '' : row('Code', `<b>${h.code || '-'}</b>`)) +
          (route() === 'spp' ? row('Printer (SPP)', '<button class="btn sm" id="lkPort">Piliin ang printer</button>') : '') +
          row('Huling natanggap', '<button class="btn sm" id="lkAgain">I-print ulit</button>') +
          '<p class="hint">Ang gagamiting printer at ang settings nito ay nasa Settings > Print.</p>' +
          '<p class="hint">Ang galing sa CAM ay nasa Event gallery, sa event na may dulong " - Hosting".</p>'
        : h.offline ? '' : row('Type code', `<input id="lkCode" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="TYPE CODE"><button class="btn sm pri" id="lkJoin">Join</button>`));
    /* Hosting off: everything under "Enable hosting" is grayed out and cannot be clicked. */
    if (!h.on) el.querySelectorAll('.rw, .hint').forEach((r, i) => {
      if (!i) return;
      r.style.opacity = '.4';
      r.querySelectorAll('select, input, button').forEach((x) => (x.disabled = true));
    });
    say(status);
    const on = (id, ev, fn) => { const x = el.querySelector('#' + id); if (x) x[ev] = fn; };
    on('lkOn', 'onchange', (e) => apply({ on: e.target.checked }));
    on('lkRole', 'onchange', (e) => apply({ role: e.target.value, code: '' }));
    on('lkNet', 'onchange', (e) => apply({ offline: e.target.checked }));
    on('lkQr', 'onclick', () => pairQr().catch((e) => note(e.message)));
    on('lkPort', 'onclick', pickPort);
    on('lkAgain', 'onclick', () => (last ? print(last).catch((e) => note(e.message)) : note('Wala pang natanggap')));
    const box = el.querySelector('#lkCode');
    if (box) { box.value = draft || h.code; box.oninput = () => { draft = box.value.toUpperCase().trim(); box.value = draft; }; }
    on('lkJoin', 'onclick', () => { const c = box.value.trim(); if (c.length !== 8) return note('8 characters ang code'); apply({ code: c }); });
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
    if (!h.on) return say('Naka-off');
    if (h.offline) return say('Offline: i-tap ang "Ikonekta via QR"');
    if (!host && !h.code) return say('I-type ang code ng HOST');
    if (!window.Peer) return say('Walang internet: hindi na-load ang PeerJS');
    peer = host ? new Peer(PRE + h.code) : new Peer();
    say(host ? 'Naghihintay sa iPad…' : 'Kumokonekta sa HOST…');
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
      }).catch((e) => note('Hindi naipadala: ' + e.message));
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
    d.innerHTML = '<p></p><div></div><button class="btn sm pri" data-a="next"></button> <button class="btn sm" data-a="flip">Lipat camera</button> <button class="btn sm" data-a="no">Cancel</button>';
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
      d.querySelector('[data-a=no]').onclick = d.oncancel = () => rej(new Error('Kinansela'));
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
        d.querySelector('[data-a=no]').onclick = d.oncancel = () => rej(new Error('Kinansela'));
      });
    } finally { stop(); }
  }

  async function pairQr() {
    if (!window.qrcode || !window.jsQR) throw new Error('Hindi pa na-load ang QR tools. Buksan muna ang app habang may internet.');
    const host = H().role === 'host';
    pc?.close(); conn = null;
    const p = (pc = new RTCPeerConnection({ iceServers: [] })), d = box();
    let linked = false;
    const hook = (dc) => {
      const c = wrap(dc);
      wire(c);
      dc.addEventListener('open', () => { linked = true; d.done?.(); d.close(); d.remove(); });
    };
    p.onconnectionstatechange = () => { if (p === pc && p.connectionState === 'failed') { conn = null; note('Hindi makakonekta. Parehong Wi-Fi ba?'); p.close(); } };
    try {
      if (host) {
        hook(p.createDataChannel('strip'));
        await p.setLocalDescription(await p.createOffer()); await gathered(p);
        await showQr(d, pack(p.localDescription), '1. I-scan ito sa CAM, tapos i-tap ang Next.', 'Next');
        if (!linked) await p.setRemoteDescription(await scanQr(d, 'A', '2. Itapat sa QR na nasa CAM.'));
        say('Kumokonekta…');
      } else {
        p.ondatachannel = (e) => hook(e.channel);
        await p.setRemoteDescription(await scanQr(d, 'O', '1. Itapat sa QR na nasa HOST.'));
        await p.setLocalDescription(await p.createAnswer()); await gathered(p);
        await showQr(d, pack(p.localDescription), '2. Ipa-scan ito sa HOST. Kusa itong magsasara kapag connected.');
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
    c.on('close', () => { if (conn !== c) return; conn = null; note('Naputol ang connection'); if (H().role === 'cam') retry = setTimeout(start, 2000); });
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
    try { await window.pbSpp.connect(true); say('Konektado ang printer'); } catch (e) { say(e.message); }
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
    say('Nagpi-print…');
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
    say('Naipadala na sa printer ✓');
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
    say('Nagpi-print sa ' + name + '…');
    const r = await window.pbPrint.print({ printer: name, data: src.toDataURL('image/png'), w: src.width, h: src.height, copies: 1, bleed: true, thermalMm: mm, thermalDarkness: cfg.thermalDensity || 'normal', ...paper });
    if (!r?.ok) throw new Error(r?.error || 'Hindi tinanggap ng printer.');
    onProgress(100);
    say('Tapos na ang pag-print ✓');
  }

  /* iPad: send the finished strip and wait for the laptop's answer. */
  async function send(canvas, sid, { job, event, onProgress } = {}) {
    if (!conn || !conn.open) throw new Error('Hindi connected ang HOST.');
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    /* id = one print job; sid = the session, so a reprint does not make a second gallery entry on the HOST. */
    const id = String(job || sid), buf = await blob.arrayBuffer();
    event = (event || cfg.event || '').trim() || 'General';
    const res = await new Promise((resolve, reject) => {
      let timer;
      const arm = () => { clearTimeout(timer); timer = setTimeout(() => { waiting.delete(id); reject(Object.assign(new Error('Walang sagot ang HOST. Tingnan ang printer.'), { uncertain: true })); }, 90000); };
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
    if (sending) return toast('Nagpapadala pa. Sandali lang.');
    const btn = document.getElementById('gPrint'), label = btn.textContent;
    const copies = parseInt(document.getElementById('gCp').textContent, 10) || 1;
    const id = openId;
    sending = true; btn.disabled = true;
    try {
      const session = (await PB.list()).find((r) => r.id == id);
      const final = (await PB.blobs(id)).filter((b) => b.kind === 'final').sort((a, b) => b.t - a.t)[0];
      if (!final) throw new Error('Walang final strip ang session na ito.');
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
      toast('Na-print na sa HOST ✓');
    } catch (e) {
      toast(e.uncertain ? 'Tingnan muna ang printer bago ulitin. ' + e.message : e.message);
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
