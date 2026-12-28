// Animazione "copertina che si apre" tra lo scaffale e la scheda del libro.
//
// Apertura: la copertina del libro (una copia della card sullo scaffale) si
// apre come un libro vero, ruotando sul bordo sinistro, mentre la scheda
// cresce dalla posizione della card fino a tutto schermo.
// Chiusura: il contrario. La scheda si stringe sulla card del libro e la
// copertina si richiude sopra.
//
// Usa la Web Animations API (element.animate): niente librerie esterne.

export const OPEN_MS = 920;
export const CLOSE_MS = 360;
const EASE_OPEN = "cubic-bezier(.2,.75,.25,1)";
const EASE_CLOSE = "cubic-bezier(.55,0,.25,1)";
const BACKDROP_ON = { backgroundColor: "rgba(8, 5, 3, 0.7)", backdropFilter: "blur(6px)" };
const BACKDROP_OFF = { backgroundColor: "rgba(8, 5, 3, 0)", backdropFilter: "blur(0px)" };

export function reduceMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

// La card del libro sullo scaffale (null se non esiste, es. libro nuovo).
export function findCard(id) {
  if (!id) return null;
  const sel = window.CSS?.escape ? CSS.escape(id) : String(id).replace(/"/g, '\\"');
  return document.querySelector(`.books-row > .book[data-book-id="${sel}"]`);
}

// Posizione della card a schermo, solo se è almeno in parte visibile.
export function cardRect(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  if (r.bottom < 0 || r.top > window.innerHeight) return null;
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

// Geometria della scheda: la parte visibile a schermo è quella che si
// "aggancia" alla card (la scheda può essere più lunga dello schermo).
function geometry(modal) {
  const m = modal.getBoundingClientRect();
  const visTop = Math.max(m.top, 0);
  const visBottom = Math.min(m.bottom, window.innerHeight);
  const visH = Math.max(visBottom - visTop, 1);
  const r = parseFloat(getComputedStyle(modal).borderTopLeftRadius);
  const radius = Number.isFinite(r) ? r : 0;
  return { m, visTop, visBottom, visH, radius };
}

function cardRadius(card) {
  // Raggio della card sullo scaffale (vedi .book in index.css).
  return 10;
}

// Trasformazione che rimpicciolisce la scheda sulla card.
function collapsed(g, card) {
  const sx = card.width / g.m.width;
  const sy = card.height / g.visH;
  const tx = card.left - g.m.left;
  const ty = card.top - g.m.top - sy * (g.visTop - g.m.top);
  const r = cardRadius(card);
  return {
    transform: `translate(${tx}px, ${ty}px) scale(${sx}, ${sy})`,
    clipPath: clip(g, `${r / sx}px / ${r / sy}px`),
  };
}

function expanded(g) {
  return {
    transform: "translate(0px, 0px) scale(1, 1)",
    clipPath: clip(g, `${g.radius}px / ${g.radius}px`),
  };
}

// Ritaglia solo la parte visibile della scheda durante l'animazione.
function clip(g, round) {
  const top = g.visTop - g.m.top;
  const bottom = g.m.bottom - g.visBottom;
  return `inset(${top}px 0px ${bottom}px 0px round ${round})`;
}

// La copertina parte dalla card e si allarga fino alla parte visibile della scheda.
function coverExpanded(g, card) {
  const sx = g.m.width / card.width;
  const sy = g.visH / card.height;
  return `translate(${g.m.left - card.left}px, ${g.visTop - card.top}px) scale(${sx}, ${sy})`;
}

const COVER_CLOSED = { transform: "rotateY(0deg)", opacity: 1 };
const COVER_MID = { transform: "rotateY(-80deg)", opacity: 1 };
const COVER_OPEN = { transform: "rotateY(-115deg)", opacity: 0 };

// Rettangolo della card "sollevata" (ingrandita attorno al suo centro e tenuta
// dentro lo schermo): qui la copertina si apre in 3D prima dello zoom.
function liftedRect(card, k = 1.3) {
  const w = card.width * k;
  const h = card.height * k;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let left = card.left + card.width / 2 - w / 2;
  let top = card.top + card.height / 2 - h / 2;
  left = Math.min(Math.max(left, 12), vw - w - 12);
  // lascia spazio a sinistra per la copertina che si apre
  left = Math.max(left, Math.min(w * 0.6, vw - w - 12));
  top = Math.min(Math.max(top, 12), vh - h - 12);
  return { left, top, width: w, height: h };
}

// Trasformazione della copertina (posizionata sulla card) verso un altro rettangolo.
function toRect(card, r) {
  return `translate(${r.left - card.left}px, ${r.top - card.top}px) scale(${r.width / card.width}, ${r.height / card.height})`;
}

// Apertura con copertina, in due tempi:
//  1. il libro si solleva un po' e la copertina si apre davvero in 3D,
//     ruotando sul dorso (si vede l'interno della copertina);
//  2. la pagina sotto si allarga fino a tutto schermo.
export function animateOpen({ backdrop, modal, wrap, card }) {
  const g = geometry(modal);
  const leaf = wrap.querySelector(".flip-leaf");
  const front = wrap.querySelector(".flip-leaf > .book");
  const shade = wrap.querySelector(".flip-shade");
  const inside = wrap.querySelector(".flip-inside");
  const HALF = 0.3; // momento in cui la copertina è a 90°
  const lift = liftedRect(card);
  const A = 0.42; // fine della fase "solleva e apri"
  const easeA = "cubic-bezier(.3,.7,.4,1)";
  const easeB = "cubic-bezier(.65,0,.25,1)";
  const vis = { left: g.m.left, top: g.visTop, width: g.m.width, height: g.visH };
  modal.style.transformOrigin = "0 0";
  const d = { duration: OPEN_MS };
  return [
    backdrop.animate([BACKDROP_OFF, { ...BACKDROP_ON, offset: 0.5 }, BACKDROP_ON], d),
    modal.animate(
      [
        { ...collapsed(g, card), easing: easeA },
        { ...collapsed(g, lift), offset: A, easing: easeB },
        expanded(g),
      ],
      d
    ),
    wrap.animate(
      [
        { transform: "translate(0px, 0px) scale(1, 1)", easing: easeA },
        { transform: toRect(card, lift), offset: A, easing: easeB },
        { transform: toRect(card, vis) },
      ],
      { ...d, fill: "forwards" }
    ),
    // La copertina ruota sul dorso fin quasi a "sdraiarsi" a sinistra.
    leaf.animate(
      [
        { transform: "rotateY(0deg)", easing: "cubic-bezier(.5,0,.3,1)" },
        { transform: "rotateY(-8deg)", offset: 0.08, easing: "cubic-bezier(.5,0,1,1)" },
        { transform: "rotateY(-90deg)", offset: HALF, easing: "cubic-bezier(0,0,.3,1)" },
        { transform: "rotateY(-168deg)", offset: 0.6 },
        { transform: "rotateY(-170deg)" },
      ],
      { ...d, fill: "forwards" }
    ),
    // La dissolvenza va sul contenitore: un'opacità sulla copertina
    // "appiattirebbe" il 3D.
    wrap.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0, offset: 0.85 }, { opacity: 0 }],
      { ...d, fill: "forwards" }
    ),
    // Ombreggiatura: la copertina si scurisce mentre si gira, poi a 90°
    // si passa all'interno della copertina (prima scuro, poi illuminato).
    shade.animate(
      [
        { opacity: 0 },
        { opacity: 0, offset: 0.1 },
        { opacity: 0.6, offset: HALF },
        { opacity: 0.6 },
      ],
      { ...d, fill: "forwards" }
    ),
    front.animate(
      [{ visibility: "visible" }, { visibility: "visible", offset: HALF }, { visibility: "hidden", offset: HALF }, { visibility: "hidden" }],
      { ...d, fill: "forwards" }
    ),
    shade.animate(
      [{ visibility: "visible" }, { visibility: "visible", offset: HALF }, { visibility: "hidden", offset: HALF }, { visibility: "hidden" }],
      { ...d, fill: "forwards" }
    ),
    inside.animate(
      [
        { visibility: "hidden", filter: "brightness(0.5)" },
        { visibility: "hidden", filter: "brightness(0.5)", offset: HALF },
        { visibility: "visible", filter: "brightness(0.5)", offset: HALF },
        { visibility: "visible", filter: "brightness(1)", offset: 0.6 },
        { visibility: "visible", filter: "brightness(1)" },
      ],
      { ...d, fill: "forwards" }
    ),
  ];
}

// Chiusura con copertina. Ritorna una Promise che si risolve a fine animazione.
export function animateClose({ backdrop, modal, wrap, card }) {
  const g = geometry(modal);
  const cover = wrap.querySelector(".book");
  modal.style.transformOrigin = "0 0";
  const opts = { duration: CLOSE_MS, easing: EASE_CLOSE, fill: "forwards" };
  backdrop.animate([BACKDROP_ON, BACKDROP_OFF], { duration: CLOSE_MS, easing: "ease-in", fill: "forwards" });
  modal.animate([expanded(g), collapsed(g, card)], opts);
  wrap.animate(
    [{ transform: coverExpanded(g, card) }, { transform: "translate(0px, 0px) scale(1, 1)" }],
    opts
  );
  const a = cover.animate(
    [COVER_OPEN, { ...COVER_MID, offset: 0.4 }, COVER_CLOSED],
    { duration: CLOSE_MS, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" }
  );
  return a.finished;
}

// Senza card di partenza (libro nuovo, riapertura dopo ricarica): dissolvenza rapida.
export function animateFadeIn({ backdrop, modal }) {
  return [
    backdrop.animate([BACKDROP_OFF, BACKDROP_ON], { duration: 220, easing: "ease-out" }),
    modal.animate(
      [{ opacity: 0, transform: "translateY(18px) scale(0.97)" }, { opacity: 1, transform: "none" }],
      { duration: 240, easing: EASE_OPEN }
    ),
  ];
}

export function animateFadeOut({ backdrop, modal }) {
  backdrop.animate([BACKDROP_ON, BACKDROP_OFF], { duration: 200, easing: "ease-in", fill: "forwards" });
  return modal
    .animate(
      [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(18px) scale(0.97)" }],
      { duration: 200, easing: EASE_CLOSE, fill: "forwards" }
    ).finished;
}

// Blocca lo scorrimento della libreria mentre un libro è aperto (anche su
// iPhone/Android, dove overflow:hidden da solo non basta).
let lockedY = null;
export function lockPageScroll() {
  if (lockedY !== null) return;
  lockedY = window.scrollY;
  document.body.style.top = `-${lockedY}px`;
  document.body.classList.add("libro-aperto");
}
export function unlockPageScroll() {
  if (lockedY === null) return;
  const y = lockedY;
  lockedY = null;
  document.body.classList.remove("libro-aperto");
  document.body.style.top = "";
  window.scrollTo(0, y);
}
