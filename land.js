// Länderansicht: Überblick, Strommix, Ausbau, Emissionen, Rechner und Deutschland-Vertiefung.
"use strict";
const KACHELN = ["ee_anteil", "co2_intensitaet", "co2_pro_kopf", "zubau_ws", "strom_pro_kopf", "ee_endenergie"];
const VERGLEICHSJAHRE = 10;

function kachel(k, reihe) {
  const letzter = letzterWert(reihe);
  const kopf = el("span", { class: "kachelname", text: kName(k) });
  if (!letzter) return el("div", { class: "kachel leer" }, kopf, el("strong", { text: keineDaten() }));
  const frueher = wertImJahr(reihe, letzter[0] - VERGLEICHSJAHRE);
  let wandel = t("kein Vergleichswert", "no earlier value");
  if (frueher !== null) wandel = `${letzter[0] - VERGLEICHSJAHRE}: ${wertText(frueher, k)}`;
  return el("button", { type: "button", class: "kachel", onclick: () => zeigeQuelle(kName(k), kInfo(k), quellenVon(k), letzter[0]) },
    kopf, el("strong", { text: wertText(letzter[1], k) }),
    el("span", { class: "jahrangabe", text: `${letzter[0]} · ${wandel}` }),
    minilinie(reihe.filter((p) => p[0] >= 2000)));
}

function kurzfassung(iso, reihen) {
  const ee = letzterWert(reihen.ee_anteil), saetze = [];
  if (ee) {
    const frueher = wertImJahr(reihen.ee_anteil, ee[0] - VERGLEICHSJAHRE);
    saetze.push(t(`${ee[0]} kamen ${zahl(ee[1])} % des Stroms aus erneuerbaren Quellen${frueher === null ? "" : `, ${VERGLEICHSJAHRE} Jahre zuvor waren es ${zahl(frueher)} %`}.`,
      `In ${ee[0]}, ${zahl(ee[1])}% of electricity came from renewable sources${frueher === null ? "" : `, compared with ${zahl(frueher)}% ${VERGLEICHSJAHRE} years earlier`}.`));
  }
  const kopf = letzterWert(reihen.co2_pro_kopf), welt = EWA.index.letzte.WLD.co2_pro_kopf;
  if (kopf && iso !== "WLD") saetze.push(t(`Pro Kopf entstehen ${zahl(kopf[1])} t fossiles CO₂ im Jahr, im Weltmittel sind es ${zahl(welt[1])} t.`, `Fossil CO₂ emissions are ${zahl(kopf[1])} t per person and year, the world average is ${zahl(welt[1])} t.`));
  return saetze.join(" ") || t("Für dieses Gebiet liegen nur wenige Daten vor.", "Only few data are available for this area.");
}

function mixKarte(mix) {
  const jahre = mix.jahre;
  let modus = "%";
  const summen = jahre.map((_, i) => EWA.mix.reduce((s, [q]) => s + mix[q][i], 0));
  const reihen = () => EWA.mix.filter(([q]) => mix[q].some((v) => v > 0)).map(([q, de, en]) => ({ name: t(de, en), farbe: farbe(q), werte: mix[q].map((v, i) => (modus === "%" ? (v / summen[i]) * 100 : v)) }));
  let kasten;
  const zeichne = (f) => diagramm(f, { art: "stapel", x: jahre, reihen: reihen(), einheit: modus, stellen: summen.at(-1) < 10 && modus !== "%" ? 2 : 1, hoehe: 340, yMax: modus === "%" ? 100 : undefined });
  kasten = karteikarte({ id: "strommix", titel: t("Strommix", "Electricity mix"), unter: t("Woraus der Strom erzeugt wird", "How electricity is generated"), quellen: ["ember"], stand: jahre.at(-1), zeichne,
    steuerung: umschalter(t("Einheit", "Unit"), [["%", t("Anteil", "Share")], ["TWh", "TWh"]], modus, (m) => { modus = m; kasten.neuZeichnen(); }),
    tabelle: () => { const r = reihen(); return [[t("Jahr", "Year"), ...r.map((s) => `${s.name} (${modus})`)], jahre.map((j, i) => [j, ...r.map((s) => s.werte[i])])]; } });
  return kasten;
}

const leereKarte = (id, titel) => el("section", { class: "karteikarte ohnedaten", id }, el("h3", { text: titel }), el("p", { class: "keinedaten", text: keineDaten() }));

// Verlauf einer oder mehrerer Kennzahlen eines Landes auf gemeinsamer Jahresachse.
function verlaufKarte({ id, titel, unter, reihen, art = "linie", quellen, notiz, einheit: e, stellen = 1, ab = 2000 }) {
  const jahre = [...new Set(reihen.flatMap((r) => (r.punkte ?? []).map((p) => p[0])))].filter((j) => j >= ab).sort((a, b) => a - b);
  if (!jahre.length) return leereKarte(id, titel);
  const x = Array.from({ length: jahre.at(-1) - jahre[0] + 1 }, (_, i) => jahre[0] + i);
  const linien = reihen.filter((r) => r.punkte?.length).map((r) => { const m = new Map(r.punkte); return { name: r.name, farbe: r.farbe, werte: x.map((j) => m.get(j) ?? null) }; });
  return karteikarte({ id, titel, unter, quellen, notiz, stand: jahre.at(-1), zeichne: (f) => diagramm(f, { art, x, reihen: linien, einheit: e, stellen, hoehe: 270 }),
    tabelle: () => [[t("Jahr", "Year"), ...linien.map((r) => `${r.name} (${e})`)], x.map((j, i) => [j, ...linien.map((r) => r.werte[i])])] });
}

/* Rechner: Kohle- und Gasstrom ersetzen. Ersparnis = Strommenge x Anteil x (Intensität fossil minus Intensität Wind und Solar). */
function rechnerKarte(land) {
  const r = land.rechner, ws = r?.ei_ws ?? EWA.weltWindSolar;
  const traeger = [["kohle", t("Kohlestrom ersetzen", "Replace coal power"), r?.kohle_twh, r?.ei_kohle], ["gas", t("Gasstrom ersetzen", "Replace gas power"), r?.gas_twh, r?.ei_gas]].filter((z) => z[2] > 0 && z[3] > ws);
  if (!traeger.length || !r.strom_mt) return null;
  // Vorgewählt ist der Energieträger mit der größeren Strommenge, sonst bewegt sich das Ergebnis kaum.
  const groesster = traeger.reduce((a, b) => (b[2] > a[2] ? b : a))[0];
  const stand = { kohle: 0, gas: 0, [groesster]: 50 };
  const ergebnis = el("div", { class: "ergebnis", "aria-live": "polite" });
  const zubau = letzterWert(land.reihen.windsolar_anteil), vorjahr = land.mix ? land.mix.jahre.length - 1 : 0;
  const wachstum = land.mix && vorjahr > 0 ? land.mix.wind[vorjahr] + land.mix.solar[vorjahr] - land.mix.wind[vorjahr - 1] - land.mix.solar[vorjahr - 1] : 0;
  const rechne = () => {
    const strom = traeger.reduce((s, [q, , twh]) => s + twh * stand[q] / 100, 0);
    const erspart = traeger.reduce((s, [q, , twh, ei]) => s + (twh * stand[q] / 100) * (ei - ws) / 1000, 0);
    const ee = letzterWert(land.reihen.ee_anteil)?.[1] ?? 0;
    const neu = ee + strom / r.strom_twh * 100, stellen = Math.abs(neu - ee) < 1 ? 1 : 0;
    const zeile = (wert, text) => el("p", {}, el("strong", { text: wert }), el("span", { text }));
    fuelle(ergebnis, 
      zeile(co2Text(erspart * 1000), t(`weniger CO₂-Äquivalente im Jahr. Das sind ${zahl(erspart / r.strom_mt * 100, 0)} % der Emissionen der Stromerzeugung.`, `fewer CO₂ equivalents per year. That is ${zahl(erspart / r.strom_mt * 100, 0)}% of power sector emissions.`)),
      zeile(`${zahl(neu, stellen)} %`, t(`Erneuerbare am Strom statt ${zahl(ee, stellen)} %.`, `renewables in electricity instead of ${zahl(ee, stellen)}%.`)),
      zeile(`${zahl(strom, strom < 10 ? 2 : 0)} TWh`, t("zusätzlicher Wind- und Solarstrom wären nötig.", "of additional wind and solar power would be needed.") + (wachstum > 0 && strom > 0 ? t(` Das entspricht dem ${zahl(strom / wachstum, 1)}-Fachen des Zuwachses von ${zubau[0]}.`, ` That equals ${zahl(strom / wachstum, 1)} times the growth in ${zubau[0]}.`) : "")));
  };
  const regler = traeger.map(([q, name]) => {
    const wert = el("output", { text: `${stand[q]} %` });
    return el("label", { class: "regler" }, el("span", {}, name, " ", wert), el("input", { type: "range", min: 0, max: 100, step: 5, value: stand[q], "data-traeger": q, oninput: (e) => { stand[q] = Number(e.target.value); wert.textContent = `${stand[q]} %`; rechne(); } }));
  });
  rechne();
  return el("section", { class: "karteikarte rechner", id: "rechner" }, el("h3", { text: t("So ginge es besser: Wind und Solar statt Kohle und Gas", "How it could be better: wind and solar instead of coal and gas") }),
    el("p", { text: t(`Regler verschieben und sehen, was sich ändert. Grundlage ist der Strommix von ${r.jahr}.`, `Move the sliders to see what changes. Based on the electricity mix of ${r.jahr}.`) }),
    el("div", { class: "rechnerraster" }, el("div", {}, regler), ergebnis),
    el("p", { class: "notiz", text: t("Vereinfachte Jahresrechnung mit den CO₂-Intensitäten von Ember. Speicher, Netze, Wärmeauskopplung und zeitliche Verfügbarkeit sind nicht berücksichtigt. Keine Prognose.", "Simplified annual calculation using Ember's CO₂ intensities. Storage, grids, heat supply and timing are not considered. Not a forecast.") }),
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: Ember` }),
      quellenknopf(() => zeigeQuelle(t("Rechner", "Calculator"),
        t("Ersparnis = ersetzte Strommenge × (CO₂-Intensität des fossilen Stroms minus CO₂-Intensität von Wind und Solar).",
          "Saving = replaced electricity × (CO₂ intensity of fossil power minus CO₂ intensity of wind and solar)."),
        ["ember"], r.jahr))),
    el("p", {}, el("a", { class: "haupt", href: `#/rechner/${land.iso}`, text: t("Bis zum einzelnen Kraftwerk rechnen", "Calculate down to a single power plant") })));
}

async function ansichtLand(ziel, iso, abschnitt) {
  const [land, welt, de] = await Promise.all([hole(`land/${iso}.json`), hole("land/WLD.json"), iso === "DEU" ? hole("deutschland.json") : null]);
  EWA.weltWindSolar = welt.rechner.ei_ws;
  const r = land.reihen, wahl = auswahl(t("Land wählen", "Choose country"), laenderSortiert().map((i) => [i, landName(i)]), iso, (i) => { location.hash = `#/${i}`; }, "landwahl");
  const mitWelt = (id) => [{ name: landName(iso), farbe: "var(--reihe-1)", punkte: r[id] }, iso === "WLD" ? null : { name: t("Welt", "World"), farbe: "var(--reihe-2)", punkte: welt.reihen[id] }].filter(Boolean);
  const sprung = el("p", { class: "wegweiser sprungzeile" });
  fuelle(ziel, 
    el("div", { class: "landkopf" }, el("div", {}, el("h1", { text: landName(iso) }), el("p", { class: "vorspann", text: kurzfassung(iso, r) }),
      el("p", { class: "wegweiser" }, el("a", { href: `#/wege/${iso}`, text: t("Lösungen", "Solutions") }), istAggregat(iso) ? null : el("a", { href: `#/lage/${iso}`, text: t("Lagebild", "Briefing") }), el("a", { href: `#/studien/${iso}`, text: t("Berichte und Studien", "Reports and studies") }))), wahl), sprung,
    el("div", { class: "kacheln" }, KACHELN.map((id) => kachel(kennzahl(id), r[id]))),
    de ? zieleKarte(de) : null,
    el("div", { class: "raster" },
      land.mix?.jahre.length ? mixKarte(land.mix) : leereKarte("strommix", t("Strommix", "Electricity mix")),
      verlaufKarte({ id: "zubau", titel: t("Zubau Wind und Solar", "Wind and solar additions"), unter: t("Veränderung der installierten Leistung je Jahr", "Annual change in installed capacity"), art: "saeulen", einheit: "GW", stellen: 2, quellen: ["ember"], reihen: [{ name: t("Zubau", "Additions"), farbe: "var(--reihe-1)", punkte: r.zubau_ws }] })),
    de ? eegKarte(de.eeg) : null,
    el("div", { class: "raster" },
      verlaufKarte({ id: "leistung", titel: t("Installierte Leistung", "Installed capacity"), unter: t("Wind und Solar", "Wind and solar"), einheit: "GW", stellen: 2, quellen: ["ember"], reihen: [{ name: "Wind", farbe: farbe("wind"), punkte: r.wind_gw }, { name: "Solar", farbe: farbe("solar"), punkte: r.solar_gw }] }),
      verlaufKarte({ id: "emissionen", titel: t("CO₂ pro Kopf", "CO₂ per capita"), unter: t("Fossile Emissionen einschließlich Zement, nach Entstehungsort", "Fossil emissions including cement, by place of origin"), einheit: "t", quellen: ["gcb"], ab: 1990, reihen: mitWelt("co2_pro_kopf") }),
      verlaufKarte({ id: "emissionen-gesamt", titel: t("CO₂-Emissionen gesamt", "Total CO₂ emissions"), unter: t("Fossile Emissionen einschließlich Zement", "Fossil emissions including cement"), einheit: MIO_TONNEN(), quellen: ["gcb"], ab: 1990, reihen: [{ name: landName(iso), farbe: "var(--reihe-1)", punkte: r.co2_mt }] }),
      verlaufKarte({ id: "intensitaet", titel: t("CO₂ je Kilowattstunde Strom", "CO₂ per kilowatt-hour"), unter: t("Je tiefer, desto sauberer der Strom", "The lower, the cleaner the electricity"), einheit: "g", stellen: 0, quellen: ["ember"], reihen: mitWelt("co2_intensitaet") })),
    land.mix?.jahre.length ? hundertKarte(land.mix) : null,
    rechnerKarte(land),
    de ? deutschlandTeil(de) : null,
    berichteKarte(iso));
  // Übersicht der langen Seite: Es stehen nur Abschnitte darin, die es für dieses Land gibt.
  const abschnitte = [["ziele", t("Ziele 2030", "2030 targets")], ["strommix", t("Strommix", "Electricity mix")], ["eeg2027", "EEG 2027"], ["emissionen", "CO₂"], ["rechner", t("Rechner", "Calculator")], ["bundeslaender", t("Bundesländer", "Federal states")], ["berichte", t("Berichte", "Reports")]].filter(([id]) => ziel.querySelector(`#${id}:not(.ohnedaten)`));
  fuelle(sprung, el("span", { text: t("Auf dieser Seite:", "On this page:") }), abschnitte.map(([id, name]) => el("a", { href: `#/${iso}/${id}`, text: name, onclick: (e) => { e.preventDefault(); const ort = document.getElementById(id); ort.tabIndex = -1; ort.scrollIntoView(); ort.focus({ preventScroll: true }); } })));
  if (abschnitt) document.getElementById(abschnitt)?.scrollIntoView();
}

function zieleKarte(de) {
  const ee = EWA.index.letzte.DEU.ee_anteil;
  const stand = { ee_anteil: [ee[1], String(ee[0])], solar_gw: [de.ee.solar_gw, de.ee.stand], wind_land_gw: [de.ee.wind_land_gw, de.ee.stand], wind_see_gw: [de.ee.wind_see_gw, de.ee.stand] };
  const zeilen = de.ziele.map((z) => ({ ...z, ist: stand[z.id][0], datum: stand[z.id][1], anteil: (stand[z.id][0] / z.ziel) * 100 }));
  return el("section", { class: "karteikarte ziele", id: "ziele" }, el("h2", { text: t("Abstand zu den Zielen für 2030", "Distance to the 2030 targets") }),
    el("div", { class: "zielraster" }, zeilen.map((z) => el("div", {}, el("span", { text: t(z.name, z.name_en) }),
      el("strong", { text: `${z.id === "ee_anteil" ? `${t("rund", "about")} ${zahl(z.ist, 0)}` : zahl(z.ist)} ${t("von", "of")} ${zahl(z.ziel, 0)} ${z.einheit}` }),
      el("div", { class: "fortschritt", role: "img", "aria-label": `${zahl(z.anteil, 0)} %` }, el("i", { stil: { width: `${Math.min(100, z.anteil)}%` } })),
      el("small", {}, `${t("Es fehlen", "Remaining")} ${z.id === "ee_anteil" ? t("rund ", "about ") : ""}`
        + `${zahl(Math.max(0, z.ziel - z.ist), z.id === "ee_anteil" ? 0 : 1)} ${z.einheit === "%" ? t("Prozentpunkte", "percentage points") : z.einheit}`
        + ` · ${t("Stand", "As of")} ${z.datum} · `, externerLink(z.url, z.norm))))),
    el("p", { class: "notiz", text: t("Das gesetzliche Ziel von 80 % bezieht sich auf den Bruttostromverbrauch, der gezeigte Anteil auf die Stromerzeugung. Der Abstand ist hier eine Näherung.", "The legal 80% target refers to gross electricity consumption, the share shown to generation. The distance is therefore an approximation.") }),
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quellen", "Sources")}: Bundesnetzagentur, Ember, ${t("Bundesrecht", "federal law")}` }),
      quellenknopf(() => zeigeQuelle(t("Ziele für 2030", "2030 targets"), null, ["gesetze", "bnetza_ee", "ember"], de.ee.stand))));
}

// Das EEG 2027 in einfachen Worten. Alle Angaben stehen im Bundesgesetzblatt 2026 I Nr. 426, die Paragrafen nennt das Quellenfenster.
function eegKarte(e) {
  const v = e.verguetung, satz = (jahr) => zahl(v.hoechstens.find(([j]) => j === jahr)[1], 1), BEISPIEL_KWH = 5000, JAHRE = 20, a = e.ausschreibung;
  const punkte = [
    ["solar", t("Neues kleines Solardach", "New small solar roof"), t(`${zahl(v.bis_juli_2027, 1)} Cent`, `${zahl(v.bis_juli_2027, 1)} cents`), t(`je eingespeiste Kilowattstunde bei Start bis Ende Juli 2027, unter 20 Kilowatt. Beispiel: ${zahl(BEISPIEL_KWH, 0)} Kilowattstunden bringen ${zahl(BEISPIEL_KWH * v.bis_juli_2027 / 100, 0)} Euro im Jahr, ${JAHRE} Jahre lang. Wer später startet, bekommt etwas weniger: Der Wert für neue Dächer sinkt ab August 2027 jedes halbe Jahr. Bei Start 2029 sind es höchstens ${satz(2029)}, bei Start 2030 höchstens ${satz(2030)} Cent. Dächer mit Start ab 2031 bekommen den Marktwert mit einem Abzug.`, `per kilowatt-hour fed in when starting by the end of July 2027, below 20 kilowatts. Example: ${zahl(BEISPIEL_KWH, 0)} kilowatt-hours bring ${zahl(BEISPIEL_KWH * v.bis_juli_2027 / 100, 0)} euros a year for ${JAHRE} years. Those who start later receive slightly less: the value for new roofs falls every six months from August 2027. Starting in 2029 it is at most ${satz(2029)}, in 2030 at most ${satz(2030)} cents. Roofs starting from 2031 receive the market value minus a deduction.`)],
    ["haus", t("Neues Dach von 20 bis unter 50 Kilowatt", "New roof from 20 to under 50 kilowatts"), t("Marktwert", "Market value"), t("Statt eines festen Satzes gibt es den Durchschnittswert von Solarstrom am Markt, höchstens 10 Cent je Kilowattstunde. Davon geht ein Betrag für die Vermarktung ab, mit intelligentem Messsystem nur die Hälfte. Wer den Strom selbst vermarktet, kann weiter eine Marktprämie bekommen. Ab 50 Kilowatt gibt es die Abnahme zum Marktwert nicht.", "Instead of a fixed rate, the average market value of solar power is paid, at most 10 cents per kilowatt-hour. A marketing charge is deducted, only half of it with a smart metering system. Those who market the electricity themselves can still receive a market premium. From 50 kilowatts the purchase at market value is not available.")],
    ["mensch", t("Neues Balkonkraftwerk", "New balcony solar"), t("ohne Vergütung", "no payment"), t("Es spart Geld über den selbst verbrauchten Strom. Eine Begrenzung der Einspeisung gilt für Geräte bis 2 Kilowatt und 800 Voltampere nicht.", "It saves money through the electricity used at home. The feed-in limit does not apply to devices up to 2 kilowatts and 800 volt-amperes.")],
    ["haus", t("Weniger Spitzen im Netz", "Fewer peaks in the grid"), t("50 Prozent", "50 percent"), t("Neue Solardächer von 20 bis unter 100 Kilowatt speisen dauerhaft höchstens die Hälfte ihrer Leistung ein. Unter 20 Kilowatt gilt das nur, bis ein intelligentes Messsystem eingebaut und geprüft ist, und nur ohne eigene Vermarktung. Dächer, die gar nichts einspeisen, sind ausgenommen.", "New solar roofs from 20 to under 100 kilowatts may permanently feed in at most half of their capacity. Below 20 kilowatts this applies only until a smart metering system is installed and tested, and only without direct marketing. Roofs that feed in nothing are exempt.")],
    ["windrad", t("Große neue Anlagen", "Large new plants"), t("ab 200 Kilowatt", "from 200 kilowatts"), t("Liegt der Marktwert im Jahr über dem zugesagten Wert, zahlen geförderte Anlagen den Überschuss zurück. Biomasse ist meist ausgenommen.", "If the annual market value exceeds the guaranteed value, supported plants pay back the surplus. Biomass is mostly exempt.")],
    ["haus", t("Bestehende Anlagen", "Existing plants"), t("meist unverändert", "mostly unchanged"), t("Für Anlagen, die vor 2027 in Betrieb gingen oder ihren Zuschlag bei einem Ausschreibungstermin vor 2027 bekamen, gilt im Grundsatz das bisherige Recht weiter.", "For plants that started before 2027 or won a tender held before 2027, the previous law generally continues to apply.")]];
  const GLEICH_SICHTBAR = 3, raster = (liste) => el("div", { class: "eegraster" }, liste.map(([bild, name, wert, text]) => el("div", {}, symbolBild(bild), el("h3", { text: name }), el("strong", { text: wert }), el("p", { text }))));
  return el("section", { class: "karteikarte", id: "eeg2027" }, el("h2", { text: t("EEG 2027: das neue Gesetz für Ökostrom", "EEG 2027: the new renewable energy act") }),
    el("p", { text: t(`Verkündet am ${datumText(e.verkuendet)}, in Kraft ab ${datumText(e.in_kraft)}. Das Gesetz regelt, was neue Wind- und Solaranlagen für ihren Strom bekommen.`, `Published on ${datumText(e.verkuendet)}, in force from ${datumText(e.in_kraft)}. The act sets what new wind and solar plants receive for their electricity.`) }),
    el("p", { class: "hinweiskasten" }, el("strong", { text: t("Noch offen: ", "Still open: ") }), t(`Die Regeln zur Zahlung für neue Anlagen dürfen erst angewandt werden, wenn die EU-Kommission sie genehmigt hat. Stand ${datumText(e.stand)}.`, `The payment rules for new plants may only be applied once the EU Commission has approved them. As of ${datumText(e.stand)}.`),
      alterTage(e.stand) > ALT_AB_TAGE ? t(" Diese Angabe ist älter als ein halbes Jahr. Inzwischen kann entschieden sein.", " This information is more than half a year old. A decision may have been made since.") : null),
    raster(punkte.slice(0, GLEICH_SICHTBAR)),
    el("h3", { text: t("Was wird aus den Zielen?", "What happens to the targets?") }),
    el("p", { text: t(`Die Ziele für 2030 bleiben: 80 Prozent Ökostrom, 215 Gigawatt Sonne, 115 Gigawatt Wind an Land. Die Zwischenziele für 2024 und 2026 sind gestrichen, die für 2028 bleiben. Biomasse steigt von ${zahl(e.biomasse_gw.alt_2030)} auf ${zahl(e.biomasse_gw["2030"])} Gigawatt im Jahr 2030 und auf ${zahl(e.biomasse_gw["2035"])} Gigawatt im Jahr 2035.`, `The 2030 targets remain: 80 percent renewable electricity, 215 gigawatts of solar, 115 gigawatts of onshore wind. The interim targets for 2024 and 2026 were removed, those for 2028 remain. Biomass rises from ${zahl(e.biomasse_gw.alt_2030)} to ${zahl(e.biomasse_gw["2030"])} gigawatts in 2030 and to ${zahl(e.biomasse_gw["2035"])} gigawatts in 2035.`) }),
    el("details", {}, el("summary", { text: t("Regeln für größere und bestehende Anlagen, Ausschreibungen", "Rules for larger and existing plants, tenders") }), raster(punkte.slice(GLEICH_SICHTBAR)),
    karteikarte({ id: "eeg-mengen", titel: t("So viel wird ausgeschrieben", "How much will be tendered"), unter: t("Leistung, um die sich Betreiber bewerben können, je Jahr laut Gesetz", "Capacity operators can bid for, per year under the act"), quellen: ["eeg2027"], stand: datumText(e.verkuendet),
      zeichne: (f) => diagramm(f, { art: "saeulen", x: a.jahre, einheit: "GW", stellen: 0, hoehe: 240, reihen: [{ name: t("Wind an Land", "Onshore wind"), farbe: farbe("wind"), werte: a.wind_land }, { name: t("Große Solarparks (Segment 1)", "Large solar parks (segment 1)"), farbe: farbe("solar"), werte: a.solar_freiflaeche }] }),
      tabelle: () => [[t("Jahr", "Year"), t("Wind an Land (GW)", "Onshore wind (GW)"), t("Solar, Segment 1 (GW)", "Solar, segment 1 (GW)")], a.jahre.map((j, i) => [j, a.wind_land[i], a.solar_freiflaeche[i]])],
      notiz: t("Die tatsächlichen Mengen können abweichen, etwa wenn im Vorjahr Zuschläge fehlten. Auch hier muss die EU-Kommission noch zustimmen.", "The actual volumes may differ, for example if awards were missing the year before. The EU Commission still has to approve this as well.") })),
    el("p", { class: "notiz", text: t("Vereinfachte Darstellung, keine Rechtsberatung. Es gibt Ausnahmen, maßgeblich ist der Gesetzestext.", "Simplified presentation, not legal advice. There are exceptions, the text of the act is decisive.") }),
    el("div", { class: "kartenfuss" }, externerLink("https://www.recht.bund.de/eli/bund/bgbl-1/2026/426", t("Gesetz im Bundesgesetzblatt lesen", "Read the act in the Federal Law Gazette")),
      quellenknopf(() => zeigeQuelle("EEG 2027", t("Fundstellen im EEG 2027: Vergütung § 48 Abs. 2 und § 53 Abs. 2, Absenkung für neue Anlagen § 49, Dauer § 25, Marktwert § 21 Abs. 1, § 23b und § 53 Abs. 3, Marktprämie § 21b, Begrenzung der Einspeisung § 9, Rückzahlung § 21d, Ziele § 4, Ausschreibungen §§ 28 und 28a, bestehende Anlagen § 100, EU-Genehmigung § 104. Der Vergütungssatz ist der anzulegende Wert minus Abzug, für Start bis Ende Juli 2027 also 8 minus 1 Cent. Der anzulegende Wert sinkt ab 1. August 2027 alle sechs Monate um 1 Prozent.", "References in the EEG 2027: payment § 48(2) and § 53(2), reduction for new plants § 49, duration § 25, market value § 21(1), § 23b and § 53(3), market premium § 21b, feed-in limit § 9, repayment § 21d, targets § 4, tenders §§ 28 and 28a, existing plants § 100, EU approval § 104. The rate is the statutory value minus a deduction, so 8 minus 1 cent for a start by the end of July 2027. The statutory value falls by 1 percent every six months from 1 August 2027."), ["eeg2027"], datumText(e.stand)))));
}

// Ember und Bundesnetzagentur nennen verschiedene Solarleistungen. Der Hinweis zeigt beide zum selben Jahresende.
function solarHinweis(ee) {
  const [jahr, ember] = EWA.index.letzte.DEU.solar_gw, zubau = Object.values(ee.laender).reduce((s, l) => s + (l.solar_zubau_mw ?? 0), 0) / 1000;
  const vorjahr = 2000 + Number(ee.stand.slice(-2)) - 1;
  if (jahr !== vorjahr) return null;
  const amtlich = zahl(ee.solar_gw - zubau, 0);
  return el("p", { class: "notiz", text: t(`Zur Solarleistung gibt es zwei Angaben: Für Ende ${jahr} nennt Ember ${zahl(ember, 0)} GW, aus der Statistik der Bundesnetzagentur ergeben sich rund ${amtlich} GW (Bestand minus Zubau des laufenden Jahres). Die Bundesnetzagentur zählt die Bruttoleistung laut Marktstammdatenregister. Warum Ember weniger nennt, ist nicht geklärt. Zielabstand und Bundesländer nutzen die Bundesnetzagentur, Verlauf und Ländervergleich Ember.`, `There are two figures for solar capacity: for the end of ${jahr} Ember states ${zahl(ember, 0)} GW, the statistics of the Bundesnetzagentur imply about ${amtlich} GW (stock minus additions of the current year). The Bundesnetzagentur counts gross capacity according to its plant register. Why Ember states less has not been established. Target distance and federal states use the Bundesnetzagentur, trends and country comparison use Ember.`) });
}

function deutschlandTeil(de) {
  return el("div", {}, el("h2", { text: t("Deutschland im Detail", "Germany in detail") }), solarHinweis(de.ee), el("div", { class: "raster" }, tageswerte(de.smard), bundeslaender(de.ee), ausschreibung(de), redispatchKarte(de.redispatch)));
}

function tageswerte(s) {
  const gruppen = [
    ["kohle", t("Kohle", "Coal"), ["braunkohle", "steinkohle"]],
    ["gas", "Gas", ["gas"]],
    ["sonst_fossil", t("Sonstige konventionelle", "Other conventional"), ["sonstige_konv"]],
    ["bio_sonst", t("Biomasse und sonstige Erneuerbare", "Biomass and other renewables"), ["biomasse", "sonstige_ee"]],
    ["wasser", t("Wasser", "Hydro"), ["wasser"]],
    ["wind", "Wind", ["wind_land", "wind_see"]],
    ["solar", "Solar", ["solar"]],
  ];
  let tage = 90, kasten;
  const x = () => s.tage.slice(-tage);
  const reihen = () => gruppen.map(([f, name, teile]) => ({ name, farbe: farbe(f), werte: s.tage.map((_, i) => teile.reduce((sum, q) => sum + (s.reihen[q]?.[i] ?? 0), 0)).slice(-tage) }));
  kasten = karteikarte({ id: "tageswerte", titel: t("Stromerzeugung Tag für Tag", "Electricity generation day by day"), unter: t("Realisierte Erzeugung laut SMARD", "Actual generation according to SMARD"), quellen: ["smard"], stand: datumText(s.tage.at(-1)),
    steuerung: umschalter(t("Zeitraum", "Period"), [[30, t("30 Tage", "30 days")], [90, t("90 Tage", "90 days")], [365, t("1 Jahr", "1 year")]], tage, (n) => { tage = n; kasten.neuZeichnen(); }),
    zeichne: (f) => diagramm(f, { art: "stapel", x: x(), reihen: reihen(), einheit: "GWh", stellen: 0, hoehe: 320, xText: (d) => new Intl.DateTimeFormat(EWA.sprache, { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(d)) }),
    tabelle: () => { const r = reihen(); return [[t("Tag", "Day"), ...r.map((q) => `${q.name} (GWh)`)], x().map((d, i) => [d, ...r.map((q) => q.werte[i])])]; },
    notiz: t("Preise fehlen bewusst: Die Lizenz der Großhandelspreise ist laut SMARD noch in Klärung. Pumpspeicher sind nicht enthalten.", "Prices are deliberately missing: according to SMARD the licence for wholesale prices is still being clarified. Pumped storage is not included.") });
  return kasten;
}

function bundeslaender(ee) {
  let modus = "solar", kasten;
  const felder = { solar: ["solar_mw", "solar_zubau_mw"], wind: ["wind_land_mw", "wind_land_zubau_mw"] };
  const zeilen = () => Object.entries(ee.laender).filter(([, w]) => w[felder[modus][0]] > 0).sort((a, b) => b[1][felder[modus][0]] - a[1][felder[modus][0]]);
  kasten = karteikarte({ id: "bundeslaender", titel: t("Ausbau nach Bundesland", "Capacity by federal state"), unter: `${t("Installierte Leistung und Nettozubau im laufenden Jahr, Stand", "Installed capacity and net additions this year, as of")} ${ee.stand}`, quellen: ["bnetza_ee"], stand: ee.stand,
    steuerung: umschalter(t("Technik", "Technology"), [["solar", "Solar"], ["wind", t("Wind an Land", "Onshore wind")]], modus, (m) => { modus = m; kasten.neuZeichnen(); }),
    zeichne: (f) => fuelle(f, balkenliste(zeilen().map(([name, w]) => ({ name, teile: [{ wert: w[felder[modus][0]], farbe: farbe(modus) }], text: `${zahl(w[felder[modus][0]] / 1000)} GW (${(w[felder[modus][1]] ?? 0) < 0 ? "" : "+"}${zahl((w[felder[modus][1]] ?? 0) / 1000, 2)})` })))),
    tabelle: () => [["Land", t("Leistung (MW)", "Capacity (MW)"), t("Nettozubau im Jahr (MW)", "Net additions this year (MW)")], zeilen().map(([n, w]) => [n, w[felder[modus][0]], w[felder[modus][1]]])] });
  return kasten;
}

function ausschreibung(de) {
  let modus = "wind", kasten;
  const daten = () => de[modus].filter((d) => d.termin >= "2017");
  const text = (d) => { const [j, m] = d.split("-"); return `${m}/${j}`; };
  kasten = karteikarte({ id: "ausschreibungen", titel: t("Ausschreibungen: Preis der Zuschläge", "Auctions: awarded price"), unter: t("Mengengewichteter mittlerer Zuschlagswert je Gebotstermin", "Volume-weighted average award per auction round"), quellen: ["bnetza_wind", "bnetza_solar"], stand: text(de.wind.at(-1).termin),
    steuerung: umschalter(t("Technik", "Technology"), [["wind", t("Wind an Land", "Onshore wind")], ["solar", t("Solar, Segment 1", "Solar, segment 1")]], modus, (m) => { modus = m; kasten.neuZeichnen(); }),
    zeichne: (f) => { const d = daten(); diagramm(f, { art: "linie", x: d.map((z) => z.termin), xText: text, einheit: "ct/kWh", stellen: 2, hoehe: 280, reihen: [{ name: t("Zuschlagswert", "Awarded price"), farbe: "var(--reihe-1)", werte: d.map((z) => z.zuschlagswert) }, { name: t("Höchstwert", "Ceiling price"), farbe: "var(--reihe-2)", werte: d.map((z) => z.hoechstwert) }] }); },
    tabelle: () => [[t("Gebotstermin", "Round"), t("Ausgeschrieben (MW)", "Tendered (MW)"), t("Geboten (MW)", "Bids (MW)"), t("Zuschlag (MW)", "Awarded (MW)"), t("Zuschlagswert (ct/kWh)", "Award (ct/kWh)"), t("Höchstwert (ct/kWh)", "Ceiling (ct/kWh)")], daten().map((z) => [z.termin, z.menge_mw, z.gebote_mw, z.zuschlag_mw, z.zuschlagswert, z.hoechstwert])] });
  return kasten;
}

function redispatchKarte(zeilen) {
  const reihen = [["redispatch", t("Redispatch und Countertrading", "Redispatch and countertrading"), "var(--reihe-1)"], ["reserve", t("Netzreserve", "Grid reserve"), "var(--reihe-2)"], ["entschaedigung", t("Entschädigung Erneuerbare", "Renewables compensation"), "var(--reihe-3)"]].map(([k, name, f]) => ({ name, farbe: f, werte: zeilen.map((z) => z[k]) }));
  return karteikarte({ id: "redispatch", titel: t("Kosten von Netzengpässen", "Cost of grid congestion"), unter: t("Geschätzte Kosten des Netzengpassmanagements", "Estimated cost of congestion management"), quellen: ["bnetza_redispatch"], stand: "2023",
    zeichne: (f) => diagramm(f, { art: "saeulen", x: zeilen.map((z) => z.jahr), reihen, einheit: t("Mio. €", "€ million"), stellen: 0, hoehe: 280 }),
    tabelle: () => [[t("Jahr", "Year"), ...reihen.map((r) => `${r.name} (${t("Mio. €", "€ million")})`)], zeilen.map((z, i) => [z.jahr, ...reihen.map((r) => r.werte[i])])],
    notiz: t("Seit dem dritten Quartal 2022 stecken die Kosten für abgeregelte Erneuerbare im Redispatch. Für das erste Halbjahr 2022 nennt die Jahreszeile keine Entschädigung, die beiden Quartalszeilen ergeben zusammen 148 Mio. Euro. Neuere Zahlen stehen bei SMARD, sind hier aber nicht übernommen, weil die Tabellenreihe 2023 endet.", "Since the third quarter of 2022 the cost of curtailed renewables is part of redispatch. The annual row states no compensation for the first half of 2022, the two quarterly rows add up to 148 million euros. Newer figures are published by SMARD but not included here because the table series ends in 2023.") });
}
