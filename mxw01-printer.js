/* MXW01/V5X BLE printer adapter. Protocol source notes are in MXW01-PRINTING.md. */
(() => {
  const WIDTH = 384;
  const ROW_DELAY_MS = 4; // pause between rows (was 12). Lower = data arrives sooner; raise it if rows go missing
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const FLOW_PAUSE = new Set(["AA01", "5178AE0101001070FF", "2221A800010020E0FF", "2221AE0101001070FF", "2221AE0001000000"]);
  const FLOW_RESUME = new Set(["AA00", "5178AE0101000000FF", "2221A80001003090FF", "2221AE0101000000FF", "2221AE0001001000"]);
  let waiters = [];
  let inbox = [];
  let flowWaiters = [];
  let flowPaused = false;
  let activePrintStatus = null;
  let busy = false;
  const status = (message) => {
    if (message.startsWith("Printing ")) activePrintStatus = message;
    else if (!message.startsWith("Printer buffer paused")) activePrintStatus = null;
    const el = document.getElementById("blePrinterStatus"); if (el) el.textContent = message;
  };
  const bytes = (hex) => Uint8Array.from(hex.match(/../g).map((v) => parseInt(v, 16)));
  const opcode = (v) => v && v.length >= 3 && v[0] === 0x22 && v[1] === 0x21 ? v[2] : -1;
  const frameKey = (v) => Array.from(v, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();

  function setFlowPaused(paused) {
    flowPaused = paused;
    if (paused) {
      if (busy) status("Printer buffer paused — waiting for printer…");
      return;
    }
    const pending = flowWaiters.splice(0);
    pending.forEach((w) => w.resolve());
    if (busy && activePrintStatus) status(activePrintStatus);
  }
  function waitForFlowReady(timeout = 60000) {
    if (!flowPaused) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let timer;
      const waiter = {
        resolve: () => { clearTimeout(timer); resolve(); },
        reject: (error) => { clearTimeout(timer); reject(error); }
      };
      timer = setTimeout(() => {
        flowWaiters = flowWaiters.filter((w) => w !== waiter);
        reject(new Error("Timed out waiting for the MXW01 print buffer to resume."));
      }, timeout);
      flowWaiters.push(waiter);
    });
  }

  function waitFor(match, timeout, label) {
    const idx = inbox.findIndex(match);
    if (idx >= 0) return Promise.resolve(inbox.splice(idx, 1)[0]);
    return new Promise((resolve, reject) => {
      const waiter = { match, resolve: (v) => { clearTimeout(timer); resolve(v); } };
      const timer = setTimeout(() => { waiters = waiters.filter((w) => w !== waiter); reject(new Error("Timed out waiting for printer " + label)); }, timeout);
      waiters.push(waiter);
    });
  }
  async function signChallenge(frame) {
    if (frame.length < 16 || !crypto.subtle) return;
    const challenge = frame.slice(6, 16), tail = Date.now() % 10000;
    const t0 = Math.floor(tail / 100), t1 = tail % 100;
    const mask = Uint8Array.from([0xA9,t1,0xD3,0x03,0x78,0xB6,0x15,t0,0xEA,0x82]);
    const msg = Array.from(challenge, (v,i) => (v ^ mask[i]).toString(16).padStart(2,"0")).join("").toUpperCase();
    const keyText = "93" + t0.toString(16).padStart(2,"0") + "e8ae5e93d79683dcaf9e" + t1.toString(16).padStart(2,"0") + "3ede35";
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(keyText), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
    const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg)));
    const answer = new Uint8Array(42);
    answer.set(bytes("2221b3002200"));
    answer[6]=digest[0]; answer[7]=t1; answer.set(digest.slice(1,29),8); answer[36]=t0; answer.set(digest.slice(29),37); answer[40]=0; answer[41]=0xff;
    await writeControl(answer);
  }
  function onNotification(event) {
    const v = event.target.value;
    const frame = new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
    const key = frameKey(frame);
    if (FLOW_PAUSE.has(key)) { setFlowPaused(true); return; }
    if (FLOW_RESUME.has(key)) { setFlowPaused(false); return; }
    const op = opcode(frame);
    if (op === 0xB3) signChallenge(frame).catch((e) => console.warn("MXW01 challenge response", e));
    const done = [];
    waiters = waiters.filter((w) => { if (w.match(frame)) { done.push(w); return false; } return true; });
    done.forEach((w) => w.resolve(frame));
    if (!done.length) { inbox.push(frame); if (inbox.length > 32) inbox.shift(); }
  }
  async function writeControl(data) {
    const c = window.pbBlePrinterConnection;
    if (!c || !c.server.connected) throw new Error("MXW01 disconnected. Reconnect it in Settings.");
    if (c.control.properties.write && c.control.writeValueWithResponse) return c.control.writeValueWithResponse(data);
    if (c.control.properties.writeWithoutResponse && c.control.writeValueWithoutResponse) return c.control.writeValueWithoutResponse(data);
    throw new Error("MXW01 control characteristic does not support BLE writes.");
  }
  function crc8(data) {
    let crc=0;
    for (const b of data) { crc ^= b; for(let i=0;i<8;i++) crc=crc&128?((crc<<1)^7)&255:(crc<<1)&255; }
    return crc;
  }
  function packet(cmd,payload) {
    const out=new Uint8Array(8+payload.length);
    out.set([0x22,0x21,cmd,0,payload.length&255,payload.length>>8]); out.set(payload,6);
    out[out.length-2]=crc8(payload); out[out.length-1]=255; return out;
  }
  function prepare(image, quality, darkness) {
    const hd=quality==="hd";
    const densityIndex=darkness==="light"?0:darkness==="dark"?2:1;
    const density=hd?[0x4B,0x55,0x62][densityIndex]:[0x5A,0x5D,0x62][densityIndex];
    const height=Math.max(90,Math.ceil(WIDTH*image.height/image.width));
    const canvas=document.createElement("canvas"); canvas.width=WIDTH; canvas.height=height;
    const ctx=canvas.getContext("2d",{willReadFrequently:true}); ctx.fillStyle="#fff";ctx.fillRect(0,0,WIDTH,height);
    ctx.drawImage(image,0,0,WIDTH,Math.ceil(WIDTH*image.height/image.width));
    const imageData=ctx.getImageData(0,0,WIDTH,height), gray=new Float32Array(WIDTH*height);
    for(let p=0;p<gray.length;p++){const i=p*4;gray[p]=imageData.data[i]*.299+imageData.data[i+1]*.587+imageData.data[i+2]*.114;}
    const bytesPerRow=hd?WIDTH:WIDTH/8, raster=new Uint8Array(height*bytesPerRow);
    if(hd){
      for(let p=0;p<gray.length;p++)raster[p]=Math.max(0,Math.min(255,Math.round(gray[p])));
      return {height,raster,bytesPerRow,density};
    }
    for(let y=0;y<height;y++)for(let x=0;x<WIDTH;x++){
      const p=y*WIDTH+x, old=gray[p], ink=old<128; if(ink)raster[y*48+(x>>3)]|=1<<(x&7);
      const e=old-(ink?0:255); if(x+1<WIDTH)gray[p+1]+=e*7/16;
      if(y+1<height){if(x)gray[p+WIDTH-1]+=e*3/16;gray[p+WIDTH]+=e*5/16;if(x+1<WIDTH)gray[p+WIDTH+1]+=e/16;}
    }
    return {height,raster,bytesPerRow,density};
  }
  async function printImage(image, quality, paperType, darkness) {
    if(busy)throw new Error("A portable print is already running.");
    const c=window.pbBlePrinterConnection;
    if(!c||!c.server.connected)throw new Error("MXW01 is not connected. Connect it in Settings first.");
    busy=true; let accepted=false;
    try{
      status("Preparing MXW01 print…");
      const hd=quality==="hd";
      const labelPaper=paperType==="label";
      const {height,raster,bytesPerRow,density}=prepare(image,hd?"hd":"graphics",darkness); if(height>65535)throw new Error("Photo is too long for the MXW01.");
      // Fun Print's V5X command prioritizes label mode for MXW01; its
      // combined gray-label mode is restricted to specific other models.
      const mode=labelPaper?0x01:(hd?0x02:0x00);
      if(!c.data.properties.writeWithoutResponse||!c.data.writeValueWithoutResponse)throw new Error("MXW01 raster BLE write mode is unavailable.");
      status("Connecting to MXW01…"); await writeControl(bytes("2221b10001000000ff")); await sleep(250);
      await writeControl(packet(0xA2,Uint8Array.of(density))); await sleep(100);
      const start=new Uint8Array(12); start.set(bytes("2221a9000400"));
      start.set([height&255,(height>>8)&255,0x30,mode],6);
      status("Waiting for MXW01…");
      let ack;
      try{await writeControl(start);ack=await waitFor((f)=>opcode(f)===0xA9,20000,"page acceptance");}
      catch(e){e.uncertain=true;throw e;}
      const state=ack[6]; if(state===1)throw new Error("MXW01 is busy with the previous print. Wait and retry.");
      if(state!==0)throw new Error("MXW01 rejected the job (status "+state+"). Check paper, cover, and battery.");
      accepted=true;
      status(hd?"Printing HD grayscale on "+(labelPaper?"label paper":"continuous paper")+"…":"Printing graphics on "+(labelPaper?"label paper":"continuous paper")+"…");
      for(let y=0;y<height;y++){
        const row=y*bytesPerRow;
        for(let offset=0;offset<bytesPerRow;offset+=48){
          await waitForFlowReady();
          await c.data.writeValueWithoutResponse(raster.slice(row+offset,row+Math.min(offset+48,bytesPerRow)));
          // Gray8 has eight 48-byte writes per row. V5X printers can signal
          // buffer pause/resume asynchronously; honor those before sending more.
          if(hd&&offset+48<bytesPerRow)await sleep(4);
        }
        await sleep(ROW_DELAY_MS);
      }
      await waitForFlowReady();
      // Ignore earlier idle/ready notifications; completion must follow this job's flush.
      inbox = [];
      await writeControl(bytes("2221ad000100000000"));
      try{await waitFor((f)=>opcode(f)===0xAA||(opcode(f)===0xA1&&f.length>6&&f[6]===0),60000,"print completion");}
      catch(e){e.uncertain=true;throw e;}
      status("Printed: "+(cfg.blePrinterName||"MXW01"));
    }catch(e){if(accepted)e.uncertain=true;status(e.uncertain?"Print result uncertain — check printer before retry":"Print failed: "+(e.message||e));throw e;}
    finally{busy=false;activePrintStatus=null;}
  }
  function resetNotifications() {
    inbox = [];
    flowPaused = false;
    const pending = flowWaiters.splice(0);
    pending.forEach((w) => w.reject(new Error("BLE connection closed while waiting for the printer buffer.")));
  }
  window.pbBlePrinter={printImage,width:WIDTH,onNotification,resetNotifications};
})();
