/* Destaque que desliza: ao trocar de opção num seletor, o fundo do escolhido viaja até o
   novo, com a frente saindo antes e a traseira vindo atrás. A página só diz quais seletores:
   <script src="desliza.js" data-em=".visoes, .seg"></script>. Só anima quando há um único
   escolhido e ele muda pelo clique; o desenho fica por cima e some no fim. */
(function () {
"use strict";
const em = document.currentScript.dataset.em;
const tempo = (dist) => Math.min(860, 380 + dist * 0.8);
const suave = (x) => {
  const v = Math.max(0, Math.min(1, x));
  return v < 0.5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2;
};
const FORA = 14;
const caixa = (e) => {
  const r = e.getBoundingClientRect();
  const t = getComputedStyle(e).transform;
  if (!t || t === "none") return { l: r.left, r: r.right, t: r.top, b: r.bottom };
  const m = new DOMMatrixReadOnly(t);
  const sx = Math.hypot(m.a, m.b) || 1;
  const sy = Math.hypot(m.c, m.d) || 1;
  const mx = (r.left + r.right) / 2;
  const my = (r.top + r.bottom) / 2;
  const w = r.width / sx / 2;
  const h = r.height / sy / 2;
  return { l: mx - w, r: mx + w, t: my - h, b: my + h };
};
const escala = (e) => e.offsetWidth ? e.getBoundingClientRect().width / e.offsetWidth : 1;
const zoomDe = (e) => e.currentCSSZoom ?? escala(e);
const visual = (e) => {
  const s = getComputedStyle(e);
  const z = zoomDe(e);
  return { cor: s.color, fundo: s.backgroundColor, imagem: s.backgroundImage, sombra: s.boxShadow, borda: s.borderBottomColor, raio: (parseFloat(s.borderTopLeftRadius) || 0) * z, linha: (parseFloat(s.borderBottomWidth) || 0) * z };
};
const vazia = (cor) => cor === "transparent" || /[,/]\s*0\)$/.test(cor);
const botoes = (g) => [...g.querySelectorAll("button")].filter((b) => b.offsetWidth > 0);
const marcado = (b) => b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-selected") === "true" || /(^|\s)(on|active|ativo)(\s|$)/.test(b.className);
const unico = (bs) => {
  const m = bs.filter(marcado);
  return m.length === 1 ? m[0] : null;
};
const FONTE = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "fontStretch", "fontKerning", "fontFeatureSettings", "fontVariationSettings", "fontOpticalSizing", "fontVariantNumeric", "fontVariantCaps"];
let desfazer = null;
function copiar(b, cor, escolhido) {
  const s = getComputedStyle(b);
  const d = document.createElement("div");
  d.append(...[...b.childNodes].map((n) => n.cloneNode(true)));
  for (const p of [...FONTE, "letterSpacing", "textTransform", "whiteSpace", "textAlign", "lineHeight", "padding", "gap", "alignItems", "justifyContent", "flexDirection"]) d.style[p] = s[p];
  if (/flex|grid/.test(s.display)) d.style.display = s.display.replace("inline-", "");
  else Object.assign(d.style, { display: "flex", alignItems: "center", justifyContent: s.textAlign === "left" ? "flex-start" : "center", whiteSpace: "pre" });
  Object.assign(d.style, { boxSizing: "border-box", border: `${s.borderTopWidth} solid transparent`, color: cor });
  const de = b.querySelectorAll("*");
  d.querySelectorAll("*").forEach((n, i) => {
    const c = getComputedStyle(de[i]);
    for (const p of [...FONTE, "letterSpacing", "textTransform", "padding", "margin", "borderRadius", "opacity", "display", "width", "height", "minWidth", "boxSizing"]) n.style[p] = c[p];
    n.style.color = escolhido ? c.color : "inherit";
    if (escolhido) n.style.background = c.backgroundColor;
  });
  return d;
}
function animar(g, bs, k, de, ativo, parado, velho) {
  const cs = bs.map(caixa);
  const para = cs[k];
  const risco = vazia(ativo.fundo) && ativo.imagem === "none";
  if (risco && (!ativo.linha || vazia(ativo.borda))) return;
  if (Math.abs(de.t - para.t) > 3) return;
  const x0 = Math.min(de.l, ...cs.map((c) => c.l)) - FORA;
  const x1 = Math.max(de.r, ...cs.map((c) => c.r)) + FORA;
  const y0 = para.t - FORA;
  const y1 = para.b + FORA;
  const cam = document.createElement("div");
  cam.setAttribute("aria-hidden", "true");
  cam.className = "desliza-camada";
  cam.style.cssText = `position:fixed;z-index:2147483000;pointer-events:none;left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px`;
  if (risco) cam.style.backgroundColor = ativo.borda;
  else {
    cam.style.backgroundColor = ativo.fundo;
    cam.style.backgroundImage = ativo.imagem;
  }
  const alto = para.b - para.t;
  const topo = risco ? FORA + alto - ativo.linha : FORA;
  const moldura = getComputedStyle(g);
  const preso = moldura.overflowX !== "visible";
  const raio = ativo.raio || (preso ? parseFloat(moldura.borderTopLeftRadius) || 0 : 0);
  const cx = caixa(g);
  const dentro = (x) => preso ? Math.max(cx.l + 1, Math.min(cx.r - 1, x)) : x;
  const dir = para.l > de.l;
  const dist = Math.abs(para.l - de.l);
  const total = tempo(dist);
  const estica = Math.min(dist * 0.45, 64);
  const desenhar = (p) => {
    const frente = suave(p / 0.86);
    const tras = suave((p - 0.14) / 0.86);
    let l = de.l + (para.l - de.l) * (dir ? tras : frente);
    let d = de.r + (para.r - de.r) * (dir ? frente : tras);
    const natural = de.r - de.l + (para.r - para.l - (de.r - de.l)) * frente;
    const sobra = d - l - natural - estica;
    if (sobra > 0) {
      l += sobra / 2;
      d -= sobra / 2;
    }
    cam.style.clipPath = `inset(${topo}px ${x1 - dentro(d)}px ${FORA}px ${dentro(l) - x0}px round ${risco ? 1 : Math.min(raio, alto / 2)}px)`;
  };
  desenhar(0);
  if (!risco)
    bs.forEach((b, i) => {
      const d = copiar(b, ativo.cor, i === k);
      const z = zoomDe(b);
      Object.assign(d.style, { zoom: String(z), position: "absolute", left: `${(cs[i].l - x0) / z}px`, top: `${(cs[i].t - y0) / z}px`, width: `${(cs[i].r - cs[i].l) / z}px`, height: `${(cs[i].b - cs[i].t) / z}px` });
      cam.append(d);
    });
  const anims = [];
  const quieto = risco ? { borderBottomColor: "transparent", transform: "none" } : { backgroundColor: parado.fundo, backgroundImage: parado.imagem, boxShadow: parado.sombra, borderColor: parado.borda, color: parado.cor, transform: "none" };
  for (const b of /* @__PURE__ */ new Set([bs[k], velho])) if (b.isConnected) anims.push(b.animate([quieto, quieto], { duration: 1e6 }));
  document.body.append(cam);
  const fim = () => {
    if (desfazer !== fim) return;
    desfazer = null;
    cancelAnimationFrame(quadro);
    removeEventListener("scroll", fim, true);
    removeEventListener("resize", fim);
    anims.forEach((a) => a.cancel());
    cam.remove();
  };
  let andou = 0;
  let antes = 0;
  let quadro = requestAnimationFrame(function passo(t) {
    andou += antes ? Math.min(t - antes, 24) : 0;
    antes = t;
    if (andou >= total || !g.isConnected) return fim();
    desenhar(andou / total);
    quadro = requestAnimationFrame(passo);
  });
  desfazer = fim;
  addEventListener("scroll", fim, true);
  addEventListener("resize", fim);
}
function ligarDesliza(seletor) {
  const aoClicar = (ev) => {
    const b = ev.target?.closest?.("button");
    const g = b?.closest(seletor);
    if (!b || !g || g.hasAttribute("data-multi") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    desfazer?.();
    const bs = botoes(g);
    const antes = unico(bs);
    const k = bs.indexOf(b);
    if (!antes || antes === b || k < 0) return;
    const j = bs.indexOf(antes);
    const qual = [...document.querySelectorAll(seletor)].indexOf(g);
    const de = caixa(antes);
    const ativo = visual(antes);
    const neutro = bs.find((x) => x !== b && x !== antes && !x.matches(":hover, :active, :focus-visible"));
    const parado = visual(neutro ?? b);
    const ate = performance.now() + 500;
    const olhar = () => {
      const g2 = document.querySelectorAll(seletor)[qual];
      const novos = g2 ? botoes(g2) : [];
      if (novos.length === bs.length && unico(novos) === novos[k]) return animar(g2, novos, k, de, ativo, parado, novos[j]);
      if (performance.now() < ate) requestAnimationFrame(olhar);
    };
    queueMicrotask(olhar);
  };
  document.addEventListener("click", aoClicar, true);
  return () => {
    document.removeEventListener("click", aoClicar, true);
    desfazer?.();
  };
}
ligarDesliza(em);
})();
