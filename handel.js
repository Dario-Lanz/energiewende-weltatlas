// Stromhandel: wer unterm Strich Strom einkauft und wer verkauft, und wie Strom zwischen Deutschland und den Nachbarn fließt.
"use strict";
// Darunter gelten Einfuhr und Ausfuhr als ausgeglichen.
const HANDEL_NEUTRAL_TWH = 0.05;
const HANDEL_GROESSTE = 10;
const HANDEL = { zeit: "jahr" };
const EINKAUF = "var(--reihe-2)", VERKAUF = "var(--reihe-1)", AUSGEGLICHEN = "var(--leer-2)";

const twhText = (twh) => stromText(Math.abs(twh) * 1000);
const ausgeglichen = (twh) => Math.abs(twh) < HANDEL_NEUTRAL_TWH;
const handelsFarbe = (twh) => (twh === undefined ? "url(#leer)" : ausgeglichen(twh) ? AUSGEGLICHEN : twh > 0 ? EINKAUF : VERKAUF);

// Ein einfacher Satz zu einem Land und Jahr. Positiv heißt: mehr eingeführt als ausgeführt.
function handelsSatz(iso, jahr, twh) {
  if (twh === undefined) return t(`Für ${landName(iso)} liegen keine Werte zum Stromhandel vor.`, `There are no electricity trade data for ${landName(iso)}.`);
  if (twh === 0) return t(`${landName(iso)}: Für ${jahr} ist kein Unterschied zwischen Einfuhr und Ausfuhr verzeichnet. Das kann heißen, dass kein Strom über die Grenze gehandelt wurde.`, `${landName(iso)}: no difference between imports and exports is recorded for ${jahr}. This can mean that no electricity was traded across the border.`);
  if (ausgeglichen(twh)) return t(`${landName(iso)}: ${jahr} hielten sich Einfuhr und Ausfuhr von Strom fast die Waage.`, `${landName(iso)}: in ${jahr}, electricity imports and exports were almost balanced.`);
  return twh > 0
    ? t(`${landName(iso)} hat ${jahr} unterm Strich Strom eingekauft: ${twhText(twh)} mehr eingeführt als ausgeführt.`, `${landName(iso)} was a net buyer of electricity in ${jahr}: ${twhText(twh)} more imported than exported.`)
    : t(`${landName(iso)} hat ${jahr} unterm Strich Strom verkauft: ${twhText(twh)} mehr ausgeführt als eingeführt.`, `${landName(iso)} was a net seller of electricity in ${jahr}: ${twhText(twh)} more exported than imported.`);
}

function handelsWeltkarte(geo, werte, jahr, gewaehlt) {
  return el("svg", { viewBox: `0 0 ${KARTE.b} ${KARTE.h}`, class: "weltkarte", role: "img", "aria-label": t(`Weltkarte: wer ${jahr} Strom einkaufte und wer verkaufte. Die Länder stehen auch in den Listen und in der Länderwahl.`, `World map: who bought and who sold electricity in ${jahr}. The countries are also in the lists and the country selection.`) },
    el("defs", {}, el("pattern", { id: "leer", width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, el("rect", { width: 6, height: 6, class: "leergrund" }), el("line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "leerstrich" }))),
    geo.formen.map((f) => {
      const bekannt = Boolean(EWA.index.laender[f.i]), wert = werte[f.i];
      const flaeche = el("path", { class: "land", "data-iso": bekannt ? f.i : null, d: f.r.map((ring) => `M${ring.map((o) => projiziere(o).map((n) => n.toFixed(1)).join(" ")).join("L")}Z`).join(""), stil: { fill: handelsFarbe(wert), ...(f.i === gewaehlt ? { stroke: "var(--text)", "stroke-width": "1.6" } : {}) } });
      if (bekannt) {
        const satz = wert === undefined ? keineDaten() : ausgeglichen(wert) ? t("ausgeglichen oder kein Handel", "balanced or no trade") : `${twhText(wert)} ${wert > 0 ? t("eingekauft", "bought") : t("verkauft", "sold")}`;
        flaeche.addEventListener("pointermove", (e) => zeigeHinweis({ x: e.clientX, y: e.clientY }, landName(f.i), [{ name: String(jahr), wert: satz }]));
        flaeche.addEventListener("pointerleave", versteckeHinweis);
        flaeche.addEventListener("click", () => { versteckeHinweis(); location.hash = `#/handel/${f.i}`; });
      }
      return flaeche;
    }));
}

function groessteKarte(id, titel, zeilen, jahr, farbton) {
  return karteikarte({ id, titel, unter: t(`Unterm Strich, ${jahr}. Zum Anklicken.`, `Net, ${jahr}. Click a country.`), quellen: ["ember"], stand: jahr,
    zeichne: (f) => fuelle(f, balkenliste(zeilen.map(([i, w]) => ({ name: landName(i), ziel: `#/handel/${i}`, teile: [{ wert: Math.abs(w), farbe: farbton }], text: twhText(w) })))),
    tabelle: () => [[t("Land", "Country"), "TWh"], zeilen.map(([i, w]) => [landName(i), Math.abs(w)])] });
}

// Satz, Bild und Verlauf zum gewählten Land.
function handelsLand(jahre, iso) {
  const reihe = Object.entries(jahre).filter(([, werte]) => werte[iso] !== undefined).map(([j, werte]) => [Number(j), werte[iso]]);
  const [jahr, twh] = letzterWert(reihe) ?? [];
  const verlauf = reihe.length < 2 ? null : karteikarte({ id: "handelsverlauf", titel: t(`Verlauf: ${landName(iso)}`, `Over the years: ${landName(iso)}`), unter: t("Einfuhr minus Ausfuhr in TWh. Balken nach oben: eingekauft. Balken nach unten: verkauft.", "Imports minus exports in TWh. Bars upwards: bought. Bars downwards: sold."), quellen: ["ember"], stand: jahr,
    zeichne: (f) => diagramm(f, { art: "saeulen", x: reihe.map((p) => p[0]), reihen: [{ name: t("Einfuhr minus Ausfuhr", "Imports minus exports"), farbe: "var(--reihe-4)", werte: reihe.map((p) => p[1]) }], einheit: "TWh", hoehe: 260 }),
    tabelle: () => [[t("Jahr", "Year"), "TWh"], reihe.map(([j, w]) => [String(j), w])] });
  return [el("section", { class: "karteikarte", id: "handelssatz" }, el("p", { class: "grosssatz", text: handelsSatz(iso, jahr, twh) }),
    twh === undefined || ausgeglichen(twh) ? null : haushaltsBild(Math.abs(twh) * 1000, t("verbrauchen so viel Strom in einem Jahr", "use this much electricity in a year"))), verlauf];
}

// Physikalische Flüsse an Deutschlands Grenzen. Werte in GWh.
function nachbarKarte(de) {
  const zeilen = () => de.nachbarn.map((n) => ({ iso: n.iso, hinaus: n[HANDEL.zeit][0], herein: n[HANDEL.zeit][1], saldo: n[HANDEL.zeit][0] - n[HANDEL.zeit][1] })).sort((a, b) => Math.abs(b.saldo) - Math.abs(a.saldo));
  const zeitText = () => (HANDEL.zeit === "tag"
    ? t(`Letzter vollständiger Tag: ${datumText(de.bis)}.`, `Latest complete day: ${datumText(de.bis)}.`)
    : t(`Zwölf Monate: ${datumText(de.von)} bis ${datumText(de.bis)}, ${de.tage} Tage mit vollständigen Daten.`, `Twelve months: ${datumText(de.von)} to ${datumText(de.bis)}, ${de.tage} days with complete data.`));
  const kasten = karteikarte({ id: "nachbarn", titel: t("Wer liefert wem? Deutschland und seine Nachbarn", "Who supplies whom? Germany and its neighbours"), quellen: ["smard_fluss"], stand: datumText(de.bis),
    steuerung: umschalter(t("Zeitraum", "Period"), [["tag", t("Letzter Tag", "Latest day")], ["jahr", t("12 Monate", "12 months")]], HANDEL.zeit, (z) => { HANDEL.zeit = z; kasten.neuZeichnen(); }),
    zeichne: (f) => {
      const netto = de[`netto_${HANDEL.zeit}`], deutschland = landName("DEU");
      fuelle(f, el("p", { class: "stand", text: zeitText() }),
        el("p", { class: "grosssatz", text: netto > 0 ? t(`Unterm Strich floss ${stromText(netto)} mehr Strom aus Deutschland hinaus als herein.`, `On balance, ${stromText(netto)} more electricity flowed out of Germany than in.`) : t(`Unterm Strich floss ${stromText(-netto)} mehr Strom nach Deutschland herein als hinaus.`, `On balance, ${stromText(-netto)} more electricity flowed into Germany than out.`) }),
        legende([{ name: t("Überschuss zum Nachbarn", "Net flow to the neighbour"), farbe: VERKAUF }, { name: t("Überschuss nach Deutschland", "Net flow into Germany"), farbe: EINKAUF }]),
        balkenliste(zeilen().map((z) => ({ name: z.saldo > 0 ? `${deutschland} → ${landName(z.iso)}` : `${landName(z.iso)} → ${deutschland}`, ziel: `#/handel/${z.iso}`, teile: [{ wert: Math.abs(z.saldo), farbe: z.saldo > 0 ? VERKAUF : EINKAUF }], text: stromText(Math.abs(z.saldo)) }))),
        haushaltsBild(Math.abs(netto), t("verbrauchen so viel Strom in einem Jahr, wie dieser Unterschied ausmacht", "use as much electricity in a year as this difference")),
        el("p", { class: "notiz", text: t("Weltkarte und Länderwerte gelten für ganze Kalenderjahre und stammen von Ember. Hier zählt ein anderer Zeitraum. Deshalb kann Deutschland in der Weltkarte Käufer und hier Verkäufer sein.", "World map and country figures cover full calendar years and come from Ember. A different period counts here. That is why Germany can be a buyer on the world map and a seller here.") }));
    },
    tabelle: () => [[t("Nachbarland", "Neighbour"), t("Von Deutschland dorthin (GWh)", "From Germany (GWh)"), t("Von dort nach Deutschland (GWh)", "To Germany (GWh)"), t("Unterschied (GWh)", "Difference (GWh)")], zeilen().map((z) => [landName(z.iso), z.hinaus, z.herein, Number(z.saldo.toFixed(1))])],
    notiz: t("Gemessene Flüsse an den Grenzen. Strom nimmt den Weg durch das Netz und fließt auch durch Länder hindurch, deshalb ist das nicht dasselbe wie gekaufter oder verkaufter Strom. Die Balken zeigen je Nachbar den Unterschied beider Richtungen, die Tabelle beide Richtungen einzeln.", "Measured flows at the borders. Electricity follows the grid and also passes through countries, so this is not the same as electricity bought or sold. The bars show the difference between both directions for each neighbour, the table shows each direction.") });
  return kasten;
}

async function ansichtHandel(ziel, isoText = "DEU") {
  const iso = Object.hasOwn(EWA.index.laender, isoText.toUpperCase()) ? isoText.toUpperCase() : "DEU";
  const [geo, handel] = await Promise.all([hole("geo.json"), hole("handel.json")]);
  const jahr = juengstesVollesJahr(handel.jahre), werte = handel.jahre[jahr];
  const sortiert = Object.entries(werte).filter(([, w]) => !ausgeglichen(w)).sort((a, b) => b[1] - a[1]);
  const kaeufer = sortiert.filter(([, w]) => w > 0).slice(0, HANDEL_GROESSTE), verkaeufer = sortiert.filter(([, w]) => w < 0).reverse().slice(0, HANDEL_GROESSTE);
  const laender = laenderSortiert().filter((i) => !istAggregat(i));
  const rahmen = el("div", { class: "kartenrahmen" }, handelsWeltkarte(geo, werte, jahr, iso));
  const legendenZeilen = [[EINKAUF, t("kauft unterm Strich ein", "net buyer")], [VERKAUF, t("verkauft unterm Strich", "net seller")], [AUSGEGLICHEN, t(`ausgeglichen oder kein Handel (Unterschied unter ${zahl(HANDEL_NEUTRAL_TWH * 1000, 0)} GWh)`, `balanced or no trade (difference below ${zahl(HANDEL_NEUTRAL_TWH * 1000, 0)} GWh)`)]];
  fuelle(ziel, el("h1", { text: t("Stromhandel", "Electricity trade") }), kartenwahl("handel"),
    el("p", { class: "vorspann", text: t("Welches Land kauft unterm Strich Strom ein, welches verkauft? Gezählt wird, was in einem Jahr eingeführt wurde, minus was ausgeführt wurde.", "Which countries are net buyers of electricity, which are net sellers? It counts what was imported in a year minus what was exported.") }),
    el("section", { class: "karteikarte" }, el("h2", { text: String(jahr) }), rahmen, el("p", { class: "notiz wischhinweis", text: t("Karte seitlich wischen.", "Swipe the map sideways.") }),
      el("ul", { class: "legende" }, legendenZeilen.map(([f, n]) => el("li", {}, el("i", { stil: { background: f } }), n)), el("li", {}, el("i", { class: "leer" }), keineDaten())),
      el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: Ember` }), quellenknopf(() => zeigeQuelle(t("Stromhandel der Länder", "Electricity trade by country"), t("Ember „Net imports“: Einfuhr minus Ausfuhr von Strom je Jahr.", "Ember “Net imports”: electricity imports minus exports per year."), ["ember", "naturalearth"], jahr)))),
    el("div", { class: "raster" }, groessteKarte("kaeufer", t(`Die ${HANDEL_GROESSTE} größten Käufer`, `The ${HANDEL_GROESSTE} largest buyers`), kaeufer, jahr, EINKAUF), groessteKarte("verkaeufer", t(`Die ${HANDEL_GROESSTE} größten Verkäufer`, `The ${HANDEL_GROESSTE} largest sellers`), verkaeufer, jahr, VERKAUF)),
    el("h2", { text: t("Ein Land ansehen", "Look at one country") }),
    auswahl(t("Land wählen", "Choose country"), laender.map((i) => [i, landName(i)]), iso, (i) => { location.hash = `#/handel/${i}`; }, "handelsland"),
    ...handelsLand(handel.jahre, iso),
    nachbarKarte(handel.deutschland),
    el("p", { class: "notiz", text: t("Grenzen nach Natural Earth. Die Darstellung ist keine Aussage zu strittigen Grenzen.", "Borders from Natural Earth. The depiction makes no statement on disputed borders.") }));
  requestAnimationFrame(() => { rahmen.scrollLeft = (rahmen.scrollWidth - rahmen.clientWidth) / 2; });
}
