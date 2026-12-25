// Weltkarte in flächentreuer Equal-Earth-Projektion mit wählbarer Kennzahl und Jahresregler.
"use strict";
const KARTE = { b: 1000, h: 490, stufen: 6, kleinPx: 7 };

function projiziere([laenge, breite]) {
  const m = Math.sqrt(3) / 2, l = (laenge * Math.PI) / 180, p = Math.asin(m * Math.sin((breite * Math.PI) / 180));
  const p2 = p * p, p6 = p2 ** 3;
  const x = (l * Math.cos(p)) / (m * (1.340264 + 3 * -0.081106 * p2 + p6 * (7 * 0.000893 + 9 * 0.003796 * p2)));
  const y = p * (1.340264 - 0.081106 * p2 + p6 * (0.000893 + 0.003796 * p2));
  return [KARTE.b / 2 + x * 182, KARTE.h / 2 + 12 - y * 182];
}

// Klassengrenzen: feste Schritte bei Prozentwerten, sonst Quantile des letzten Jahres mit gerundeten Grenzen.
function klassengrenzen(k, jahre) {
  if (k.einheit === "%") return [10, 25, 50, 75, 90];
  const letztes = jahre[juengstesVollesJahr(jahre)];
  const werte = Object.entries(letztes).filter(([i]) => !istAggregat(i)).map(([, v]) => v).sort((a, b) => a - b);
  const runde = (v) => (v === 0 ? 0 : Number(v.toPrecision(v >= 100 ? 2 : 1)));
  return [...new Set([1, 2, 3, 4, 5].map((q) => runde(werte[Math.floor((q / KARTE.stufen) * werte.length)])))];
}

const klasse = (wert, grenzen) => grenzen.filter((g) => wert >= g).length;

async function ansichtKarte(ziel, id = "ee_anteil", jahrText) {
  const k = kennzahl(id) ?? EWA.index.kennzahlen[0];
  const [geo, jahre] = await Promise.all([hole("geo.json"), hole(`karte/${k.id}.json`)]);
  const liste = Object.keys(jahre).map(Number);
  let jahr = liste.includes(Number(jahrText)) ? Number(jahrText) : juengstesVollesJahr(jahre);
  const grenzen = klassengrenzen(k, jahre);
  const flaechen = new Map(), auswahlfeld = el("div", { class: "werkfeld", "aria-live": "polite" });
  let gewaehlt = null;
  const zeigeAuswahl = () => {
    if (!gewaehlt) return fuelle(auswahlfeld, el("span", { class: "notiz", text: t("Land antippen, um den Wert zu sehen.", "Tap a country to see its value.") }));
    const wert = jahre[jahr][gewaehlt];
    return fuelle(auswahlfeld, el("strong", { text: landName(gewaehlt) }), el("span", { text: `${kName(k)}, ${jahr}: ${wert === undefined ? keineDaten() : wertText(wert, k)}` }), el("a", { href: `#/${gewaehlt}`, text: t("Land ansehen", "View country") }));
  };
  const waehle = (iso) => { gewaehlt = iso; auswahlfeld.setAttribute("aria-live", "polite"); zeigeAuswahl(); };
  const svg = el("svg", { viewBox: `0 0 ${KARTE.b} ${KARTE.h}`, class: "weltkarte", role: "group", "aria-label": `${t("Weltkarte", "World map")}: ${kName(k)}` },
    el("defs", {}, el("pattern", { id: "leer", width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, el("rect", { width: 6, height: 6, class: "leergrund" }), el("line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "leerstrich" }))));
  for (const f of geo.formen) flaechen.set(f.i, zeichneLand(svg, f, () => jahre[jahr][f.i], k, () => jahr, waehle));
  const rahmen = el("div", { class: "kartenrahmen" }, svg);
  const zoom = zoombar(rahmen, svg);
  const titel = el("output", { class: "jahr", for: "jahr" });
  const zaehler = el("span", { class: "notiz" });
  const male = () => {
    titel.textContent = jahr;
    // Beim Ziehen am Jahresregler soll die Vorlesehilfe nicht jeden Schritt ansagen.
    auswahlfeld.setAttribute("aria-live", "off");
    zeigeAuswahl();
    let mitDaten = 0;
    for (const [iso, knoten] of flaechen) {
      const wert = jahre[jahr][iso];
      if (wert !== undefined) mitDaten += 1;
      for (const n of knoten) n.style.fill = wert === undefined ? "url(#leer)" : `var(--stufe-${klasse(wert, grenzen)})`;
    }
    const welt = jahre[jahr].WLD;
    const juengstes = jahr === juengstesVollesJahr(jahre) && jahr < liste.at(-1) ? t(` ${jahr} ist das jüngste Jahr, für das die meisten Länder Daten haben.`, ` ${jahr} is the latest year with data for most countries.`) : "";
    zaehler.textContent = `${t("Länder mit Daten", "Countries with data")}: ${mitDaten}. ${welt === undefined ? "" : `${t("Welt", "World")}: ${wertText(welt, k)}.`}${juengstes}`;
  };
  const regler = el("input", { type: "range", id: "jahr", min: liste[0], max: liste.at(-1), step: 1, value: jahr, "aria-label": t("Jahr", "Year"),
    oninput: (e) => { jahr = Number(e.target.value); male(); }, onchange: () => history.replaceState(history.state, "", `#/karte/${k.id}/${jahr}`) });
  fuelle(ziel, 
    el("h1", { text: t("Weltkarte", "World map") }), kartenwahl("laender"), el("p", { class: "vorspann", text: kInfo(k) }),
    el("div", { class: "steuerleiste" }, gruppierteKennzahlen(k.id, (neu) => { location.hash = `#/karte/${neu}`; }), el("div", { class: "regler" }, titel, regler)),
    el("section", { class: "karteikarte" }, zoom.leiste, rahmen, auswahlfeld, zoom.hinweis, kartenlegende(grenzen, k), zaehler,
      el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: ${quellenVon(k).map((q) => EWA.index.quellen[q].name).join(", ")}` }),
        el("a", { href: `#/rangliste/${k.id}`, text: t("Als Rangliste", "As ranking") }),
        quellenknopf(() => zeigeQuelle(kName(k), kInfo(k), quellenVon(k), jahr)))),
    el("p", { class: "notiz", text: t("Grenzen nach Natural Earth. Die Darstellung ist keine Aussage zu strittigen Grenzen.", "Borders from Natural Earth. The depiction makes no statement on disputed borders.") }));
  male();
}

function zeichneLand(svg, form, wert, k, jahr, waehle) {
  const punkte = form.r.map((ring) => ring.map(projiziere));
  const alle = punkte.flat();
  const bekannt = Boolean(EWA.index.laender[form.i]);
  const knoten = [el("path", { d: punkte.map((r) => `M${r.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}Z`).join(""), class: "land" })];
  const spanne = alle.length ? Math.max(Math.max(...alle.map((p) => p[0])) - Math.min(...alle.map((p) => p[0])), Math.max(...alle.map((p) => p[1])) - Math.min(...alle.map((p) => p[1]))) : 0;
  if (spanne < KARTE.kleinPx && bekannt) {
    const [cx, cy] = projiziere(form.m);
    knoten.push(el("circle", { cx, cy, r: 3.5, class: "land klein" }));
  }
  const gruppe = el("g", bekannt ? { tabindex: "0", role: "link", "data-iso": form.i, "aria-label": landName(form.i) } : {}, knoten);
  const hinweis = (ort) => { const v = wert(); zeigeHinweis(ort, bekannt ? landName(form.i) : t("Gebiet ohne eigene Daten", "Area without separate data"), [{ name: `${kName(k)}, ${jahr()}`, wert: v === undefined ? keineDaten() :wertText(v, k) }]); };
  gruppe.addEventListener("pointermove", (e) => hinweis({ x: e.clientX, y: e.clientY }));
  gruppe.addEventListener("pointerleave", versteckeHinweis);
  if (bekannt) {
    const oeffne = () => { versteckeHinweis(); location.hash = `#/${form.i}`; };
    // Antippen wählt nur aus, der Verweis unter der Karte öffnet die Seite. Mit der Tastatur steht der Wert schon beim Ansteuern da.
    // Vorlesehilfen lösen den Verweis als Klick ohne Zeiger aus, dann öffnet er wie angesagt die Seite.
    gruppe.addEventListener("click", (e) => { if (e.detail === 0) oeffne(); else waehle(form.i); });
    gruppe.addEventListener("keydown", (e) => { if (e.key === "Enter") oeffne(); });
    gruppe.addEventListener("focus", () => { const r = gruppe.getBoundingClientRect(); if (gruppe.matches(":focus-visible")) hinweis({ x: r.right, y: r.top }); });
    gruppe.addEventListener("blur", versteckeHinweis);
  }
  svg.append(gruppe);
  return knoten;
}

function kartenlegende(grenzen, k) {
  const g = (v) => zahl(v, v % 1 ? Math.min(3, String(v).split(".")[1]?.length ?? 0) : 0);
  const namen = [`< ${g(grenzen[0])}`, ...grenzen.slice(1).map((v, i) => `${g(grenzen[i])}–${g(v)}`), `≥ ${g(grenzen.at(-1))}`];
  return el("ul", { class: "legende stufen" }, namen.map((n, i) => el("li", {}, el("i", { stil: { background: `var(--stufe-${i})` } }), n)),
    el("li", {}, el("i", { class: "leer" }), keineDaten()), el("li", { text: `(${einheit(k)})` }));
}

// Umschalter zwischen eingefärbten Ländern, einzelnen Kraftwerken und dem Stromhandel.
const kartenwahl = (aktiv) => umschalter(t("Darstellung", "Display"), [["laender", t("Länder", "Countries")], ["kraftwerke", t("Kraftwerke", "Power plants")], ["handel", t("Stromhandel", "Electricity trade")]], aktiv, (w) => { location.hash = w === "laender" ? "#/karte" : `#/${w}`; });
