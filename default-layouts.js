/* Built-in default layouts. index.html passes in its layer helper (L) and fixText. */
window.pbDefaultLayouts = function (L, fixText) {
function ticketTpl(){let n=0;const NV='#1b2d52',CR='#fbf1ea',ls=[],mk=l=>{l.id='tk'+(n++);ls.push(l);return l},
 R=(nm,x,y,w,h,col)=>mk(L('shape',{name:nm,kind:'rect',col,x,y,w,h,lk:false,ar:w/h})),
 E=(nm,cx,cy,r,col)=>mk(L('shape',{name:nm,kind:'ellipse',col,x:cx-r,y:cy-r,w:2*r,h:2*r,lk:true,ar:1})),
 TX=(nm,t,x,y,fs,o)=>{const l=mk(L('text',Object.assign({name:nm,t,fs,col:NV,wt:600,lk:true,x,y,w:0,h:0},o)));fixText(l);return l};
 const SER="'Playfair Display','Times New Roman',Georgia,serif",SAN="'Helvetica Neue',Arial,sans-serif";
 mk(L('bg',{name:'Background',color:'#0b1c3a',grad:['#0b1c3a','#27477c','#0b1c3a'],w:1200,h:1800}));
 const tw=528,th=1680,ty=60,b=30,ln=2.5,sl=[];
 [40,632].forEach((x0,ti)=>{
  mk(L('shape',{name:'Ticket '+(ti+1),kind:'ticket',col:CR,bc:NV,bs:2.5,nr:26,bi:b,x:x0,y:ty,w:tw,h:th,lk:false,ar:tw/th}));
  [125,161,197].forEach(v=>R('Table line',x0+b,ty+v-ln/2,tw-2*b,ln,NV));[249,355].forEach(u=>R('Table line',x0+u-ln/2,ty+125,ln,72,NV));
  const cy=ty+77;
  TX('Title','Photobooth',x0+264,cy,48,{wt:800,st:'extra-expanded'}).mw=430;
  const dt=TX('Date',new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}),x0+141,ty+143,21,{ff:SER,wt:600,dyn:'dateLong'});dt.mw=206;
  TX('Time',String(new Date().getHours()).padStart(2,'0')+'.'+String(new Date().getMinutes()).padStart(2,'0'),x0+141,ty+179,23,{ff:SER,wt:700,dyn:'time'});
  TX('Row label','Row',x0+302,ty+143,22,{ff:SER});TX('Row value','A',x0+302,ty+179,24,{ff:SER,wt:700});
  TX('Seat label','Seat',x0+425,ty+143,22,{ff:SER});TX('Seat value','07',x0+425,ty+179,24,{ff:SER,wt:700});
  TX('Star left','★',x0+70,ty+1584,30,{ff:SAN,wt:400});TX('Star right','★',x0+458,ty+1584,30,{ff:SAN,wt:400});
  TX('Footer','Raw Memories',x0+264,ty+1584,54,{ff:SER,wt:400,st:'semi-condensed'});
  for(let i=0;i<4;i++){const l=L('slot',{name:'Photo Slot '+(i+1)+(ti?' (repeat)':''),x:x0+60,y:ty+238+i*327,w:408,h:295,ar:408/295,lk:true,mask:'rect',rad:.15,sides:5,fit:'cover',bw:3,bc:NV,sh:0,photo:null,zoom:1,ox:0,oy:0,preset:'Custom'});if(ti)l.rep=i+1;else l.ord=i+1;sl.push(mk(l))}});
 return{id:'builtin-ticket',name:'Ticket strip',W:1200,H:1800,dpi:300,layers:ls,assets:{},t:Date.now(),kind:'layout',base:'strip4'}}
/* Christmas ticket: built-in twin strip (2 strips per 4x6 sheet, same slot/repeat model as the Ticket strip). Decorations are drawn as SVG and rasterised to PNG once at seed time. */
const svg2blob=(svg,w,h)=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);c.toBlob(b=>b?ok(b):no(new Error('png')),'image/png')};im.onerror=()=>no(new Error('svg'));im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)});
async function xmasTpl(){let n=0;const RD='#a6171f',CR='#fbf3e6',GD='#d4a24a',GR='#25703c',ls=[],mk=l=>{l.id='xm'+(n++);ls.push(l);return l},
 R=(nm,x,y,w,h,col)=>mk(L('shape',{name:nm,kind:'rect',col,x,y,w,h,lk:false,ar:w/h})),
 TX=(nm,t,cx,cy,fs,o)=>{const l=mk(L('text',Object.assign({name:nm,t,fs,col:RD,wt:700,ff:SER,lk:true,x:cx,y:cy,w:0,h:0},o)));fixText(l);return l},
 SER="'Playfair Display','Times New Roman',Georgia,serif";
 try{await document.fonts.load("700 40px 'Playfair Display'")}catch(e){}
 /* --- artwork (SVG -> PNG blobs) --- */
 const leaf=a=>{const m=8,P=[];for(let i=1;i<m;i++)P.push([Math.sin(Math.PI*i/m)*15*(i%2?1.3:.75),-60*i/m]);
  return`<g transform="rotate(${a})"><path d="M0,0 ${P.map(p=>'L'+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')} L0,-60 ${P.slice().reverse().map(p=>'L'+(-p[0]).toFixed(1)+','+p[1].toFixed(1)).join(' ')}Z" fill="${GR}" stroke="${GR}" stroke-width="2" stroke-linejoin="round"/><path d="M0,-4V-54" stroke="#4e9b62" stroke-width="2" stroke-linecap="round"/></g>`};
 const berry=(x,y)=>`<circle cx="${x}" cy="${y}" r="8.5" fill="#c1272d"/><circle cx="${x-2.5}" cy="${y-3}" r="2.2" fill="#fff" opacity=".55"/>`;
 const holly=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-70 -70 140 140">${leaf(-62)}${leaf(18)}${leaf(98)}${berry(-5,2)}${berry(8,-3)}${berry(2,10)}</svg>`;
 const sflake=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100"><g stroke="${RD}" stroke-width="4.5" stroke-linecap="round" fill="none">${[0,60,120,180,240,300].map(a=>`<g transform="rotate(${a})"><path d="M0,0V-42M0,-22L-10,-33M0,-22L10,-33"/></g>`).join('')}</g></svg>`;
 const spark=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100"><path d="M0,-48Q5,-5 48,0Q5,5 0,48Q-5,5 -48,0Q-5,-5 0,-48Z" fill="${GD}"/></svg>`;
 const star=Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=i%2?5:12;return(50+Math.cos(a)*r).toFixed(1)+','+(12+Math.sin(a)*r).toFixed(1)}).join(' ');
 const tree=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><rect x="43" y="122" width="14" height="16" rx="2" fill="#7a4a21"/><polygon points="50,20 78,62 22,62" fill="${GR}"/><polygon points="50,42 88,98 12,98" fill="#2c7f45"/><polygon points="50,68 98,126 2,126" fill="${GR}"/><polygon points="${star}" fill="${GD}"/><g fill="${GD}"><circle cx="46" cy="52" r="3"/><circle cx="60" cy="84" r="3.4"/><circle cx="36" cy="92" r="3"/><circle cx="68" cy="110" r="3.4"/><circle cx="28" cy="116" r="3"/><circle cx="52" cy="104" r="3"/></g></svg>`;
 const bow=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="-9" cy="-4" rx="10" ry="7" transform="rotate(-25 -9 -4)" fill="${GD}"/><ellipse cx="9" cy="-4" rx="10" ry="7" transform="rotate(25 9 -4)" fill="${GD}"/><circle cx="0" cy="0" r="4.5" fill="#b9852c"/></g>`;
 const gift=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 105"><rect x="62" y="32" width="62" height="70" fill="#b3202a"/><rect x="57" y="22" width="72" height="16" rx="2" fill="#c9333b"/><rect x="88" y="22" width="12" height="80" fill="${GD}"/>${bow(94,18,1.1)}<rect x="6" y="60" width="50" height="42" fill="#b3202a"/><rect x="2" y="51" width="58" height="12" rx="2" fill="#c9333b"/><rect x="26" y="51" width="9" height="51" fill="${GD}"/>${bow(30.5,48,.8)}</svg>`;
 const A={holly:await svg2blob(holly,240,240),sflake:await svg2blob(sflake,160,160),spark:await svg2blob(spark,80,80),tree:await svg2blob(tree,300,420),gift:await svg2blob(gift,390,315)};
 const AS={holly:'xm-holly',sflake:'xm-snowflake',spark:'xm-sparkle',tree:'xm-tree',gift:'xm-gift'},assets={};for(const k in A)assets[AS[k]]=A[k];
 /* --- sheet: 1200x1800, two 560x1680 strips --- */
 mk(L('bg',{name:'Background',color:'#ffffff',w:1200,h:1800}));
 const tw=560,th=1680,ty=60,sl=[];
 [30,610].forEach((x0,ti)=>{
  const X=v=>x0+v,Y=v=>ty+v,t=ti+1,
   IMG=(nm,k,cx,cy,w,h)=>mk(L('image',{name:nm,a:AS[k],x:X(cx)-w/2,y:Y(cy)-h/2,w,h,lk:true,ar:w/h}));
  mk(L('shape',{name:'Ticket border '+t,kind:'ticket',col:RD,x:x0,y:ty,w:tw,h:th,nr:26,bi:0,lk:false,ar:tw/th}));
  mk(L('shape',{name:'Ticket paper '+t,kind:'ticket',col:CR,bc:RD,bs:2,nr:14,bi:9,x:X(14),y:Y(14),w:tw-28,h:th-28,lk:false,ar:(tw-28)/(th-28)}));
  /* header */
  IMG('Holly top','holly',64,66,84,84);IMG('Snowflake top','sflake',494,70,56,56);
  [[140,38,22],[418,34,18],[36,142,18],[512,134,16]].forEach(([cx,cy,s])=>IMG('Sparkle','spark',cx,cy,s,s));
  TX('Title line 1','MERRY',X(280),Y(72),60,{mw:330});TX('Title line 2','CHRISTMAS',X(280),Y(132),60,{mw:350});
  /* info table */
  R('Table border',X(38),Y(176),485,86,RD);R('Table fill',X(40.5),Y(178.5),480,81,CR);
  R('Table line',X(253)-1.25,Y(176),2.5,86,RD);R('Table line',X(387)-1.25,Y(176),2.5,86,RD);
  TX('Date','DEC. 25',X(145),Y(219),32,{});
  TX('Row label','ROW',X(320),Y(199),23,{wt:600});TX('Row value','01',X(320),Y(238),36,{});
  TX('Seat label','SEAT',X(455),Y(199),23,{wt:600});TX('Seat value','26',X(455),Y(238),36,{});
  /* side decorations */
  [['spark',468,16],['holly',640,40],['spark',790,16],['sflake',880,34],['spark',1010,14],['sflake',1190,34],['holly',1330,40],['spark',1440,16]].forEach(([k,cy,s])=>IMG(k=='spark'?'Sparkle':k=='holly'?'Holly':'Snowflake',k,38,cy,s,s));
  [['holly',470,40],['sflake',690,34],['spark',780,14],['spark',860,16],['holly',960,40],['sflake',1120,34],['spark',1250,14],['sflake',1380,34],['spark',1460,16]].forEach(([k,cy,s])=>IMG(k=='spark'?'Sparkle':k=='holly'?'Holly':'Snowflake',k,522,cy,s,s));
  /* footer */
  IMG('Tree','tree',78,1596,88,122);IMG('Gifts','gift',492,1620,96,78);
  TX('Footer','Season’s Greetings!',X(285),Y(1556),34,{mw:300});
  [[0,282],[1,588],[2,894],[3,1200]].forEach(([i,y])=>{const l=L('slot',{name:'Photo Slot '+(i+1)+(ti?' (repeat)':''),x:X(62),y:Y(y),w:436,h:290,ar:436/290,lk:true,mask:'rect',rad:.15,sides:5,fit:'cover',bw:4,bc:RD,sh:0,photo:null,zoom:1,ox:0,oy:0,preset:'Custom'});if(ti)l.rep=i+1;else l.ord=i+1;sl.push(mk(l))})});
 return{id:'builtin-xmas',name:'Christmas ticket',W:1200,H:1800,dpi:300,layers:ls,assets,t:Date.now(),kind:'layout',base:'strip4'}}
/* ===== New built-in layouts (receipt, film strip, postcard, wedding card, track receipt, tracklist card). 80 mm wide (945 px @ 300 dpi), same slot/layer model as the other built-ins. Decorations are drawn as SVG and rasterised to PNG once at seed time. ===== */
async function layoutsV2(){
 const W=945,u=W/100,INK='#000000',
  ARB="'Arial Black','Arial Bold',Impact,sans-serif",CUR="'Courier New',Courier,monospace",SAN="'Helvetica Neue',Arial,sans-serif",
  SCR="'Segoe Script','Snell Roundhand','Brush Script MT',cursive",GEO="Georgia,'Times New Roman',serif",IMP="Impact,'Arial Black',sans-serif",
  GOT="'Century Gothic','Avenir Next','Josefin Sans',Arial,sans-serif";
 const mc=document.createElement('canvas').getContext('2d'),mw=(t,fs,wt,ff)=>{mc.font=wt+' '+fs+'px '+ff;return mc.measureText(t).width};
 const f1=v=>+v.toFixed(1);
 const dots=(x1,x2,y)=>`<line x1="${f1(x1)}" y1="${f1(y)}" x2="${f1(x2)}" y2="${f1(y)}" stroke="${INK}" stroke-width="5.7" stroke-dasharray="0 11.4" stroke-linecap="round"/>`;
 const dash=(x1,x2,y)=>`<line x1="${f1(x1)}" y1="${f1(y)}" x2="${f1(x2)}" y2="${f1(y)}" stroke="${INK}" stroke-width="4.5" stroke-dasharray="19 14"/>`;
 const barcode=(x,y,w,h)=>{let px=0,seed=7,s='';while(px<118){seed=(seed*37+11)%101;const bw=.6+(seed%4)*.5;if(seed%3)s+=`<rect x="${f1(px)}" y="0" width="${bw}" height="20" fill="${INK}"/>`;px+=bw+.5}return`<g transform="translate(${f1(x)} ${f1(y)}) scale(${f1(w/120)} ${f1(h/20)})">${s}</g>`};
 const qr=(x,y,size)=>{let s='',seed=5;const fi=(a,b)=>{s+=`<path d="M${a} ${b}h7v7h-7z M${a+1} ${b+1}v5h5v-5z" fill="${INK}" fill-rule="evenodd"/><rect x="${a+2}" y="${b+2}" width="3" height="3" fill="${INK}"/>`};fi(0,0);fi(14,0);fi(0,14);
  for(let b=0;b<21;b++)for(let a=0;a<21;a++){const inF=(a<8&&b<8)||(a>12&&b<8)||(a<8&&b>12);seed=(seed*73+19)%211;if(!inF&&seed%2)s+=`<rect x="${a}" y="${b}" width="1" height="1" fill="${INK}"/>`}
  return`<g transform="translate(${f1(x)} ${f1(y)}) scale(${f1(size/21)})" shape-rendering="crispEdges">${s}</g>`};
 try{await document.fonts.load("700 40px 'Anybody'")}catch(e){}
 async function build(key,name,paper,idx,fn,Wd=W){
  let n=0,so=0;const ls=[],sv=[],mk=l=>{l.id='lv'+idx+'_'+(n++);ls.push(l);return l};
  const bg=mk(L('bg',{name:'Background',color:paper,w:Wd,h:100}));
  const T0=(nm,t,o)=>mk(L('text',Object.assign({name:nm,t,fs:30,col:INK,wt:700,ff:SAN,lk:true,x:0,y:0,w:0,h:0},o)));
  const c={
   sv,mw,
   R:(nm,x,y,w,h,col)=>mk(L('shape',{name:nm,kind:'rect',col,x,y,w,h,lk:false,ar:w/h})),
   TC:(nm,t,cx,cy,fs,o)=>{const l=T0(nm,t,Object.assign({fs,x:cx,y:cy},o));fixText(l);return l},
   TL:(nm,t,x,cy,fs,o)=>{const l=c.TC(nm,t,x,cy,fs,o);l.x=x;return l},
   TR:(nm,t,x,cy,fs,o)=>{const l=c.TC(nm,t,x,cy,fs,o);l.x=x-l.w;return l},
   SLOT:(x,y,w,h,bw)=>{so++;return mk(L('slot',{name:'Photo Slot '+so,ord:so,x,y,w,h,ar:w/h,lk:true,mask:'rect',rad:.15,sides:5,fit:'cover',bw,bc:INK,sh:0,photo:null,zoom:1,ox:0,oy:0,preset:'Custom'}))}
  };
  const H=Math.round(fn(c));bg.h=H;
  const assets={};
  if(sv.length){const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}" height="${H}" viewBox="0 0 ${Wd} ${H}">${sv.join('')}</svg>`,id='lv-'+key;assets[id]=await svg2blob(svg,Wd,H);
   const im=L('image',{name:'Decoration',a:id,x:0,y:0,w:Wd,h:H,lk:true,ar:Wd/H});im.id='lv'+idx+'_deco';ls.splice(1,0,im)}
  return{id:'builtin-'+key,name,W:Wd,H,dpi:300,layers:ls,assets,t:Date.now()+(10-idx)*1000,kind:'layout',base:'strip4'}}

 /* 1. Receipt strip: 3 photos */
 const receipt=c=>{const P=5*u,CW=W-2*P;let y=6*u;
  c.TC('Title','PHOTOBOOTH',W/2,y+47,94.5,{ff:ARB,wt:900,dyn:'caption',mw:CW});y+=94.5+1.5*u;
  c.TC('Subtitle','GREAT MEMORIES CAPTURED HERE',W/2,y+15,24.6,{ff:CUR,wt:700});y+=30+4*u;
  const ty=y,by=ty+2*u+30;c.sv.push(dots(P,W-P,ty),dots(P,W-P,by));
  {const lb=['No.','Item Unit','price','Qty.','Price'],ws=lb.map(t=>c.mw(t,24.6,700,CUR)),g=(CW-ws.reduce((a,b)=>a+b,0))/(lb.length-1);let x=P;lb.forEach((t,i)=>{c.TL('Header '+(i+1),t,x,ty+u+15,24.6,{ff:CUR,wt:700});x+=ws[i]+g})}
  y=by+2*u;
  ['1 LITTLE MOMENT, BIG MEMORY','2 HEARTS BEATING AS 1','4 EVER WOULDN’T BE LONG ENOUGH'].forEach((t,i)=>c.TL('Item '+(i+1),t,P,y+18+i*35.7,26.5,{ff:CUR,wt:400}));
  y+=3*35.7+3*u;
  const sh=CW*138/188;for(let i=0;i<3;i++){c.SLOT(P,y,CW,sh,14);y+=sh+3*u}
  y+=u;const msg='HAVE A NICE DAY :)',tw=c.mw(msg,28.4,700,CUR);
  c.TC('Thanks',msg,W/2,y+17,28.4,{ff:CUR,wt:700});c.sv.push(dots(P,W/2-tw/2-2*u,y+17),dots(W/2+tw/2+2*u,W-P,y+17));y+=34+3*u;
  const bw=W*.62;c.sv.push(barcode((W-bw)/2,y,bw,9*u));y+=9*u+1.5*u;
  c.R('Date pill',W/2-130,y,260,46,INK);c.TC('Date','',W/2,y+23,22,{ff:CUR,wt:700,col:paper0,dyn:'date',t:new Date().toLocaleDateString()});
  return y+46+4*u};

 /* 2. Film strip: 4 photos */
 const film=c=>{const H0=2943,pw=W*.62,pad=u,gap=1.5*u,lp=1.2*u,sh=(H0-2*pad-3*gap)/4;
  c.sv.push(`<rect x="0" y="0" width="${f1(W*.73)}" height="${H0}" fill="${INK}"/>`);
  const hx=pw+W*.11*.28,hw=W*.11*.44;for(let y=1.2*u;y<H0;y+=4.8*u)c.sv.push(`<rect x="${f1(hx)}" y="${f1(y+1.2*u)}" width="${f1(hw)}" height="${f1(2.4*u)}" fill="#ffffff"/>`);
  for(let i=0;i<4;i++)c.SLOT(lp,pad+i*(sh+gap),pw-lp,sh,0);
  c.TC('Brand','PHOTOBOOTH',W*.865,H0*.76,56.7,{ff:ARB,wt:900,dyn:'caption',mw:H0*.5,r:-90});
  return H0};

 /* 3. Postcard 2x2: 4 photos */
 const post=c=>{const P=8*u,gp=5*u,sw=(W-2*P-gp)/2,sh=sw*5/4;let y=P;
  for(let r=0;r<2;r++)for(let k=0;k<2;k++)c.SLOT(P+k*(sw+gp),y+r*(sh+gp),sw,sh,5);
  y+=2*sh+gp+6*u;
  c.TC('Logo','PHOTOBOOTH',P+225,y+38,75.6,{ff:SAN,wt:700,dyn:'caption',mw:450});
  c.TC('Date','',P+66,y+100,20.8,{ff:SAN,wt:600,dyn:'date',t:new Date().toLocaleDateString()});
  c.TL('Info','FOUR PHOTOS · ONE MEMORY',P,y+128,20.8,{ff:SAN,wt:600});
  ['NOT VALID FOR','OFFICIAL','DOCUMENTS'].forEach((t,i)=>c.TR('Notice '+(i+1),t,W-P,y+30+i*34,28,{ff:SAN,wt:800}));
  const yb=y+190;c.sv.push(`<rect x="0" y="${f1(yb)}" width="${W}" height="104" fill="#000000"/>`);
  c.TL('Share','Share your photo!',P,yb+52,37.8,{ff:SCR,wt:'italic 400',col:'#ffffff'});
  c.TR('Tag 1','POST & TAG',W-P,yb+38,21.7,{ff:SAN,wt:700,col:'#ffffff'});c.TR('Tag 2','@PHOTOBOOTH',W-P,yb+66,21.7,{ff:SAN,wt:700,col:'#ffffff'});
  return yb+104};

 /* 4. Wedding card: 1 photo */
 const card=c=>{const H0=1424,sw=.79*W;
  c.SLOT(.105*W,.09*H0,sw,sw,14);
  c.TL('Script top','Together',.04*W,.04*H0+43,85,{ff:SCR,wt:'italic 300',lk:false});
  c.TR('Script bottom','Forever',W-.04*W,.70*H0+43,85,{ff:SCR,wt:'italic 300'});
  c.TC('Names','PHOTOBOOTH',W/2,.77*H0+43,85,{ff:GOT,wt:300,dyn:'caption',mw:W-8*u});
  c.TC('Date','',W/2,.86*H0+16,32,{ff:GEO,wt:400,col:'#000000',dyn:'date',t:new Date().toLocaleDateString()});
  return H0};

 /* 5. Track receipt: 1 photo + QR */
 const trk=c=>{const P=8*u,CW=W-2*P,hr=()=>{y+=2*u;c.sv.push(dash(P,W-P,y));y+=2*u};let y=5*u;
  c.TC('Title','PHOTOBOOTH',W/2,y+50,94.5,{ff:IMP,wt:400,dyn:'caption',mw:CW});y+=100;
  c.TC('Subtitle','THE PHOTO RECEIPT',W/2,y+3*u+15,30,{ff:SAN,wt:700});y+=3*u+30;
  c.TC('Date','',W/2,y+u+15,28.4,{ff:CUR,wt:400,dyn:'date',t:new Date().toLocaleDateString()});y+=u+30+3*u;
  c.TC('Label','ITEMS',W/2,y+15,28.4,{ff:CUR,wt:400});y+=30;hr();
  [['PHOTO PRINT','1 PC'],['GOOD VIBES','UNLIMITED']].forEach(([a,b],i)=>{c.TL('Row '+(i+1),a,P,y+18+i*37,24.6,{ff:CUR,wt:400});c.TR('Row value '+(i+1),b,W-P,y+18+i*37,24.6,{ff:CUR,wt:400})});y+=74;hr();
  c.TL('Total','TOTAL',P,y+18,24.6,{ff:CUR,wt:400});c.TR('Total value','1 PC',W-P,y+18,24.6,{ff:CUR,wt:400});y+=37;hr();
  y+=3*u;const ph=CW*230/200;c.SLOT(P,y,CW,ph,14);y+=ph+u;
  c.TR('Tag','PHOTO BY YOU',W-P,y+15,24.6,{ff:CUR,wt:400});y+=30+u;
  ['DATE:','TIME:','BOOTH:'].forEach((t,i)=>c.TL('Info '+(i+1),t,P,y+18+i*35,24.6,{ff:SAN,wt:700}));
  c.TC('Info date','',W-P-90,y+18,24.6,{ff:SAN,wt:700,dyn:'date',t:new Date().toLocaleDateString()});
  c.TC('Info time','',W-P-90,y+53,24.6,{ff:SAN,wt:700,dyn:'time',t:'00.00'});
  c.TR('Info booth','No. 01',W-P,y+88,24.6,{ff:SAN,wt:700});y+=105;hr();
  c.TC('Note title','★ THANK YOU FOR VISITING ★',W/2,y+18,26.5,{ff:SAN,wt:400});y+=40;
  ['* This receipt is your proof of fun.','* Share your photos and tag us.','* Come back and take more!'].forEach((t,i)=>c.TL('Note '+(i+1),t,P,y+18+i*36,26.5,{ff:SAN,wt:400}));y+=3*36+u;hr();
    c.TC('Thanks','Thanks for visiting!',W/2,y+18,30,{ff:SAN,wt:400});y+=36;
  c.TC('Logo','PHOTOBOOTH',W/2,y+3*u+15,30,{ff:ARB,wt:900,dyn:'caption',mw:CW});
  return y+3*u+30+5*u};

 /* 6. Tracklist card: 1 photo */
 const lst=c=>{const P=9*u,CW=W-2*P;let y=7*u;
  c.TC('Title','PHOTOBOOTH',W/2,y+38,75.6,{ff:SAN,wt:800,dyn:'caption',mw:CW});y+=76+6*u;
  c.TC('Subtitle 1','PHOTO ALBUM',W/2,y+23,34,{ff:SAN,wt:700});c.TC('Subtitle 2','‘MEMORIES’ vol.1',W/2,y+69,34,{ff:SAN,wt:700});y+=92+5*u;
  c.TC('Edition','SPECIAL EDITION',W/2,y+23,34,{ff:SAN,wt:700});y+=46+4*u;
  const ps=W*.5;c.SLOT((W-ps)/2,y,ps,ps,5);y+=ps+5*u;
  const dt=()=>{y+=1.5*u;c.sv.push(dots(P,W-P,y));y+=1.5*u};
  dt();c.TL('Head no','NO',P,y+16+9,31,{ff:SAN,wt:700});c.TL('Head track','TRACKLIST',P+c.mw('NO',31,700,SAN)+6*u,y+25,31,{ff:SAN,wt:700});y+=u+32+u;dt();
  y+=2*u;const nm=['Say cheese','Silly face','Cute pose','Group hug','One more!'];
  nm.forEach((t,i)=>{const cy=y+24.8+i*49.6;c.TL('No. '+(i+1),'0'+(i+1),P,cy,28.4,{ff:SAN,wt:700});c.TL('Track '+(i+1),t,P+8*u,cy,28.4,{ff:SAN,wt:400});c.TR('Time '+(i+1),'00\' 05"',W-P,cy,28.4,{ff:SAN,wt:400})});y+=nm.length*49.6+2*u;dt();
  c.TL('Count label','TRACK COUNT:',P,y+24,30,{ff:SAN,wt:700});c.TR('Count','5',W-P,y+24,30,{ff:SAN,wt:700});
  c.TL('Total label','TOTAL',P,y+72,30,{ff:SAN,wt:700});c.TR('Total','00\' 25"',W-P,y+72,30,{ff:SAN,wt:700});y+=96;dt();
  c.TC('Thanks','THANK YOU FOR VISITING ♡',W/2,y+u+15,30,{ff:SAN,wt:700});y+=2*u+30;dt();
  return y+5*u};

 /* 7. Exhibit ticket: 1 photo, black and white, turned 90 degrees, long ticket (813 x 1800) that fills its own page */
 const today=new Date().toLocaleDateString();
 const tix=c=>{const ink='#111111',K=1800/1152,HW=813/2,first=c.sv.length,made=[];
  const T=(nm,t,x,cy,fs,o)=>{const l=c.TL(nm,t,x,cy,fs,Object.assign({col:ink},o));made.push(l);return l},TR=(nm,t,x,cy,fs,o)=>{const l=c.TR(nm,t,x,cy,fs,Object.assign({col:ink},o));made.push(l);return l};
  /* drawn flat (1152 x 520, long ticket), then rotated; no outline around the ticket */
  c.sv.push(`<line x1="392" y1="0" x2="392" y2="520" stroke="${ink}" stroke-width="3" stroke-dasharray="4 9"/>`);
  let by=34;[8,3,5,12,3,7,3,10,5,3,8,3,7,12,3,5,8,3,6,10].forEach(h=>{if(by+h<=486)c.sv.push(`<rect x="1010" y="${by}" width="112" height="${h}" fill="${ink}"/>`);by+=h+15});
  made.push(c.SLOT(40,34,312,416,5));
  T('Credit','© PHOTOBOOTH CO., LTD.',40,482,15);
  T('Role','PHOTOGRAPHER',428,56,22);T('Who','YOU',428,90,22);
  TR('Show','1ST PHOTO EXHIBITION',976,56,22,{wt:700});TR('Show name','DAYDREAM',976,92,28,{ff:SCR,wt:'italic 700'});
  T('Event','DAYDREAM',428,260,34);T('Ticket date',today,428,304,34,{dyn:'date'});
  T('Hours','10:00 AM  -  07:00 PM',428,348,34);T('Venue','PHOTOBOOTH Studio',428,392,34);
  T('Address','12, Memory Lane, Happy Town',428,474,26,{ff:GEO,wt:'italic 400'});
  c.sv.splice(first,0,`<g transform="translate(${HW} 900) rotate(90) scale(${K}) translate(-576 -260)">`);c.sv.push('</g>');
  made.forEach(l=>{const cx=HW-(l.y+l.h/2-260)*K,cy=900+(l.x+l.w/2-576)*K;l.w*=K;l.h*=K;l.x=cx-l.w/2;l.y=cy-l.h/2;l.r=90;if(l.fs)l.fs*=K;if(l.mw)l.mw*=K;if(l.bw)l.bw=Math.round(l.bw*K)});
  return 1800};

 /* 8. Newspaper: 3 photos */
 const news=c=>{const k=945/336,z=v=>v*k,ser={ff:GEO,wt:700},it={ff:GEO,wt:'italic 400'},wh={ff:GEO,wt:700,col:'#ffffff'};
  const box=(x,y,w,h)=>c.sv.push(`<rect x="${z(x)}" y="${z(y)}" width="${z(w)}" height="${z(h)}" fill="#111111"/>`);
  const frame=x=>c.sv.push(`<rect x="${z(x)}" y="${z(38)}" width="${z(56)}" height="${z(28)}" fill="none" stroke="#111111" stroke-width="5"/>`);
  frame(21);frame(259);
  c.TC('Left 1','HOT',z(49),z(47),z(8),ser);c.TC('Left 2','STORY',z(49),z(57),z(8),ser);
  c.TC('Right 1','LIMITED',z(287),z(47),z(8),ser);c.TC('Right 2','PRINT',z(287),z(57),z(8),ser);
  c.TC('Masthead','✶ The Daily Smile ✶',z(168),z(53),z(18),{ff:"'Old English Text MT',"+GEO,wt:700,mw:z(174)});
  box(21,80,295,15);c.TC('Volume','VOL. 1, NO. 1',z(62),z(88),z(7),wh);c.TC('Issue','FRONT PAGE',z(168),z(88),z(7),wh);c.TC('Year',String(new Date().getFullYear()),z(298),z(88),z(7),wh);
  c.TC('Head 1','Meet today’s',z(168),z(114),z(24),{ff:GEO,wt:'italic 700',mw:z(290)});
  c.TC('Head 2','HEADLINERS',z(168),z(143),z(38),{ff:GEO,wt:900,mw:z(294)});
  box(21,166,295,5);box(21,175,295,1.5);
  c.SLOT(z(21),z(185),z(295),z(195),5);
  box(21,391,93,44);c.TC('Box 1','BIG NEWS:',z(67.5),z(405),z(12),wh);c.TC('Box 2','BEST DAY',z(67.5),z(421),z(12),wh);
  ['Sources confirm that the smiles were real and the laughs',' were loud. Witnesses say nobody wanted to go home,','and the camera was happy to keep every second of it.'].forEach((t,i)=>c.TC('Story '+(i+1),t.trim(),z(217),z(401+i*12.5),z(8.4),Object.assign({mw:z(196)},it)));
  c.SLOT(z(21),z(443),z(295),z(196),5);c.SLOT(z(21),z(651),z(295),z(196),5);
  ['Weather report: sunny faces all day, with a strong chance of giggles.','Experts advise keeping this copy somewhere safe, because one day','you will find it again and remember the outfits, the inside jokes,','the silly poses, and the people who stood right beside you.','Until the next edition, stay curious, stay kind, and keep smiling.'].forEach((t,i)=>c.TC('Footer story '+(i+1),t,z(168),z(866+i*19),z(10.4),Object.assign({mw:z(295)},it)));
  box(21,963,295,26);c.TC('Foot','PHOTOBOOTH  ✶  DAILY SMILE STUDIO  ✶  EXTRA',z(168),z(976.5),z(9),Object.assign({mw:z(280)},wh));
  return Math.round(z(1024))};

 /* 9. Photo bill: 1 photo (4x6) */
 const bill=c=>{const k=1200/682,z=v=>v*k,m={ff:CUR,wt:400},mb={ff:CUR,wt:700},ln=y=>c.sv.push(dash(z(46),z(636),z(y)));
  c.TC('Title','SNAP · SHOT · SHOP',z(341),z(58),z(31),{ff:CUR,wt:900,mw:z(590)});
  c.TL('Order','TICKET #0001',z(46),z(122),z(20),m);c.TC('Date','',z(470),z(122),z(20),{ff:CUR,wt:400,dyn:'date',t:today});c.TC('Time','',z(600),z(122),z(20),{ff:CUR,wt:400,dyn:'time',t:'00:00'});
  ln(146);c.SLOT(z(48),z(167),z(586),z(509),5);ln(698);
  c.TL('Note label','MEMO:',z(46),z(724),z(21),mb);c.TL('Note','you are my favorite',z(46),z(751),z(21),m);ln(782);
  c.TL('Items','SMILES',z(46),z(809),z(21),m);c.TL('Total','CHANGE',z(46),z(834),z(21),m);
  c.TR('Items value','1 x HAPPY DAY',z(636),z(809),z(21),m);c.TR('Total value','KEEP IT',z(636),z(834),z(21),m);ln(858);
  c.sv.push(barcode(z(151),z(874),z(381),z(58)));
  c.TC('Number','0001',z(341),z(950),z(19),m);c.TC('Thanks','see you again, bestie',z(341),z(979),z(18),m);
  return 1800};

 /* 10. Smile receipt: 1 photo */
 const slip=c=>{const P=60,R=885,b={ff:CUR,wt:700},ln=(y,x1=P,x2=R)=>c.sv.push(dash(x1,x2,y)),sq=y=>c.sv.push(`<rect x="855" y="${y}" width="30" height="30" fill="none" stroke="#000000" stroke-width="4"/>`);
  c.TC('Title','SNAP SLIP',W/2,110,130,{ff:CUR,wt:900,mw:825});c.TC('Subtitle','KEEP ON SMILING!',W/2,200,40,b);
  ['Photographer:','Model:','Date:'].forEach((t,i)=>c.TL('Info '+(i+1),t,P,280+i*52,38,b));c.TC('Date','',300,384,36,{ff:CUR,wt:700,dyn:'date',t:today});
  c.TR('Box 1','Solo',835,285,38,b);c.TR('Box 2','Squad',835,337,38,b);sq(270);sq(322);
  ln(425);[['No.',P],['Mood',185],['Pose',375],['Qty.',580],['Smiles',730]].forEach(([t,x])=>c.TL('Col '+t,t,x,458,34,b));ln(492);
  c.SLOT(P,520,825,940,5);
  c.TL('Extra','Extras',P,1505,36,b);ln(1540);
  [['Total Poses :',1610],['Giggles :',1690],['Total Joy :',1770]].forEach(([t,y])=>{c.TL(t,t,P,y,52,b);c.sv.push(`<line x1="520" y1="${y+22}" x2="${R}" y2="${y+22}" stroke="#000" stroke-width="3"/>`)});
  ln(1825);c.TL('Sign','Your Signature',P,1875,36,b);c.sv.push(`<line x1="${P}" y1="1975" x2="${R}" y2="1975" stroke="#000" stroke-width="3"/>`);
  c.TC('Bye 1','Come back soon!',W/2,2045,56,b);c.TC('Bye 2','Stay awesome :)',W/2,2105,36,b);
  c.sv.push(barcode(170,2150,605,120));return 2320};

 const paper0='#ffffff';
 return[await build('receipt','Receipt strip',paper0,0,receipt),await build('film','Film strip','#ffffff',1,film),await build('postcard','Postcard 2x2','#ffffff',2,post),
  await build('wedding','Wedding card','#ffffff',3,card),await build('track','Track receipt','#ffffff',4,trk),await build('tracklist','Tracklist card','#ffffff',5,lst),
  await build('exhibit','Exhibit ticket','#ffffff',6,tix,813),await build('news','Newspaper','#f4f2ee',7,news),await build('bill','Photo bill','#e9e9e9',8,bill,1200),await build('slip','Snap slip','#ffffff',9,slip)]}
return { ticketTpl, xmasTpl, layoutsV2 };
};
