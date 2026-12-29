/* Laptop (host + printer) <-> iPad (screen + camera). WebRTC via PeerJS; printing via Web Serial (SPP). */
(() => {
  const KEY = 'pbLink', PRE = 'recibooth-';
  let cfgL = {}; try { cfgL = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const q = new URLSearchParams(location.search).get('join');
  if (q) cfgL = { ...cfgL, role: 'cam', code: q.toUpperCase() };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfgL)); } catch (e) {} };
  save();

  let peer, conn, port, last, queue = Promise.resolve();
  const waiting = new Map(), printed = new Set();

  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483000;font:14px system-ui,sans-serif;color:#111';
  box.innerHTML = '<div id="lkP" hidden style="background:#fff;border:2px solid #111;border-radius:10px;padding:12px;margin-bottom:6px;width:270px;display:grid;gap:8px"></div><button id="lkB" style="background:#fff;border:2px solid #111;border-radius:20px;padding:6px 12px">Laptop ↔ iPad</button>';
  document.body.appendChild(box);
  const P = box.querySelector('#lkP'), B = box.querySelector('#lkB');
  B.onclick = () => { P.hidden = !P.hidden; };
  const say = (t) => { B.textContent = t; const s = P.querySelector('#lkS'); if (s) s.textContent = t; };
  const btn = (text, fn) => { const b = document.createElement('button'); b.textContent = text; b.style.cssText = 'padding:8px;border:1px solid #111;border-radius:6px;background:#f2f2f2;color:#111'; b.onclick = fn; P.appendChild(b); return b; };
  const line = (text, id) => { const d = document.createElement('div'); d.textContent = text; if (id) d.id = id; d.style.wordBreak = 'break-all'; P.appendChild(d); return d; };

  function render() {
    P.innerHTML = '';
    if (!cfgL.role) {
      btn('Ito ang LAPTOP (Host)', () => { cfgL.role = 'host'; cfgL.code = newCode(); save(); render(); start(); });
      btn('Ito ang iPad (Camera)', () => {
        const c = (prompt('Code na nakikita sa laptop:') || '').trim().toUpperCase();
        if (c) { cfgL = { role: 'cam', code: c }; save(); render(); start(); }
      });
      return;
    }
    line('', 'lkS');
    if (cfgL.role === 'host') {
      line('Code: ' + cfgL.code);
      line('Buksan sa iPad: ' + location.origin + location.pathname + '?join=' + cfgL.code);
      btn('Piliin ang printer (SPP / COM port)', pickPort);
      const s = document.createElement('select');
      s.innerHTML = '<option value="384">58 mm printer</option><option value="576">80 mm printer</option>';
      s.value = cfgL.dots || 384; s.onchange = () => { cfgL.dots = +s.value; save(); };
      P.appendChild(s);
      btn('I-print ulit ang huling photo', () => last && print(last).catch((e) => say(e.message)));
    }
    btn('Palitan ang role', () => { cfgL = {}; save(); location.href = location.pathname; });
  }

  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');

  function start() {
    if (!window.Peer) return say('Walang internet: hindi na-load ang PeerJS');
    if (peer) peer.destroy();
    const host = cfgL.role === 'host';
    peer = host ? new Peer(PRE + cfgL.code) : new Peer();
    say(host ? 'Naghihintay sa iPad…' : 'Kumokonekta sa laptop…');
    peer.on('open', () => { if (!host) wire(peer.connect(PRE + cfgL.code, { reliable: true })); });
    peer.on('connection', wire);
    peer.on('disconnected', () => setTimeout(() => !peer.destroyed && peer.reconnect(), 2000));
    peer.on('error', (e) => { say('Connection: ' + e.type); if (e.type !== 'peer-unavailable' && e.type !== 'unavailable-id' && e.type !== 'network') return; setTimeout(start, 4000); });
  }

  function wire(c) {
    c.on('open', () => { conn = c; say(cfgL.role === 'host' ? 'iPad connected ✓' : 'Laptop connected ✓'); });
    c.on('data', (m) => {
      if (!m) return;
      if (cfgL.role === 'host' && m.type === 'strip') queue = queue.then(() => receive(c, m));
      if (cfgL.role === 'cam' && m.type === 'result') waiting.get(m.id)?.(m);
    });
    c.on('close', () => { if (conn !== c) return; conn = null; say('Naputol ang connection'); if (cfgL.role === 'cam') setTimeout(start, 2000); });
  }

  /* Laptop: save into the app's own gallery database first, then print. */
  function store(id, blob, event) {
    return new Promise((res, rej) => {
      const r = indexedDB.open('pbdata', 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('sessions', { keyPath: 'id' }); d.createObjectStore('blobs', { keyPath: 'id' }).createIndex('sid', 'sid'); d.createObjectStore('kv', { keyPath: 'k' }); };
      r.onerror = () => rej(r.error);
      r.onsuccess = () => {
        const d = r.result, t = d.transaction(['sessions', 'blobs'], 'readwrite'), now = Date.now();
        t.objectStore('sessions').put({ id, event, t: now, layout: 'From iPad', lk: '', tid: '', people: 1, shots: 0, status: 'final' });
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
      await store('ipad-' + m.id, blob, m.event || 'General');
      last = blob;
      if (!printed.has(m.id)) { await print(blob); printed.add(m.id); }
      reply({ ok: true });
    } catch (e) { say(e.message); reply({ ok: false, error: e.message, uncertain: !!e.uncertain }); }
  }

  async function pickPort() {
    if (!navigator.serial) return say('Gamitin ang Chrome o Edge sa laptop');
    try { port = await navigator.serial.requestPort(); say('Napili na ang printer'); } catch (e) { say('Walang napiling port'); }
  }

  async function escpos(blob) {
    const img = await createImageBitmap(blob), dots = cfgL.dots || 384;
    const w = dots - 16, h = Math.round(w * img.height / img.width);
    const cv = document.createElement('canvas'); cv.width = dots; cv.height = h;
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, dots, h); x.drawImage(img, 8, 0, w, h);
    const d = x.getImageData(0, 0, dots, h).data, g = new Float32Array(dots * h);
    for (let p = 0; p < g.length; p++) g[p] = 255 * Math.pow((d[p * 4] * .299 + d[p * 4 + 1] * .587 + d[p * 4 + 2] * .114) / 255, .45);
    const rb = dots / 8, bits = new Uint8Array(rb * h);
    for (let y = 0; y < h; y++) for (let i = 0; i < dots; i++) {
      const p = y * dots + i, ink = g[p] < 128, e = g[p] - (ink ? 0 : 255);
      if (ink) bits[y * rb + (i >> 3)] |= 128 >> (i & 7);
      if (i + 1 < dots) g[p + 1] += e * 7 / 16;
      if (y + 1 < h) { if (i) g[p + dots - 1] += e * 3 / 16; g[p + dots] += e * 5 / 16; if (i + 1 < dots) g[p + dots + 1] += e / 16; }
    }
    const parts = [new Uint8Array([27, 64])];
    for (let y = 0; y < h; y += 2303) {
      const n = Math.min(2303, h - y);
      parts.push(new Uint8Array([29, 118, 48, 0, rb, 0, n & 255, n >> 8]), bits.subarray(y * rb, (y + n) * rb));
    }
    parts.push(new Uint8Array([29, 86, 66, 0]));
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  }

  async function print(blob) {
    if (!navigator.serial) throw new Error('Gamitin ang Chrome o Edge sa laptop.');
    port = port || (await navigator.serial.getPorts())[0];
    if (!port) throw new Error('Walang printer. Piliin muna ang SPP port sa laptop.');
    const data = await escpos(blob);
    say('Nagpi-print…');
    await port.open({ baudRate: 115200 });
    let writer, started = false;
    try {
      writer = port.writable.getWriter();
      for (let i = 0; i < data.length; i += 4096) { started = true; await writer.write(data.subarray(i, i + 4096)); }
      await writer.close();
      say('Naipadala sa printer ✓');
    } catch (e) { e.uncertain = started; throw e; }
    finally { writer?.releaseLock(); await port.close().catch(() => {}); }
  }

  /* iPad: send the finished strip and wait for the laptop's answer. */
  async function send(canvas, sid) {
    if (!conn || !conn.open) throw new Error('Hindi connected ang laptop.');
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const id = String(sid), buf = await blob.arrayBuffer();
    let event = 'General'; try { event = JSON.parse(localStorage.getItem('pb')).event || event; } catch (e) {}
    const res = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { waiting.delete(id); reject(Object.assign(new Error('Walang sagot ang laptop. Tingnan ang printer.'), { uncertain: true })); }, 90000);
      waiting.set(id, (m) => { clearTimeout(timer); waiting.delete(id); resolve(m); });
      conn.send({ type: 'strip', id, buf, event });
    });
    if (!res.ok) throw Object.assign(new Error('Laptop: ' + res.error), { uncertain: res.uncertain });
  }

  window.pbLink = { isCam: () => cfgL.role === 'cam', send };
  render();
  if (cfgL.role) start();
})();
