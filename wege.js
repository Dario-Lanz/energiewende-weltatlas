// Lösungswege je Land, Szenarien für Deutschland und die Welt sowie belegte Hebel.
"use strict";
const WEGE_JAHRE = 40;
const TEMPI = [[1, "var(--reihe-2)"], [2, "var(--reihe-1)"], [3, "var(--reihe-3)"]];
const JAHRE_FUER_TEMPO = 3;
const tempoName = (n) => ({ 1: t("Tempo wie zuletzt", "Recent pace"), 2: t("Doppeltes Tempo", "Twice the pace"), 3: t("Dreifaches Tempo", "Three times the pace") }[n]);

// Ausgangslage eines Landes: fossiler Strom und mittlerer jährlicher Zuwachs von Wind und Solar, in TWh.
function ausgangslage(mix) {
  const i = (mix?.jahre.length ?? 0) - 1;
  if (i < JAHRE_FUER_TEMPO) return null;
  const summe = (felder, n) => felder.reduce((s, q) => s + mix[q][n], 0), ws = ["wind", "solar"], alle = EWA.mix.map(([q]) => q);
  return { jahr: mix.jahre[i], fossil: summe(["kohle", "gas", "sonst_fossil"], i), strom: summe(alle, i), zuwachs: (summe(ws, i) - summe(ws, i - JAHRE_FUER_TEMPO)) / JAHRE_FUER_TEMPO };
}

/* Fossiler Strom Jahr für Jahr: Verbrauch wächst um nachfrage Prozent, Wind und Solar wachsen gleichmäßig weiter. */
function fossilerWeg(lage, tempo, nachfrage) {
  return Array.from({ length: WEGE_JAHRE + 1 }, (_, k) => Math.max(0, lage.fossil + lage.strom * ((1 + nachfrage / 100) ** k - 1) - lage.zuwachs * tempo * k));
}
function zieljahr(lage, tempo, nachfrage) {
  const k = fossilerWeg(lage, tempo, nachfrage).findIndex((w) => w === 0);
  return k < 0 ? null : lage.jahr + k;
}

function tempoKarte(iso, lage) {
  let nachfrage = 0;
  // Das Diagramm endet kurz nach dem letzten Zieljahr, sonst liefe es lange auf der Nulllinie.
  const ende = () => Math.min(WEGE_JAHRE, Math.max(10, ...TEMPI.map(([n]) => (zieljahr(lage, n, nachfrage) ?? lage.jahr + WEGE_JAHRE) - lage.jahr + 2)));
  const jahre = () => Array.from({ length: ende() + 1 }, (_, k) => lage.jahr + k), karten = el("div", { class: "kacheln", "aria-live": "polite" }), stellen = lage.fossil < 10 ? 2 : 0;
  const reihen = () => TEMPI.map(([n, f]) => ({ name: tempoName(n), farbe: f, werte: fossilerWeg(lage, n, nachfrage).slice(0, ende() + 1) }));
  const kasten = karteikarte({ id: "tempo", titel: t(`Wie schnell verschwinden Kohle und Gas aus dem Strom? ${landName(iso)}`, `How fast do coal and gas leave the power mix? ${landName(iso)}`), unter: t(`Strom aus Kohle, Gas und Öl in TWh, gerechnet ab ${lage.jahr}`, `Electricity from coal, gas and oil in TWh, calculated from ${lage.jahr}`), quellen: ["ember"], stand: lage.jahr,
    zeichne: (f) => {
      fuelle(karten, TEMPI.map(([n, fb]) => { const jahr = zieljahr(lage, n, nachfrage); return el("div", { class: "kachel fakt" }, el("span", {}, el("i", { class: "punkt", stil: { background: fb } }), tempoName(n)), el("strong", { text: jahr ?? t(`nach ${lage.jahr + WEGE_JAHRE}`, `after ${lage.jahr + WEGE_JAHRE}`) }), jahr === null ? null : el("span", { text: t("Dann wäre Strom aus Kohle, Gas und Öl rechnerisch ersetzt.", "By then, electricity from coal, gas and oil would be replaced on paper.") }), el("span", { text: t(`+${zahl(lage.zuwachs * n, lage.zuwachs < 1 ? 2 : 0)} TWh Wind und Sonne jedes Jahr`, `+${zahl(lage.zuwachs * n, lage.zuwachs < 1 ? 2 : 0)} TWh of wind and sun every year`) })); }));
      diagramm(f, { art: "linie", x: jahre(), reihen: reihen(), einheit: "TWh", stellen, hoehe: 300 });
    },
    tabelle: () => [[t("Jahr", "Year"), ...TEMPI.map(([n]) => `${tempoName(n)} (TWh)`)], jahre().map((j, i) => [j, ...reihen().map((r) => r.werte[i])])],
    notiz: t(`Einfache Rechnung: Wind und Sonne wachsen jedes Jahr gleich viel, Grundlage ist der Durchschnitt der letzten ${JAHRE_FUER_TEMPO} Jahre. Übrige Quellen bleiben gleich. Speicher, Netze und Wetter sind nicht gerechnet. Keine Prognose.`, `Simple calculation: wind and sun grow by the same amount every year, based on the average of the last ${JAHRE_FUER_TEMPO} years. Other sources stay the same. Storage, grids and weather are not modelled. Not a forecast.`) });
  const wert = el("output", { text: `${zahl(0)} %` });
  const regler = el("label", { class: "regler" }, el("span", {}, t("Stromverbrauch wächst jedes Jahr um", "Electricity use grows every year by"), " ", wert), el("input", { type: "range", id: "nachfrage", min: 0, max: 4, step: 0.5, value: 0, oninput: (e) => { nachfrage = Number(e.target.value); wert.textContent = `${zahl(nachfrage)} %`; kasten.neuZeichnen(); } }));
  return el("div", {}, karten, regler, kasten);
}

function szenarienDeutschland(w) {
  let weg = "B";
  const n = w.nep, i = () => n.wege.indexOf(weg);
  const zeile = (z) => el("li", {}, symbolBild(z.symbol, farbe(z.farbe)), el("div", {}, el("span", { text: t(z.de, z.en) }),
    el("div", { class: "vorher" }, el("i", { stil: { width: `${(z.heute / Math.max(...z.ziel)) * 100}%` } }), el("i", { stil: { width: `${(z.ziel[i()] / Math.max(...z.ziel)) * 100}%`, background: farbe(z.farbe) } }))),
    el("b", {}, `${zahl(z.heute, z.heute < 10 ? 1 : 0)} → ${zahl(z.ziel[i()], z.ziel[i()] < 100 ? 1 : 0)} ${t(z.einheit, z.einheit_en)}`, el("small", { text: `${zahl(z.ziel[i()] / z.heute, z.ziel[i()] / z.heute < 10 ? 1 : 0)}×` })));
  const kasten = karteikarte({ id: "szenarien", titel: t("Drei Wege für Deutschland bis 2045", "Three pathways for Germany to 2045"), unter: t(`Von ${n.heute} (grau) bis 2045 (farbig), laut Netzentwicklungsplan. Weg A braucht am wenigsten Strom, Weg C am meisten.`, `From ${n.heute} (grey) to 2045 (coloured), according to the grid development plan. Path A needs the least electricity, path C the most.`), quellen: ["nep"], stand: t("2. Entwurf 2026", "2nd draft 2026"),
    steuerung: umschalter(t("Weg", "Path"), n.wege.map((x) => [x, `${t("Weg", "Path")} ${x}`]), weg, (x) => { weg = x; kasten.neuZeichnen(); }),
    zeichne: (f) => fuelle(f, el("ul", { class: "wegliste" }, n.zeilen.map(zeile))),
    tabelle: () => [[t("Baustein", "Building block"), String(n.heute), ...n.wege.map((x) => `2045 ${x}`)], n.zeilen.map((z) => [`${t(z.de, z.en)} (${t(z.einheit, z.einheit_en)})`, z.heute, ...z.ziel])],
    notiz: t("Die vier Betreiber der großen Stromnetze planen mit diesen drei Wegen. Es sind Planungsannahmen, keine Vorhersagen.", "The four operators of the main power grids plan with these three pathways. They are planning assumptions, not predictions.") });
  return kasten;
}

function hebelKarten(hebel) {
  return el("div", { class: "raster" }, hebel.map((h) => el("section", { class: "karteikarte hebel" }, el("div", { class: "hebelkopf" }, symbolBild(h.symbol, farbe(h.farbe)), el("strong", { text: t(h.wert, h.wert_en) })), el("h3", { text: t(h.de, h.en) }), el("p", { text: t(h.text_de, h.text_en) }),
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: ${EWA.index.quellen[h.quelle].name.split(",")[0]}` }), quellenknopf(() => zeigeQuelle(t(h.de, h.en), `${t("Fundstelle", "Reference")}: ${h.stelle}`, [h.quelle], h.stand))))));
}

async function ansichtWege(ziel, isoText = "WLD") {
  const iso = Object.hasOwn(EWA.index.laender, isoText.toUpperCase()) ? isoText.toUpperCase() : "WLD";
  const [land, w] = await Promise.all([hole(`land/${iso}.json`), hole("wissen.json")]), lage = ausgangslage(land.mix);
  let inhalt = el("p", { class: "keinedaten", text: t("Für dieses Gebiet liegen zu wenige Stromdaten vor.", "There are too few electricity data for this area.") });
  if (lage && lage.fossil <= 0) inhalt = el("section", { class: "karteikarte" }, el("p", { text: t("Hier entsteht laut Daten kein Strom aus Kohle, Gas oder Öl.", "According to the data, no electricity is generated from coal, gas or oil here.") }));
  else if (lage?.zuwachs <= 0) inhalt = el("section", { class: "karteikarte" }, el("p", { text: t(`Strom aus Wind und Sonne ist hier in den letzten ${JAHRE_FUER_TEMPO} Jahren nicht gewachsen. Bei diesem Tempo bliebe der Strom aus Kohle, Gas und Öl.`, `Electricity from wind and sun has not grown here over the last ${JAHRE_FUER_TEMPO} years. At this pace, electricity from coal, gas and oil would remain.`) }));
  else if (lage) inhalt = tempoKarte(iso, lage);
  fuelle(ziel, el("div", { class: "landkopf" }, el("div", {}, el("h1", { text: t("Lösungen", "Solutions") }), el("p", { class: "vorspann", text: t("Was passiert, wenn es so weitergeht, und was, wenn es schneller geht? Land wählen und vergleichen.", "What happens if things continue as they are, and what if they speed up? Choose a country and compare.") })),
    auswahl(t("Land wählen", "Choose country"), laenderSortiert().map((i) => [i, landName(i)]), iso, (i) => { location.hash = `#/wege/${i}`; }, "wegeland")),
    inhalt, iso === "DEU" ? szenarienDeutschland(w) : null,
    el("h2", { text: t("Was die Welt laut Studien schaffen müsste und könnte", "What studies say the world would need to and could do") }), hebelKarten(w.hebel),
    el("p", {}, el("a", { class: "haupt", href: "#/fragen", text: t("Häufige Fragen: Flaute, Kosten, Vögel und mehr", "Common questions: lulls, costs, birds and more") })),
    berichteKarte(iso),
    el("p", {}, el("a", { class: "haupt", href: "#/ich", text: t("Was kann ich selbst tun?", "What can I do myself?") })));
}
