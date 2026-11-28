/*
 * Animazione di apertura: porta di legno che si apre su una biblioteca.
 * Viene inserita inline in index.html (vedi vite.config.js) così parte
 * prima che il bundle React sia scaricato e copre il caricamento dei dati.
 *
 * Quando si vede:
 *  - solo all'apertura "a freddo" (nuova sessione: app chiusa del tutto);
 *  - NON se la sessione è già attiva (ricarica, o Android che aveva tolto
 *    l'app dalla memoria: in quel caso App.jsx riapre il libro che era aperto);
 *  - NON sulle pagine di condivisione (?share=) o di re-seed (?seed=).
 * L'app segnala che i dati sono pronti con window.__libriPronto + evento
 * "libri:pronto". L'intro dura almeno 1,8 s, al massimo 3,5 s; un tocco la salta.
 */
(function () {
  var q = new URLSearchParams(location.search);
  var skip = q.has("share") || q.has("seed");
  try {
    if (sessionStorage.getItem("libri:sessione")) skip = true;
    sessionStorage.setItem("libri:sessione", "1");
  } catch (e) {}
  if (skip || !window.Promise || !Element.prototype.animate) return;

  var intro = document.createElement("div");
  intro.id = "intro";
  intro.setAttribute("aria-hidden", "true");
  intro.innerHTML =
    '<canvas id="intro-room"></canvas><div id="intro-stage"><div id="intro-bloom"></div>' +
    '<div class="intro-leaves"><img id="intro-l" class="intro-leaf" alt=""><img id="intro-r" class="intro-leaf" alt=""></div>' +
    '<img id="intro-wall" alt=""></div><div id="intro-hint">Tocca per saltare</div>';
  document.body.insertBefore(intro, document.body.firstChild);
  var $ = function (s) { return intro.querySelector(s); };
  var stage = $("#intro-stage"), room = $("#intro-room"), wall = $("#intro-wall"),
      L = $("#intro-l"), R = $("#intro-r"), bloom = $("#intro-bloom"), hint = $("#intro-hint");

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const svgURL=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
const arch=(x,y,w,h)=>{const r=w/2;return `M${x} ${y+h}V${y+r}A${r} ${r} 0 0 1 ${x+w} ${y+r}V${y+h}`};

function leafSVG(mirror,seed){
  const clip=mirror?'M0 0A300 300 0 0 1 300 300V700H0Z':'M0 700V300A300 300 0 0 1 300 0V700Z';
  const studs=y=>Array.from({length:6},(_,i)=>`<circle cx="${20+i*42}" cy="${y}" r="5.5" fill="url(#sd)"/>`).join('');
  const panel=([x,y,w,h])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000" opacity=".12"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#160b04" stroke-opacity=".65" stroke-width="9"/><path d="M${x+5} ${y+h-5}V${y+5}H${x+w-5}" fill="none" stroke="#e0a870" stroke-opacity=".25" stroke-width="2"/><path d="M${x+w+5} ${y-4}V${y+h+5}H${x-4}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="2.5"/>`;
  const band=y=>`<rect x="-6" y="${y}" width="252" height="20" rx="4" fill="url(#ir)"/><circle cx="248" cy="${y+10}" r="13" fill="url(#ir)"/><rect x="-6" y="${y}" width="252" height="2" fill="#7a736c" opacity=".35"/>${studs(y+10)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="700" viewBox="0 0 300 700"><defs>
<clipPath id="c"><path d="${clip}"/></clipPath>
<linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="#4a2c17"/><stop offset=".5" stop-color="#6e4526"/><stop offset="1" stop-color="#553419"/></linearGradient>
<filter id="g" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="700"><feTurbulence type="fractalNoise" baseFrequency="0.045 0.0035" numOctaves="4" seed="${seed}"/><feColorMatrix values="0 0 0 0 .13 0 0 0 0 .07 0 0 0 0 .03 1.9 0 0 0 -.72"/></filter>
<filter id="f" filterUnits="userSpaceOnUse" x="0" y="0" width="300" height="700"><feTurbulence type="fractalNoise" baseFrequency="0.8 0.03" numOctaves="2" seed="${seed+3}"/><feColorMatrix values="0 0 0 0 .9 0 0 0 0 .65 0 0 0 0 .4 0 0 0 .5 -.2"/></filter>
<radialGradient id="sd" cx=".35" cy=".35"><stop offset="0" stop-color="#9a948e"/><stop offset=".5" stop-color="#3a3532"/><stop offset="1" stop-color="#0d0c0b"/></radialGradient>
<linearGradient id="ir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d3734"/><stop offset=".5" stop-color="#1c1917"/><stop offset="1" stop-color="#0b0a09"/></linearGradient>
<linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".14" stop-color="#000" stop-opacity="0"/><stop offset=".88" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
</defs>
<g clip-path="url(#c)"><g ${mirror?'transform="translate(300 0) scale(-1 1)"':''}>
<rect width="300" height="700" fill="url(#b)"/><rect width="300" height="700" filter="url(#g)"/><rect width="300" height="700" filter="url(#f)"/>
${[75,150,225].map(x=>`<rect x="${x-1.5}" width="3" height="700" fill="#170c05" opacity=".75"/><rect x="${x+1.5}" width="1" height="700" fill="#c08850" opacity=".18"/>`).join('')}
${panel([38,268,224,178])}${panel([38,500,224,165])}
${band(234)}${band(468)}
<circle cx="266" cy="420" r="15" fill="url(#ir)"/><circle cx="266" cy="452" r="25" fill="none" stroke="#120f0d" stroke-width="7"/><path d="M243 446a25 25 0 0 1 20-19" fill="none" stroke="#8a837c" stroke-width="2" opacity=".6"/>
<rect x="262" y="478" width="8" height="16" rx="3" fill="#0b0908"/>
<rect width="300" height="700" fill="url(#sh)"/>
</g></g><path d="${clip}" fill="none" stroke="#0c0602" stroke-width="5"/></svg>`;
}

function wallSVG(W,H,{dx,dy,dw,dh,cx}){
  const fw=dw*.11,hole=arch(dx,dy,dw,dh)+'Z',ring=arch(dx-fw/2,dy-fw/2,dw+fw,dh+fw/2),seg=(Math.PI*(dw+fw)/2)/9,f=(7/dw).toFixed(4);
  const all=`M0 0H${W}V${H}H0Z${hole}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
<filter id="st" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="5" seed="4" result="n"/><feDiffuseLighting in="n" surfaceScale="4" diffuseConstant="1.15" lighting-color="#d2bc9e" result="l"><feDistantLight azimuth="230" elevation="42"/></feDiffuseLighting><feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="1" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in"/></filter>
<radialGradient id="vg" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${dy+dh*.4}" r="${Math.max(W,H)*.75}"><stop offset=".22" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
<radialGradient id="lt" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${dy-fw}" r="${dw*1.1}"><stop offset="0" stop-color="#ffb468" stop-opacity=".26"/><stop offset="1" stop-color="#ffb468" stop-opacity="0"/></radialGradient>
</defs>
<path d="${all}" fill-rule="evenodd" fill="#5a4838" filter="url(#st)"/>
<rect x="0" y="${dy+dh+fw*.5}" width="${W}" height="${H}" fill="#140c06" opacity=".55"/>
<rect x="${dx-fw*.6}" y="${dy+dh}" width="${dw+fw*1.2}" height="${fw*.5}" fill="#7a6650" filter="url(#st)"/><rect x="${dx-fw*.6}" y="${dy+dh}" width="${dw+fw*1.2}" height="2" fill="#e8c9a0" opacity=".25"/>
<path d="${ring}" fill="none" stroke="#927d65" stroke-width="${fw}" filter="url(#st)"/>
<path d="${ring}" fill="none" stroke="#1e150e" stroke-width="${fw}" stroke-dasharray="1.6 ${seg}" opacity=".75"/>
<path d="${arch(dx-fw,dy-fw,dw+fw*2,dh+fw)}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
<rect x="${cx-fw*.45}" y="${dy-fw*1.15}" width="${fw*.9}" height="${fw*1.25}" fill="#a28b70" filter="url(#st)" stroke="#1e150e" stroke-width="1.5"/>
<path d="${hole}" fill="none" stroke="#000" stroke-opacity=".65" stroke-width="${fw*.14}"/>
<path d="${all}" fill-rule="evenodd" fill="url(#vg)"/><path d="${all}" fill-rule="evenodd" fill="url(#lt)"/>
</svg>`;
}

const pal=['#5a1f1a','#6b2d1c','#2e3b2a','#1f2c3d','#4a3520','#7a5a2a','#3a1e2e','#2a2420','#5c4a33','#803a22','#24382f','#6a4a2a'];
const shade=(h,p)=>{const n=parseInt(h.slice(1),16),t=p<0?0:255,a=Math.abs(p);const ch=s=>Math.round(((n>>s)&255)*(1-a)+t*a);return `rgb(${ch(16)},${ch(8)},${ch(0)})`};
function drawRoom(W,H){
  const dpr=Math.min(devicePixelRatio||1,2);room.width=W*dpr;room.height=H*dpr;
  const c=room.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);const r=rng(7),u=Math.max(1,Math.min(W,H)/700);
  c.fillStyle='#120a05';c.fillRect(0,0,W,H);
  const rowH=Math.round(clamp(H/6,95,150)),post=20*u,bay=W/Math.max(1,Math.round(W/360)),board=12*u,inner=rowH-board;
  for(let y0=-rowH*.35;y0<H;y0+=rowH){
    for(let bx=0;bx<W;bx+=bay){
      let x=bx+post+2;const end=bx+bay-2;
      while(x<end){
        if(r()<.05){x+=(8+r()*28)*u;continue}
        const bw=(9+r()*17)*u,bh=inner*(.6+r()*.33);if(x+bw>end)break;
        const col=pal[r()*pal.length|0],y=y0+inner-bh,g=c.createLinearGradient(x,0,x+bw,0);
        g.addColorStop(0,shade(col,-.5));g.addColorStop(.35,shade(col,.14));g.addColorStop(.6,col);g.addColorStop(1,shade(col,-.55));
        c.fillStyle=g;c.fillRect(x,y,bw,bh);
        if(r()<.7){c.fillStyle='rgba(206,166,78,.55)';const b=Math.max(1,1.3*u);c.fillRect(x+1,y+bh*.08,bw-2,b);c.fillRect(x+1,y+bh*.08+3*u,bw-2,b);c.fillRect(x+1,y+bh*.88,bw-2,b)}
        if(r()<.35&&bw>14*u){c.fillStyle='rgba(0,0,0,.35)';c.fillRect(x+bw*.18,y+bh*.22,bw*.64,bh*.15);c.fillStyle='rgba(220,186,116,.5)';c.fillRect(x+bw*.3,y+bh*.28,bw*.4,u)}
        c.fillStyle='rgba(0,0,0,.45)';c.fillRect(x,y,bw,1.5*u);
        x+=bw+(r()<.3?u:0);
      }
    }
    let g=c.createLinearGradient(0,y0,0,y0+inner*.5);g.addColorStop(0,'rgba(0,0,0,.75)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,y0,W,inner*.5);
    g=c.createLinearGradient(0,y0+inner,0,y0+rowH);g.addColorStop(0,'#74492a');g.addColorStop(.4,'#4a2e18');g.addColorStop(1,'#1c1008');c.fillStyle=g;c.fillRect(0,y0+inner,W,board);
    c.fillStyle='rgba(255,210,150,.22)';c.fillRect(0,y0+inner,W,u);
  }
  for(let bx=0;bx<W+bay;bx+=bay){const g=c.createLinearGradient(bx,0,bx+post,0);g.addColorStop(0,'#24150a');g.addColorStop(.5,'#5e3d22');g.addColorStop(1,'#1e1108');c.fillStyle=g;c.fillRect(bx,0,post,H)}
  c.globalCompositeOperation='screen';
  let g=c.createRadialGradient(W/2,H*.45,0,W/2,H*.45,Math.max(W,H)*.6);g.addColorStop(0,'rgba(255,170,90,.34)');g.addColorStop(1,'rgba(255,170,90,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.globalCompositeOperation='source-over';
  g=c.createRadialGradient(W/2,H*.45,Math.min(W,H)*.2,W/2,H*.45,Math.max(W,H)*.75);g.addColorStop(0,'rgba(8,4,2,0)');g.addColorStop(1,'rgba(8,4,2,.85)');c.fillStyle=g;c.fillRect(0,0,W,H);
}


  var geo;
  function layout() {
    var W = innerWidth, H = innerHeight, dw = Math.min(W * 0.78, H * 0.63), dh = dw * 7 / 6,
        dx = (W - dw) / 2, dy = (H - dh) / 2 + H * 0.03;
    geo = { W: W, H: H, dw: dw, dh: dh, dx: dx, dy: dy, cx: dx + dw / 2, cy: dy + dh * 0.58 };
    wall.src = svgURL(wallSVG(W, H, geo));
    [[L, dx], [R, dx + dw / 2]].forEach(function (p) {
      Object.assign(p[0].style, { left: p[1] + "px", top: dy + "px", width: dw / 2 + "px", height: dh + "px" });
    });
    Object.assign(bloom.style, { left: dx + "px", top: dy + "px", width: dw + "px", height: dh + "px" });
    var o = geo.cx + "px " + geo.cy + "px";
    stage.style.transformOrigin = o; room.style.transformOrigin = o;
    $(".intro-leaves").style.perspectiveOrigin = o;
    drawRoom(W, H);
  }
  L.src = svgURL(leafSVG(false, 11));
  R.src = svgURL(leafSVG(true, 23));
  layout();

  var anims = [], gone = false;
  function fx(el, k, o) { var a = el.animate(k, Object.assign({ fill: "both" }, o)); anims.push(a); return a; }
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var ready = new Promise(function (r) {
    if (window.__libriPronto) r(); else addEventListener("libri:pronto", r, { once: true });
  });

  function exit() {
    if (gone) return; gone = true;
    fx(intro, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: "ease-out" }).onfinish = function () {
      anims.forEach(function (a) { a.cancel(); });
      intro.remove();
    };
  }
  intro.addEventListener("pointerdown", exit);

  function play() {
    if (gone) return;
    var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      fx(stage, [{ opacity: 0 }], { duration: 1 });
      fx(room, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    } else {
      var S = Math.max(geo.W / geo.dw, geo.H / geo.dh) * 1.7, ease = "cubic-bezier(.6,.02,.3,1)";
      fx(L, [{ transform: "rotateY(0deg)", filter: "brightness(1)" }, { transform: "rotateY(84deg)", filter: "brightness(.35)" }], { duration: 950, delay: 300, easing: ease });
      fx(R, [{ transform: "rotateY(0deg)", filter: "brightness(1)" }, { transform: "rotateY(-84deg)", filter: "brightness(.35)" }], { duration: 950, delay: 300, easing: ease });
      fx(bloom, [{ opacity: 0 }, { opacity: 1, offset: 0.55 }, { opacity: 0.3 }], { duration: 1100, delay: 300 });
      fx(stage, [{ transform: "scale(1)", opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: "scale(" + S + ")", opacity: 0 }], { duration: 950, delay: 850, easing: "cubic-bezier(.55,0,.45,1)" });
      fx(room, [{ transform: "scale(1)", filter: "brightness(.7)" }, { transform: "scale(1.24)", filter: "brightness(1.05)" }], { duration: 2700, delay: 850, easing: "cubic-bezier(.2,.6,.3,1)" });
      fx(hint, [{ opacity: 0 }, { opacity: 0.75 }], { duration: 400, delay: 700 });
    }
    Promise.race([Promise.all([wait(reduce ? 350 : 1800), ready]), wait(3500)]).then(exit);
  }
  Promise.all([L, R, wall].map(function (i) { return i.decode ? i.decode().catch(function () {}) : 0; })).then(play);
  wait(8000).then(exit); // rete di sicurezza: l'intro non resta mai bloccata
})();
