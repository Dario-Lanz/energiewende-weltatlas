// Kraftwerke ohne Kohle, Gas und Öl: Überblick je Land, Liste je Energieträger und die einzelne Anlage.
"use strict";
// Feldfolge einer Anlage in daten/anlagen/<Land>.json.
const AN = { name: 0, traeger: 1, mw: 2, baujahr: 3, laenge: 4, breite: 5, id: 6, quelle: 7 };
const ANLAGE_ART = {
  kern: ["Kernkraftwerk", "Nuclear plant"], bio_sonst: ["Bio- oder sonstige Anlage", "Bioenergy or other plant"],
  wasser: ["Wasserkraftwerk", "Hydro plant"], wind: ["Windanlage", "Wind plant"], solar: ["Solaranlage", "Solar plant"],
};
const WEITERE_ZEILEN = 100;

const leistungText = (mw) => (mw >= 10_000 ? `${zahl(mw / 1000, 1)}\u00a0GW` : `${zahl(mw, Number.isInteger(mw) || mw >= 100 ? 0 : 1)}\u00a0MW`);
// Ohne Namen, etwa bei kleinen Solaranlagen zum Schutz von Privatpersonen, beschreibt sich die Anlage selbst.
const anlagenName = (name, traeger, mw, baujahr) => name ?? [t(...ANLAGE_ART[traeger]), leistungText(mw), baujahr].filter(Boolean).join(", ");
const anlagenStand = (quelle, wriStand) => (quelle === "wri" ? wriStand : datumText(EWA.index.abruf));

// Sagt je nach Liste, was fehlen kann.
function lueckenText(quelle, wriStand) {
  const liste = quelle === "wri"
    ? t(`Liste des World Resources Institute, Stand ${wriStand}, nicht mehr gepflegt: Neuere Anlagen fehlen, inzwischen geschlossene können noch enthalten sein, ebenso einzelne Pumpspeicher.`, `List of the World Resources Institute, as of ${wriStand}, no longer maintained: newer plants are missing, plants closed since may still be included, as may some pumped storage plants.`)
    : t(`Liste von powerplantmatching, abgerufen am ${datumText(EWA.index.abruf)}: Sie führt mehrere Quellen zusammen, neue Anlagen können fehlen, stillgelegte noch und für dieses Jahr geplante schon enthalten sein. Pumpspeicher sind ausgenommen.`, `List from powerplantmatching, retrieved on ${datumText(EWA.index.abruf)}: it merges several sources, new plants may be missing, closed ones and plants planned for this year may be included. Pumped storage is excluded.`);
  return `${liste} ${t("Anlagen unter 1 MW, etwa Solardächer, sind nicht enthalten.", "Plants below 1 MW, such as solar roofs, are not included.")}`;
}

const anlagenFuss = (titel, quelle, wriStand, erklaerung, weitere = []) => el("div", { class: "kartenfuss" },
  el("span", { text: `${t("Quelle", "Source")}: ${[quelle, ...weitere].map((q) => EWA.index.quellen[q].name.split(",")[0]).join(", ")}` }),
  quellenknopf(() => zeigeQuelle(titel, erklaerung, [quelle, ...weitere], anlagenStand(quelle, wriStand))));

/* Karte auf der Länderseite: Anzahl und Leistung je Energieträger. */
function ohneFossilKarte(iso, eintraege, namen, wriStand) {
  const zeilen = Object.entries(eintraege).sort((a, b) => b[1].mw - a[1].mw);
  const quelle = zeilen[0][1].quelle, titel = t("Kraftwerke ohne Kohle, Gas und Öl", "Power plants without coal, gas and oil");
  return el("section", { class: "karteikarte", id: "ohnefossil" }, el("h2", { text: titel }),
    el("p", { text: t("In Klammern die Zahl der Anlagen, rechts ihre Leistung zusammen. Zum Hineinklicken.", "Number of plants in brackets, their combined capacity on the right. Click to go deeper.") }),
    balkenliste(zeilen.map(([q, e]) => ({ name: `${namen[q]} (${zahl(e.anzahl, 0)})`, ziel: `#/rechner/${iso}/${q}`, teile: [{ wert: e.mw, farbe: farbe(q) }], text: leistungText(e.mw) }))),
    el("p", { class: "notiz", text: lueckenText(quelle, wriStand) }),
    anlagenFuss(titel, quelle, wriStand, lueckenText(quelle, wriStand)));
}

// Namen enthalten geschützte Leerzeichen, getippt wird ein gewöhnliches.
const suchform = (text) => text.toLowerCase().replace(/\s+/g, " ");

function anlagenListe(iso, traeger, liste, eintrag, wriStand) {
  let suche = "", sichtbar = ERSTE_ZEILEN;
  const namen = new Map(liste.map((k) => [k, anlagenName(k[AN.name], traeger, k[AN.mw], k[AN.baujahr])]));
  const flaeche = el("div");
  const male = () => {
    const treffer = liste.filter((k) => suchform(namen.get(k)).includes(suche));
    const zeilen = treffer.slice(0, sichtbar).map((k) => ({ name: namen.get(k), ziel: `#/rechner/${iso}/${traeger}/${k[AN.id]}`, teile: [{ wert: k[AN.mw], farbe: farbe(traeger) }], text: leistungText(k[AN.mw]) }));
    const rest = treffer.length - zeilen.length;
    fuelle(flaeche, zeilen.length ? balkenliste(zeilen, liste[0][AN.mw]) : el("p", { class: "keinedaten", text: t("Kein Treffer", "No match") }),
      rest > 0 ? el("p", {}, el("button", { type: "button", class: "haupt", text: t(`Weitere ${zahl(Math.min(rest, WEITERE_ZEILEN), 0)} von ${zahl(rest, 0)} anzeigen`, `Show ${zahl(Math.min(rest, WEITERE_ZEILEN), 0)} more of ${zahl(rest, 0)}`), onclick: () => { const bisher = zeilen.length; sichtbar += WEITERE_ZEILEN; male(); flaeche.querySelectorAll(".balkenliste a")[bisher]?.focus(); } })) : null);
  };
  male();
  const klein = eintrag.klein;
  return el("section", { class: "karteikarte", id: "anlagen" },
    el("label", { class: "feld" }, el("span", { text: t("Kraftwerk suchen", "Search power plant") }), el("input", { type: "search", id: "anlagensuche", oninput: (e) => { suche = suchform(e.target.value).trim(); sichtbar = ERSTE_ZEILEN; male(); } })),
    liste.some((k) => k[AN.name] === null) ? el("p", { class: "notiz", id: "ohnenamen", text: t("Zum Schutz von Privatpersonen stehen viele Anlagen ohne Namen hier: in Deutschland alle Wind-, Solar- und Bioanlagen und viele Wasserkraftwerke, in anderen Ländern Solar- und Bioanlagen unter 10 MW. Suchen lassen sie sich nach Leistung und Baujahr, etwa „3 MW“.", "To protect private individuals, many plants are listed without a name: in Germany all wind, solar and bioenergy plants and many hydropower plants, elsewhere solar and bioenergy plants below 10 MW. They can be searched by capacity and year, for example “3 MW”.") }) : null,
    traeger === "bio_sonst" ? el("p", { class: "notiz", text: t("Manche Anlagen verbrennen neben Holz oder Abfall auch Kohle oder Gas. Sie können deshalb zusätzlich bei den fossilen Kraftwerken stehen.", "Some plants burn coal or gas as well as wood or waste. They may therefore also appear among the fossil power plants.") }) : null,
    flaeche,
    klein ? el("p", { id: "zusammengefasst", text: t(`Dazu kommen ${zahl(klein[0], 0)} Anlagen unter ${zahl(eintrag.ab, eintrag.ab % 1 ? 1 : 0)} MW mit zusammen ${leistungText(klein[1])}. Sie sind nicht einzeln aufgeführt.`, `There are also ${zahl(klein[0], 0)} plants below ${zahl(eintrag.ab, eintrag.ab % 1 ? 1 : 0)} MW with ${leistungText(klein[1])} in total. They are not listed individually.`) }) : null,
    el("p", { class: "notiz", text: lueckenText(eintrag.quelle, wriStand) }),
    anlagenFuss(t("Kraftwerke", "Power plants"), eintrag.quelle, wriStand, lueckenText(eintrag.quelle, wriStand)));
}

function anlagenEinzeln(werk, name, eintrag, iso, wriStand) {
  // In der Weltliste von 2021 stehen auch Reaktoren, die dauerhaft stillstehen. Für sie wäre eine Strommenge falsch.
  const ungewiss = werk[AN.traeger] === "kern" && werk[AN.quelle] === "wri";
  const mw = werk[AN.mw], stunden = ungewiss ? null : eintrag.stunden, gwh = stunden ? (mw * stunden) / 1000 : null;
  const woher = eintrag.weltwert ? t("weltweiter Wert, weil für das Land keiner vorliegt", "world value, as none is available for the country") : t(`Wert für ${landName(iso)}`, `value for ${landName(iso)}`);
  const kachel = (wert, text) => el("div", { class: "kachel fakt" }, el("strong", { text: wert }), el("span", { text }));
  const erklaerung = t("Geschätzter Strom = Leistung × Volllaststunden. Die Volllaststunden sind Jahreserzeugung geteilt durch installierte Leistung laut Ember, aus dem letzten Jahr mit beiden Werten. Die einzelne Anlage kann deutlich davon abweichen.", "Estimated electricity = capacity × full-load hours. Full-load hours are annual generation divided by installed capacity according to Ember, from the latest year with both. The individual plant can differ considerably.");
  return [
    el("div", { class: "kacheln" },
      kachel(leistungText(mw), t("Leistung", "capacity")),
      kachel(werk[AN.baujahr] ? String(werk[AN.baujahr]) : t("unbekannt", "unknown"), t("Baujahr laut Quelle", "year built according to the source")),
      kachel(gwh === null ? keineDaten() : stromText(gwh), stunden ? t(`Strom im Jahr, geschätzt mit ${zahl(stunden, 0)} Volllaststunden (${woher})`, `electricity per year, estimated with ${zahl(stunden, 0)} full-load hours (${woher})`) : ungewiss ? t("Strom im Jahr. Die Liste sagt nicht, ob dieser Reaktor noch läuft.", "electricity per year. The list does not say whether this reactor is still running.") : t("Strom im Jahr", "electricity per year"))),
    gwh === null ? null : haushaltsBild(gwh, t("könnte diese Anlage rechnerisch ein Jahr lang versorgen", "this plant could supply for a year, arithmetically")),
    el("p", {}, externerLink(`https://www.openstreetmap.org/?mlat=${werk[AN.breite]}&mlon=${werk[AN.laenge]}#map=13/${werk[AN.breite]}/${werk[AN.laenge]}`, t("Standort auf OpenStreetMap", "Location on OpenStreetMap"))),
    el("p", { class: "notiz", text: `${t("Der Standort ist auf rund einen Kilometer gerundet.", "The location is rounded to about one kilometre.")} ${lueckenText(werk[AN.quelle], wriStand)}` }),
    anlagenFuss(name, werk[AN.quelle], wriStand, erklaerung, ["ember", "destatis"])];
}

/* Liste oder einzelne Anlage. seite und pfad kommen vom Rechner, damit Pfad und Länderwahl gleich bleiben. */
async function ansichtAnlagen({ seite, pfad, iso, traeger, kennung, eintrag, name, wriStand }) {
  pfad.push([name, `#/rechner/${iso}/${traeger}`]);
  const liste = (await hole(`anlagen/${iso}.json`)).filter((k) => k[AN.traeger] === traeger), werk = liste.find((k) => String(k[AN.id]) === kennung);
  if (!werk) {
    return seite(`${name}: ${landName(iso)}`, t(`${zahl(eintrag.anzahl, 0)} Anlagen mit zusammen ${leistungText(eintrag.mw)}, die größten zuerst.`, `${zahl(eintrag.anzahl, 0)} plants with ${leistungText(eintrag.mw)} in total, largest first.`),
      anlagenListe(iso, traeger, liste, eintrag, wriStand));
  }
  const titel = anlagenName(werk[AN.name], traeger, werk[AN.mw], werk[AN.baujahr]);
  pfad.push([titel, ""]);
  return seite(titel, `${name}, ${landName(iso)}.`, ...anlagenEinzeln(werk, titel, eintrag, iso, wriStand));
}
