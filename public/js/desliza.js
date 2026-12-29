/* Destaque que desliza: ao trocar de opção num seletor, o fundo do escolhido dispara até o
   novo, estica no caminho, passa um pouco e assenta. A página só diz quais seletores:
   <script src="desliza.js" data-em=".visoes, .seg"></script>. Só anima quando há um único
   escolhido e ele muda pelo clique; o desenho fica por cima e some em meio segundo. */
(function () {
"use strict";
const em = document.currentScript.dataset.em;
const DUR = 520;
const FORA = 14;
const caixa = (e) => {
  const r = e.getBoundingClientRect();
  return { l: r.left, r: r.right, t: r.top, b: r.bottom };
};
const visual = (e) => {
  const s = getComputedStyle(e);
  return { cor: s.color, fundo: s.backgroundColor, imagem: s.backgroundImage, sombra: s.boxShadow, borda: s.borderBottomColor, raio: parseFloat(s.borderTopLeftRadius) || 0, linha: parseFloat(s.borderBottomWidth) || 0 };
};
const vazia = (cor) => cor === "transparent" || /[,/]\s*0\)$/.test(cor);
const botoes = (g) => [...g.querySelectorAll("button")].filter((b) => b.offsetWidth > 0);
const marcado = (b) => b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-selected") === "true" || /(^|\s)(on|active|ativo)(\s|$)/.test(b.className);
const unico = (bs) => {
  const m = bs.filter(marcado);
  return m.length === 1 ? m[0] : null;
};
let desfazer = null;
function copiar(b, cor, escolhido) {
  const s = getComputedStyle(b);
  const d = document.createElement("div");
  d.append(...[...b.childNodes].map((n) => n.cloneNode(true)));
  for (const p of ["font", "letterSpacing", "textTransform", "whiteSpace", "textAlign", "lineHeight", "padding", "gap", "alignItems", "justifyContent", "flexDirection"]) d.style[p] = s[p];
  if (/flex|grid/.test(s.display)) d.style.display = s.display.replace("inline-", "");
  else Object.assign(d.style, { display: "flex", alignItems: "center", justifyContent: s.textAlign === "left" ? "flex-start" : "center", whiteSpace: "pre" });
  Object.assign(d.style, { boxSizing: "border-box", border: `${s.borderTopWidth} solid transparent`, color: cor });
  const de = b.querySelectorAll("*");
  d.querySelectorAll("*").forEach((n, i) => {
    const c = getComputedStyle(de[i]);
    for (const p of ["font", "letterSpacing", "textTransform", "padding", "margin", "borderRadius", "opacity", "display", "width", "height", "minWidth", "boxSizing"]) n.style[p] = c[p];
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
  const x0 = Math.min(de.l, ...cs.map((c2) => c2.l)) - FORA;
  const x1 = Math.max(de.r, ...cs.map((c2) => c2.r)) + FORA;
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
  const aperta = risco ? 0 : alto * 0.12;
  const moldura = getComputedStyle(g);
  const preso = moldura.overflowX !== "visible";
  const raio = ativo.raio || (preso ? parseFloat(moldura.borderTopLeftRadius) || 0 : 0);
  const cx = caixa(g);
  const dentro = (x) => preso ? Math.max(cx.l + 1, Math.min(cx.r - 1, x)) : x;
  const estica = risco || preso ? 0 : 2;
  const c = (l, r, v) => `inset(${topo + v}px ${x1 - dentro(r)}px ${FORA + v}px ${dentro(l) - x0}px round ${risco ? 1 : Math.min(raio, alto / 2)}px)`;
  const dir = para.l > de.l;
  const op = { duration: DUR };
  const anims = [
    // a frente dispara e estica até o destino, a traseira alcança, passa um pouco e assenta
    cam.animate(
      [
        { clipPath: c(de.l, de.r, 0), easing: "cubic-bezier(.3,0,.2,1)" },
        { clipPath: dir ? c(de.l, para.r, aperta) : c(para.l, de.r, aperta), offset: 0.4, easing: "cubic-bezier(.5,0,.2,1)" },
        { clipPath: dir ? c(para.l + 9, para.r + 5, -estica) : c(para.l - 5, para.r - 9, -estica), offset: 0.76, easing: "ease-in-out" },
        { clipPath: c(para.l, para.r, 0) }
      ],
      op
    )
  ];
  if (!risco)
    bs.forEach((b, i) => {
      const d = copiar(b, ativo.cor, i === k);
      Object.assign(d.style, { position: "absolute", left: `${cs[i].l - x0}px`, top: `${cs[i].t - y0}px`, width: `${cs[i].r - cs[i].l}px`, height: `${cs[i].b - cs[i].t}px` });
      cam.append(d);
      if (i === k) anims.push(d.animate([{ transform: "none" }, { transform: "scale(.9)", offset: 0.4 }, { transform: "scale(1.12)", offset: 0.76 }, { transform: "none" }], { duration: DUR, easing: "ease-out" }));
    });
  const quieto = risco ? { borderBottomColor: "transparent" } : { backgroundColor: parado.fundo, backgroundImage: parado.imagem, boxShadow: parado.sombra, borderColor: parado.borda, color: parado.cor };
  for (const b of /* @__PURE__ */ new Set([bs[k], velho])) if (b.isConnected) anims.push(b.animate([quieto, quieto], op));
  document.body.append(cam);
  const fim = () => {
    if (desfazer !== fim) return;
    desfazer = null;
    clearTimeout(relogio);
    removeEventListener("scroll", fim, true);
    removeEventListener("resize", fim);
    anims.forEach((a) => a.cancel());
    cam.remove();
  };
  const relogio = setTimeout(fim, DUR - 10);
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
    const parado = visual(b);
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
