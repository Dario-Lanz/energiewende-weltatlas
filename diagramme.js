// Zeichnet Linien-, Flächen- und Säulendiagramme als SVG mit Ablesehilfe für Maus, Finger und Tastatur.
"use strict";

function achsenwerte(min, max, anzahl = 5) {
  const spanne = max - min || 1;
  const roh = spanne / anzahl;
  const basis = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 2.5, 5, 10].map((f) => f * basis).find((s) => s >= roh);
  const start = Math.floor(min / schritt) * schritt;
  const werte = [];
  for (let w = start; w < max + schritt * 0.999; w += schritt) werte.push(Number(w.toPrecision(12)));
  return werte;
}

function legende(reihen) {
  return el("ul", { class: "legende" }, reihen.map((r) => el("li", {}, el("i", { stil: { background: r.farbe } }), r.name)));
}

function zeigeHinweis(ereignis, titel, zeilen) {
  const kasten = document.getElementById("hinweis");
  fuelle(kasten, el("strong", { text: titel }), ...zeilen.map((z) => el("div", {}, z.farbe ? el("i", { stil: { background: z.farbe } }) : null, el("span", { text: z.name }), el("b", { text: z.wert }))));
  kasten.hidden = false;
  const breite = kasten.offsetWidth, hoehe = kasten.offsetHeight;
  kasten.style.left = `${Math.max(8, Math.min(ereignis.x + 14, innerWidth - breite - 8))}px`;
  kasten.style.top = `${Math.max(8, ereignis.y - hoehe - 14 < 8 ? ereignis.y + 18 : ereignis.y - hoehe - 14)}px`;
}

function versteckeHinweis() {
  document.getElementById("hinweis").hidden = true;
  document.querySelectorAll('.faden[visibility="visible"]').forEach((f) => f.setAttribute("visibility", "hidden"));
}

// Auf dem Handy meldet der Browser das Verlassen eines Diagramms nicht immer. Steht die Tastatur auf einem Diagramm, bleibt das Fenster, weil der Sprung zum Element selbst scrollt.
window.addEventListener("scroll", () => { const e = document.activeElement; if (!(e?.closest("svg") && e.matches(":focus-visible"))) versteckeHinweis(); }, { capture: true, passive: true });
window.addEventListener("wheel", versteckeHinweis, { passive: true });
window.addEventListener("pointerdown", versteckeHinweis, { capture: true });

/* art: "linie" | "stapel" | "saeulen". x: Liste der Beschriftungen, reihen: [{name, farbe, werte}] gleicher Länge. */
function diagramm(flaeche, { art, x, reihen, einheit: e, stellen = 1, hoehe = 300, xText = String, markenlinie, yMax }) {
  const breite = Math.max(280, flaeche.clientWidth || 600);
  const rand = { l: 48, r: 14, o: 22, u: 28 };
  const w = breite - rand.l - rand.r, h = hoehe - rand.o - rand.u;
  const gestapelt = art !== "linie";
  const summen = x.map((_, i) => reihen.reduce((s, r) => s + Math.max(0, r.werte[i] ?? 0), 0));
  const alle = gestapelt ? summen : reihen.flatMap((r) => r.werte.filter((v) => v !== null && v !== undefined));
  const tiefster = Math.min(0, ...reihen.flatMap((r) => r.werte.map((v) => v ?? 0)));
  const marken = achsenwerte(tiefster, yMax ?? Math.max(...alle, markenlinie?.wert ?? 0, 0.001), hoehe < 200 ? 3 : 5);
  const [unten, oben] = [marken[0], yMax ?? marken[marken.length - 1]];
  const band = w / x.length;
  const px = (i) => rand.l + (art === "saeulen" ? band * (i + 0.5) : x.length > 1 ? (w * i) / (x.length - 1) : w / 2);
  const py = (v) => rand.o + h - ((v - unten) / (oben - unten)) * h;
  const svg = el("svg", { viewBox: `0 0 ${breite} ${hoehe}`, width: breite, height: hoehe, role: "img", tabindex: "0",
    "aria-label": `${reihen.map((r) => r.name).join(", ")}, ${xText(x[0])} ${t("bis", "to")} ${xText(x[x.length - 1])}. ${t("Pfeiltasten zum Ablesen, Werte auch unter Tabelle.", "Use arrow keys to read values, also available as table.")}` });
  const achsenstellen = marken.some((m) => m % 1) ? (Math.abs(oben) < 1 ? 2 : 1) : 0;
  marken.filter((m) => m <= oben).forEach((m) => svg.append(
    el("line", { class: m === 0 ? "nulllinie" : "gitter", x1: rand.l, x2: breite - rand.r, y1: py(m), y2: py(m) }),
    el("text", { class: "achse", x: rand.l - 7, y: py(m) + 4, "text-anchor": "end", text: zahl(m, achsenstellen) })));
  svg.append(el("text", { class: "achse", x: 4, y: 11, text: e }));
  // Die letzte Beschriftung steht rechtsbündig und braucht deshalb anderthalb Textbreiten Abstand.
  const platz = Math.max(72, xText(x[0]).length * 10 + 8);
  const jede = Math.ceil(x.length / Math.max(2, Math.floor(w / platz)));
  x.forEach((wert, i) => { if ((x.length - 1 - i) % jede === 0) svg.append(el("text", { class: "achse", x: px(i), y: hoehe - 8, "text-anchor": art !== "saeulen" && i === x.length - 1 ? "end" : "middle", text: xText(wert) })); });
  if (art === "linie") zeichneLinien(svg, reihen, px, py);
  else if (art === "stapel") zeichneFlaechen(svg, reihen, x, px, py);
  else zeichneSaeulen(svg, reihen, x, px, py, band);
  if (markenlinie) svg.append(el("line", { class: "ziellinie", x1: rand.l, x2: breite - rand.r, y1: py(markenlinie.wert), y2: py(markenlinie.wert) }), el("text", { class: "achse", x: breite - rand.r, y: py(markenlinie.wert) - 5, "text-anchor": "end", text: markenlinie.text }));
  ablesehilfe(svg, { x, reihen, px, rand, h, breite, xText, e, stellen, summe: gestapelt && reihen.length > 1 && e !== "%" ? summen : null });
  fuelle(flaeche, ...(reihen.length > 1 ? [legende(reihen)] : []), svg);
}

function zeichneLinien(svg, reihen, px, py) {
  for (const r of reihen) {
    let pfad = "", offen = false, letzter = null;
    r.werte.forEach((v, i) => {
      if (v === null || v === undefined) { offen = false; return; }
      pfad += `${offen ? "L" : "M"}${px(i).toFixed(1)} ${py(v).toFixed(1)}`;
      offen = true; letzter = [i, v];
    });
    svg.append(el("path", { d: pfad, class: "linie", stil: { stroke: r.farbe } }));
    if (letzter) svg.append(el("circle", { cx: px(letzter[0]), cy: py(letzter[1]), r: 4, class: "endpunkt", stil: { fill: r.farbe } }));
  }
}

function zeichneFlaechen(svg, reihen, x, px, py) {
  const sockel = x.map(() => 0);
  for (const r of reihen) {
    const unterkante = sockel.map((s, i) => `${px(i).toFixed(1)} ${py(s).toFixed(1)}`).reverse();
    const oberkante = r.werte.map((v, i) => { sockel[i] += Math.max(0, v ?? 0); return `${px(i).toFixed(1)} ${py(sockel[i]).toFixed(1)}`; });
    svg.append(el("path", { d: `M${oberkante.join("L")}L${unterkante.join("L")}Z`, class: "flaeche", stil: { fill: r.farbe } }));
  }
}

function zeichneSaeulen(svg, reihen, x, px, py, band) {
  const dicke = Math.min(40, Math.max(1.5, band * 0.72));
  x.forEach((_, i) => {
    let sockel = 0;
    for (const r of reihen) {
      const v = r.werte[i];
      if (!v) continue;
      const [a, b] = v > 0 ? [sockel + v, sockel] : [0, v];
      svg.append(el("rect", { x: px(i) - dicke / 2, y: py(a), width: dicke, height: Math.max(1, py(b) - py(a) - (reihen.length > 1 ? 1 : 0)), rx: Math.min(3, dicke / 4), stil: { fill: r.farbe } }));
      if (v > 0) sockel += v;
    }
  });
}

function ablesehilfe(svg, { x, reihen, px, rand, h, breite, xText, e, stellen, summe }) {
  const faden = el("line", { class: "faden", y1: rand.o, y2: rand.o + h, visibility: "hidden" });
  svg.append(faden);
  let stelle = x.length - 1;
  const zeige = (i, ort) => {
    stelle = Math.max(0, Math.min(x.length - 1, i));
    faden.setAttribute("x1", px(stelle)); faden.setAttribute("x2", px(stelle)); faden.setAttribute("visibility", "visible");
    const zeilen = reihen.map((r) => ({ name: r.name, farbe: r.farbe, wert: r.werte[stelle] ?? null })).filter((z) => z.wert !== null || reihen.length < 6).reverse()
      .map((z) => ({ ...z, wert: z.wert === null ? keineDaten() :`${zahl(z.wert, stellen)} ${e}` }));
    if (summe) zeilen.push({ name: t("Summe", "Total"), wert: `${zahl(summe[stelle], stellen)} ${e}` });
    zeigeHinweis(ort, xText(x[stelle]), zeilen);
  };
  const ausZeiger = (ev) => {
    const k = svg.getBoundingClientRect(), ort = ((ev.clientX - k.left) / k.width) * breite;
    let naechste = 0;
    for (let i = 1; i < x.length; i += 1) if (Math.abs(px(i) - ort) < Math.abs(px(naechste) - ort)) naechste = i;
    zeige(naechste, { x: ev.clientX, y: ev.clientY });
  };
  svg.addEventListener("pointermove", ausZeiger);
  svg.addEventListener("pointerdown", ausZeiger);
  svg.addEventListener("pointerleave", versteckeHinweis);
  svg.addEventListener("blur", versteckeHinweis);
  svg.addEventListener("keydown", (ev) => {
    const schritt = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (!schritt) return;
    ev.preventDefault();
    const k = svg.getBoundingClientRect(), ziel = faden.getAttribute("visibility") === "hidden" ? stelle : stelle + schritt;
    zeige(ziel, { x: k.left + (px(Math.max(0, Math.min(x.length - 1, ziel))) / breite) * k.width, y: k.top + 60 });
  });
}

function minilinie(reihe) {
  const b = 120, h = 30, werte = reihe.map((p) => p[1]);
  const [min, max] = [Math.min(...werte), Math.max(...werte)];
  const punkt = (p, i) => `${((i / Math.max(1, reihe.length - 1)) * (b - 6) + 3).toFixed(1)} ${(h - 4 - ((p[1] - min) / (max - min || 1)) * (h - 8)).toFixed(1)}`;
  return el("svg", { viewBox: `0 0 ${b} ${h}`, class: "mini", "aria-hidden": "true" }, el("path", { d: `M${reihe.map(punkt).join("L")}`, class: "linie" }));
}

/* Waagerechte Balken als Liste: zeilen [{name, teile:[{wert, farbe}], text, ziel}] */
function balkenliste(zeilen, max) {
  const groesster = max ?? Math.max(...zeilen.map((z) => z.teile.reduce((s, teil) => s + Math.max(0, teil.wert ?? 0), 0)), 0.0001);
  return el("ol", { class: "balkenliste" }, zeilen.map((z) => el("li", { class: z.hervor ? "hervor" : null },
    z.ziel ? el("a", { href: z.ziel, text: z.name }) : el("span", { text: z.name }),
    el("div", { class: "balken" }, z.teile.filter((teil) => teil.wert > 0).map((teil) => el("i", { stil: { width: `${(Math.max(0, teil.wert ?? 0) / groesster) * 100}%`, background: teil.farbe } }))),
    el("b", { text: z.text }))));
}
