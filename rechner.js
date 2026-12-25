// Rechner von grob nach fein: Welt, Land, Energieträger, Kraftwerk und für Deutschland Monat, Tag, Stunde.
"use strict";
const ERSTE_ZEILEN = 25;
const DATEN_ALT_AB = 3;
const MIN_LEISTUNG_GW = 0.1;
// Feldfolge eines Kraftwerks in daten/kraftwerke/<Land>.json.
const KW = { name: 0, traeger: 1, mw: 2, gwh: 3, kt: 4, laenge: 5, breite: 6, id: 7 };
// Reglerstellungen bleiben beim Hineinklicken erhalten.
const REGLER = { anteil: 100, wind: 2, solar: 2 };

const stromText = (gwh) => (gwh >= 1000 ? `${zahl(gwh / 1000, gwh >= 1e5 ? 0 : 1)}\u00a0TWh` : `${zahl(gwh, gwh >= 100 ? 0 : 1)}\u00a0GWh`);
const co2Text = (kt) => (Math.abs(kt) >= 1000 ? `${zahl(kt / 1000, Math.abs(kt) >= 1e5 ? 0 : 1)}\u00a0${MIO_TONNEN()}` : `${zahl(Number((kt * 1000).toPrecision(3)), 0)}\u00a0t`);
// Überschlagswerte auf drei Stellen, damit sie nicht genauer wirken, als sie sind.
const ueberschlag = (wert) => {
  for (const [grenze, wort] of [[1e9, t("Mrd.", "billion")], [1e6, t("Mio.", "million")]]) if (Number.isFinite(wert) && wert >= grenze) return `${zahl(Number((wert / grenze).toPrecision(3)), wert / grenze < 10 ? 2 : wert / grenze < 100 ? 1 : 0)}\u00a0${wort}`;
  return Number.isFinite(wert) ? zahl(Number(wert.toPrecision(3)), wert > 0 && wert < 10 ? 1 : 0) : keineDaten();
};
// Kleine Werte erscheinen als „< 1“ statt als gerundete Null.
const mindestens = (wert, stellen = 0) => { const kleinste = 10 ** -stellen; return wert > 0 && wert < kleinste ? `< ${zahl(kleinste, stellen)}` : zahl(wert, stellen); };
const ganzeZahl = (wert) => (Number.isFinite(wert) ? zahl(wert, 0) : keineDaten());

function brotkrumen(punkte) {
  return el("nav", { class: "brotkrumen", "aria-label": t("Ebenen", "Levels") }, el("ol", {}, punkte.map(([name, ziel], i) => el("li", {},
    i === punkte.length - 1 ? el("span", { "aria-current": "page", text: name }) : el("a", { href: ziel, text: name })))));
}

// Volllaststunden aus Jahreserzeugung und mittlerer Leistung. Bei sehr kleiner Leistung gilt der Weltwert.
function volllaststunden(land, welt, q) {
  for (const gebiet of [land, welt]) {
    const jahr = gebiet.mix?.jahre.at(-1), leistung = gebiet.reihen[`${q}_gw`];
    const ende = wertImJahr(leistung, jahr), anfang = wertImJahr(leistung, jahr - 1);
    if (ende > MIN_LEISTUNG_GW && anfang > MIN_LEISTUNG_GW && gebiet.mix[q].at(-1) > 0) return Math.round((gebiet.mix[q].at(-1) * 1000) / ((ende + anfang) / 2));
  }
  return null;
}

/* Was sich ändert, wenn ein Teil des fossilen Stroms aus Wind oder Sonne kommt. Alle Annahmen sind überschreibbar. */
function ersatzRechnung(w) {
  const gwh = (w.gwh * w.anteil) / 100;
  return {
    gwh, ersparnis: (gwh * (w.alt - w.neu)) / 1000, anteil: ((w.alt - w.neu) / w.alt) * w.anteil,
    windraeder: (gwh * 1000) / (w.windStunden * w.windradMw), solarGw: gwh / w.solarStunden,
  };
}

function ersatzKarte({ titel, gwh, kt, land, welt, windradMw, proKopf, jahr }) {
  const start = { gwh, alt: (kt / gwh) * 1000, neu: land.rechner?.ei_ws ?? welt.rechner.ei_ws, windStunden: volllaststunden(land, welt, "wind"), solarStunden: volllaststunden(land, welt, "solar"), windradMw };
  const w = { ...start }, ergebnis = el("div", { class: "ergebnis", "aria-live": "polite" });
  const zeile = (wert, text) => el("p", {}, el("strong", { text: wert }), el("span", { text }));
  const rechne = () => {
    const e = ersatzRechnung({ ...w, anteil: REGLER.anteil }), menschen = (e.ersparnis * 1000) / proKopf;
    const windText = t(`Windräder mit je ${zahl(w.windradMw)} MW wären nötig, wenn alles vom Wind käme.`, `wind turbines of ${zahl(w.windradMw)} MW each would be needed if all of it came from the wind.`);
    const menschenText = t("Menschen verursachen hier im Durchschnitt so viel fossiles CO₂ im Jahr, wie gespart würde.", "people here cause as much fossil CO₂ per year on average as would be saved.");
    fuelle(ergebnis, 
      zeile(co2Text(e.ersparnis), t(`weniger CO₂-Äquivalente im Jahr, das sind ${ganzeZahl(e.anteil)} %.`, `fewer CO₂ equivalents per year, a cut of ${ganzeZahl(e.anteil)}%.`)),
      zeile(stromText(e.gwh), t("Strom im Jahr müssten Wind und Sonne liefern.", "of electricity per year would have to come from wind and sun.")),
      zeile(`${zahl(e.solarGw, e.solarGw < 10 ? 2 : 0)}\u00a0GW`, t("Solarleistung wären nötig, wenn alles von der Sonne käme.", "of solar capacity would be needed if all of it came from the sun.")),
      // Sehr kleine und fehlende Mengen haben kein Bild, dann steht die Zahl allein.
      bildmenge({ symbol: "windrad", anzahl: e.windraeder, f: farbe("wind"), text: windText, eins: t("Windräder", "turbines") }) ?? zeile(ueberschlag(e.windraeder), windText),
      bildmenge({ symbol: "mensch", anzahl: menschen, f: "var(--reihe-2)", text: menschenText, eins: t("Menschen", "people") }) ?? (Number.isFinite(menschen) ? zeile(ueberschlag(menschen), menschenText) : null));
  };
  const wert = el("output", { text: `${REGLER.anteil} %` });
  const regler = el("label", { class: "regler" }, el("span", {}, t("So viel wird ersetzt:", "Share replaced:"), " ", wert),
    el("input", { type: "range", min: 0, max: 100, step: 5, value: REGLER.anteil, id: "anteil", oninput: (ev) => { REGLER.anteil = Number(ev.target.value); wert.textContent = `${REGLER.anteil} %`; rechne(); } }));
  const feld = (name, text) => {
    const eingabe = el("input", { type: "number", min: 0, step: "any", inputmode: "decimal", "data-annahme": name, value: Number(start[name]?.toPrecision(4)), oninput: (ev) => { w[name] = ev.target.value === "" ? NaN : Math.max(0, Number(ev.target.value)); rechne(); } });
    return el("label", { class: "feld" }, el("span", { text }), eingabe);
  };
  const felder = [
    ["gwh", t("Fossiler Strom im Jahr (GWh)", "Fossil electricity per year (GWh)")], ["alt", t("CO₂ fossiler Strom (g/kWh)", "CO₂ of fossil power (g/kWh)")], ["neu", t("CO₂ Wind und Solar (g/kWh)", "CO₂ of wind and solar (g/kWh)")],
    ["windStunden", t("Volllaststunden Wind", "Full-load hours, wind")], ["windradMw", t("Leistung je Windrad (MW)", "Capacity per turbine (MW)")], ["solarStunden", t("Volllaststunden Solar", "Full-load hours, solar")]];
  const alt = new Date().getFullYear() - jahr >= DATEN_ALT_AB;
  rechne();
  return el("section", { class: "karteikarte rechner", id: "ersatz" }, el("h2", { text: titel }),
    alt ? el("p", { text: t(`Die Daten sind von ${jahr}. Unter „Annahmen ändern“ lassen sich neuere Werte eintragen.`, `The data are from ${jahr}. Newer values can be entered under “Change assumptions”.`) }) : null,
    el("div", { class: "rechnerraster" }, el("div", {}, regler,
      el("details", { open: alt }, el("summary", { text: t("Annahmen ändern", "Change assumptions") }), el("div", { class: "annahmen" }, felder.map(([n, text]) => feld(n, text))))), ergebnis),
    el("p", { class: "notiz", text: t("Jahresrechnung ohne Speicher, Netze und Wärmelieferung. Keine Prognose. Volllaststunden stammen aus dem Land selbst, bei sehr wenig Wind oder Solar aus dem Weltmittel. Die Windradgröße ist der Durchschnitt neuer Anlagen in Deutschland.", "Annual calculation without storage, grids or heat supply. Not a forecast. Full-load hours come from the country itself, or from the world average where there is very little wind or solar. Turbine size is the average of new turbines in Germany.") }),
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quellen", "Sources")}: Climate TRACE, Ember, Global Carbon Budget, Bundesnetzagentur · ${URHEBER}` }),
      quellenknopf(() => zeigeQuelle(t("Rechner", "Calculator"), t("Ersparnis = ersetzte Strommenge × (CO₂ des fossilen Stroms minus CO₂ von Wind und Solar). Windräder = Strommenge ÷ (Leistung × Volllaststunden). Der fossile Wert stammt von Climate TRACE, der für Wind und Solar von Ember. Beide grenzen Emissionen verschieden ab.", "Saving = replaced electricity × (CO₂ of fossil power minus CO₂ of wind and solar). Turbines = electricity ÷ (capacity × full-load hours). The fossil value comes from Climate TRACE, the one for wind and solar from Ember. The two define emissions differently."), ["climatetrace", "ember", "gcb", "bnetza_ee"], jahr))));
}

const hinweisSchaetzung = () => t("Climate TRACE schätzt Erzeugung und Emissionen einzelner Kraftwerke mit Modellen. Es sind keine gemeldeten Messwerte, einzelne Auslastungen können deshalb über 100 % liegen. Bei mehreren Brennstoffen zählt der zuerst genannte. Nicht enthalten sind Kraftwerke, die zuerst Biomasse oder Müll nennen, und solche ohne Angaben zu Strom, Leistung oder Emissionen.", "Climate TRACE estimates the output and emissions of individual plants with models. These are not reported measurements, so single utilisation values can exceed 100%. Plants with several fuels count under the first one named. Plants that name biomass or waste first, and those without data on electricity, capacity or emissions, are not included.");

/* Liste zum Hineinklicken. zeilen: [{name, ziel, gwh, kt, farbe}], absteigend nach Emissionen. */
function ebenenKarte({ id, titel, unter, zeilen, jahr, suche }) {
  let alle = zeilen.length <= ERSTE_ZEILEN + 5, text = "";
  const mehr = el("button", { type: "button", class: "haupt", onclick: () => { alle = true; kasten.neuZeichnen(); } });
  const kasten = karteikarte({ id, titel, unter, quellen: ["climatetrace"], stand: jahr,
    steuerung: suche && !alle ? el("label", { class: "feld" }, el("span", { text: suche }), el("input", { type: "search", id: "kraftwerkssuche", oninput: (e) => { text = e.target.value.toLowerCase(); kasten.neuZeichnen(); } })) : null,
    zeichne: (f) => {
      const treffer = zeilen.filter((z) => z.name.toLowerCase().includes(text)), sichtbar = alle ? treffer : treffer.slice(0, ERSTE_ZEILEN);
      mehr.textContent = t(`Alle ${zahl(treffer.length, 0)} anzeigen`, `Show all ${zahl(treffer.length, 0)}`);
      fuelle(f, sichtbar.length ? balkenliste(sichtbar.map((z) => ({ name: z.name, ziel: z.ziel, teile: [{ wert: z.kt, farbe: z.farbe }], text: co2Text(z.kt) })), zeilen[0].kt) : el("p", { class: "keinedaten", text: t("Kein Treffer", "No match") }),
        ...(sichtbar.length < treffer.length ? [el("p", {}, mehr)] : []));
    },
    tabelle: () => [[t("Name", "Name"), t("Strom (GWh)", "Electricity (GWh)"), t("Emissionen (t)", "Emissions (t)"), "g/kWh"], zeilen.map((z) => [z.name, z.gwh, Math.round(z.kt * 1000), Math.round((z.kt / z.gwh) * 1000)])],
    notiz: hinweisSchaetzung() });
  return kasten;
}

const summeVon = (liste) => liste.reduce((s, z) => ({ gwh: s.gwh + z.gwh, kt: s.kt + z.kt }), { gwh: 0, kt: 0 });

async function ansichtRechner(ziel, isoText = "WLD", traeger, ...rest) {
  const iso = isoText.toUpperCase();
  if (iso === "DEU" && traeger === "stunden") return ansichtStunden(ziel, ...rest);
  const [werke, andere, welt, de] = await Promise.all([hole("kraftwerke/welt.json"), hole("anlagen/welt.json"), hole("land/WLD.json"), hole("deutschland.json")]);
  const bekannt = Object.hasOwn(werke.laender, iso) || Object.hasOwn(andere.laender, iso), pfad = [[t("Welt", "World"), "#/rechner"]], namen = Object.fromEntries(EWA.mix.map(([q, de, en]) => [q, t(de, en)]));
  const land = bekannt ? await hole(`land/${iso}.json`) : welt, jahr = werke.jahr;
  const grund = { land, welt, windradMw: de.ee.windrad_mw, proKopf: letzterWert(land.reihen.co2_pro_kopf)?.[1], jahr };
  const laender = [...new Set([...Object.keys(werke.laender), ...Object.keys(andere.laender)])].sort((a, b) => landName(a).localeCompare(landName(b), EWA.sprache));
  const wahl = auswahl(t("Land wählen", "Choose country"), [["WLD", t("Welt", "World")], ...laender.map((i) => [i, landName(i)])], bekannt ? iso : "WLD", (i) => { location.hash = `#/rechner/${i}`; }, "rechnerland");
  const seite = (titel, vorspann, ...teile) => fuelle(ziel, brotkrumen(pfad), el("div", { class: "landkopf" }, el("div", {}, el("h1", { text: titel }), el("p", { class: "vorspann", text: vorspann })), wahl), ...teile);

  if (!bekannt) {
    const zeilen = laender.filter((i) => werke.laender[i]).map((i) => ({ name: landName(i), ziel: `#/rechner/${i}`, farbe: "var(--reihe-1)", ...summeVon(Object.values(werke.laender[i]).map(([, gwh, kt]) => ({ gwh, kt }))) })).sort((a, b) => b.kt - a.kt);
    const ohneFossile = laender.filter((i) => !werke.laender[i]);
    const hinweis = iso === "WLD" ? "" : t(`Für ${landName(iso)} sind keine fossilen Kraftwerke erfasst. `, `No fossil power plants are recorded for ${landName(iso)}. `);
    return seite(t("Rechner: Welt", "Calculator: World"), hinweis + t("Hier wird für die ganze Welt gerechnet. Für mehr Einzelheiten ein Land wählen, danach geht es weiter bis zum einzelnen Kraftwerk.", "This calculates for the whole world. For more detail choose a country, then go on down to a single power plant."),
      ersatzKarte({ ...grund, titel: t("Wenn fossiler Strom weltweit ersetzt wird", "If fossil power worldwide is replaced"), ...summeVon(zeilen) }),
      ebenenKarte({ id: "ebene", titel: t("Emissionen der fossilen Kraftwerke nach Land", "Emissions of fossil power plants by country"), unter: t(`CO₂-Äquivalente ${jahr}. Zum Hineinklicken.`, `CO₂ equivalents in ${jahr}. Click to go deeper.`), zeilen, jahr, suche: t("Land suchen", "Search country") }),
      el("section", { class: "karteikarte", id: "ohne-fossile" }, el("h2", { text: t("Länder ohne erfasste fossile Kraftwerke", "Countries without recorded fossil power plants") }),
        el("p", { text: t("Dort sind nur Kraftwerke ohne Kohle, Gas und Öl erfasst.", "Only power plants without coal, gas and oil are recorded there.") }),
        el("ul", { class: "wunschliste" }, ohneFossile.map((i) => el("li", {}, el("a", { href: `#/rechner/${i}`, text: landName(i) }))))));
  }

  pfad.push([landName(iso), `#/rechner/${iso}`]);
  const fossile = werke.laender[iso] ?? {}, eintraege = andere.laender[iso];
  const kennzahlenLink = () => el("p", {}, el("a", { href: `#/${iso}`, text: t(`Alle Kennzahlen: ${landName(iso)}`, `All indicators: ${landName(iso)}`) }));
  if (eintraege && Object.hasOwn(eintraege, traeger ?? "")) return ansichtAnlagen({ seite, pfad, iso, traeger, kennung: rest[0], eintrag: eintraege[traeger], name: namen[traeger], wriStand: andere.wri_stand });
  const ohneFossil = eintraege ? ohneFossilKarte(iso, eintraege, namen, andere.wri_stand) : null;
  if (!werke.laender[iso]) {
    return seite(`${t("Rechner", "Calculator")}: ${landName(iso)}`, t(`Für ${landName(iso)} sind keine fossilen Kraftwerke erfasst.`, `No fossil power plants are recorded for ${landName(iso)}.`), ohneFossil, kennzahlenLink());
  }
  if (!Object.hasOwn(fossile, traeger ?? "")) {
    const zeilen = Object.entries(fossile).map(([q, [anzahl, gwh, kt]]) => ({ name: `${namen[q]} (${zahl(anzahl, 0)})`, ziel: `#/rechner/${iso}/${q}`, farbe: farbe(q), gwh, kt })).sort((a, b) => b.kt - a.kt);
    return seite(`${t("Rechner", "Calculator")}: ${landName(iso)}`, t("Energieträger anklicken, um die einzelnen Kraftwerke zu sehen.", "Click a fuel to see the individual power plants."),
      ersatzKarte({ ...grund, titel: t("Wenn fossiler Strom hier ersetzt wird", "If fossil power is replaced here"), ...summeVon(zeilen) }),
      ebenenKarte({ id: "ebene", titel: t("Fossile Kraftwerke nach Energieträger", "Fossil power plants by fuel"), unter: t(`CO₂-Äquivalente ${jahr}, in Klammern die Zahl der Kraftwerke. Zum Hineinklicken.`, `CO₂ equivalents in ${jahr}, number of plants in brackets. Click to go deeper.`), zeilen, jahr }),
      ohneFossil,
      iso === "DEU" ? el("section", { class: "karteikarte" }, el("h2", { text: t("Stunde für Stunde", "Hour by hour") }), el("p", { text: t("Was passiert bei mehr Wind und Sonne in jeder einzelnen Stunde des Jahres? Vom Jahr über Monat und Tag bis zur Stunde.", "What happens with more wind and sun in every single hour of the year? From year to month, day and hour.") }), el("a", { class: "haupt", href: "#/rechner/DEU/stunden", text: t("Stunden öffnen", "Open hours") })) : null,
      kennzahlenLink());
  }

  pfad.push([namen[traeger], `#/rechner/${iso}/${traeger}`]);
  const liste = (await hole(`kraftwerke/${iso}.json`)).filter((k) => k[KW.traeger] === traeger), werk = liste.find((k) => String(k[KW.id]) === rest[0]);
  if (!werk) {
    const zeilen = liste.map((k) => ({ name: k[KW.name], ziel: `#/rechner/${iso}/${traeger}/${k[KW.id]}`, farbe: farbe(traeger), gwh: k[KW.gwh], kt: k[KW.kt] }));
    return seite(`${namen[traeger]}: ${landName(iso)}`, t(`${zahl(liste.length, 0)} Kraftwerke. Eines anklicken, um es einzeln durchzurechnen.`, `${zahl(liste.length, 0)} power plants. Click one to calculate it individually.`),
      ersatzKarte({ ...grund, titel: t("Wenn dieser Strom ersetzt wird", "If this electricity is replaced"), ...summeVon(zeilen) }),
      ebenenKarte({ id: "ebene", titel: t("Einzelne Kraftwerke", "Individual power plants"), unter: t(`CO₂-Äquivalente ${jahr}. Zum Hineinklicken.`, `CO₂ equivalents in ${jahr}. Click to go deeper.`), zeilen, jahr, suche: t("Kraftwerk suchen", "Search power plant") }));
  }

  pfad.push([werk[KW.name], ""]);
  const [mw, gwh, kt] = [werk[KW.mw], werk[KW.gwh], werk[KW.kt]], stunden = (Date.UTC(jahr + 1, 0, 1) - Date.UTC(jahr, 0, 1)) / 3600000, gesamt = summeVon(Object.values(werke.laender[iso]).map(([, g, k]) => ({ gwh: g, kt: k })));
  const kachelFuer = (wert, text) => el("div", { class: "kachel fakt" }, el("strong", { text: wert }), el("span", { text }));
  return seite(werk[KW.name], t(`${namen[traeger]}, ${landName(iso)}. Rang ${liste.indexOf(werk) + 1} von ${liste.length} nach Emissionen.`, `${namen[traeger]}, ${landName(iso)}. Rank ${liste.indexOf(werk) + 1} of ${liste.length} by emissions.`),
    el("div", { class: "kacheln" },
      kachelFuer(co2Text(kt), t(`CO₂-Äquivalente ${jahr}, ${mindestens((kt / gesamt.kt) * 100, 1)} % der Emissionen der hier erfassten fossilen Kraftwerke des Landes`, `CO₂ equivalents in ${jahr}, ${mindestens((kt / gesamt.kt) * 100, 1)}% of the emissions of the fossil plants recorded here for the country`)),
      kachelFuer(`${mindestens((kt * 1000) / stunden)}\u00a0t`, t("CO₂-Äquivalente je Stunde im Jahresmittel", "CO₂ equivalents per hour, annual average")),
      kachelFuer(`${zahl((kt / gwh) * 1000, 0)}\u00a0g`, t("CO₂-Äquivalente je Kilowattstunde", "CO₂ equivalents per kilowatt-hour")),
      kachelFuer(stromText(gwh), t(`Strom ${jahr}`, `electricity in ${jahr}`)),
      kachelFuer(`${zahl(mw, 0)}\u00a0MW`, t("Leistung", "capacity")),
      kachelFuer(`${mindestens((gwh * 1000) / mw / stunden * 100)}\u00a0%`, t("mittlere Auslastung", "average utilisation"))),
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: Climate TRACE` }), quellenknopf(() => zeigeQuelle(werk[KW.name], hinweisSchaetzung(), ["climatetrace"], jahr))),
    ersatzKarte({ ...grund, titel: t("Wenn dieses Kraftwerk ersetzt wird", "If this power plant is replaced"), gwh, kt }),
    el("p", {}, externerLink(`https://www.openstreetmap.org/?mlat=${werk[KW.breite]}&mlon=${werk[KW.laenge]}#map=13/${werk[KW.breite]}/${werk[KW.laenge]}`, t("Standort auf OpenStreetMap", "Location on OpenStreetMap"))),
    el("p", { class: "notiz", text: hinweisSchaetzung() }));
}

/* Stundenrechnung: Zusätzlicher Wind- und Solarstrom verdrängt in jeder Stunde erst Kohle, dann Gas. Der Rest ist Überschuss. */
function rechneStunde(r, i, wind, solar) {
  const w = (n) => r[n][i] ?? 0;
  const kohle = w("braunkohle") + w("steinkohle"), gas = w("gas"), dazu = (w("wind_land") + w("wind_see")) * (wind - 1) + w("solar") * (solar - 1);
  const kohleWeg = Math.min(kohle, dazu), gasWeg = Math.min(gas, dazu - kohleWeg);
  return { kohle: kohle - kohleWeg, gas: gas - gasWeg, ersetzt: kohleWeg + gasWeg, ueber: dazu - kohleWeg - gasWeg, kohleWeg, gasWeg, vollstaendig: Object.values(r).every((reihe) => reihe[i] !== null), wind: w("wind_land") + w("wind_see"), solar: w("solar"), last: w("last") };
}

// Ordnet jeder Stunde Monat, Tag und Uhrzeit in deutscher Zeit zu, auch bei der Zeitumstellung.
function stundenKalender(daten) {
  if (!daten.kalender) {
    const form = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
    daten.kalender = daten.reihen.last.map((_, i) => Object.fromEntries(form.formatToParts(daten.beginn + i * 3600000).map((p) => [p.type, p.value])));
  }
  return daten.kalender;
}

async function ansichtStunden(ziel, monat, tag) {
  const [daten, land] = await Promise.all([hole("stunden.json"), hole("land/DEU.json")]);
  const kalender = stundenKalender(daten), { ei_kohle: eiKohle, ei_gas: eiGas, ei_ws: eiNeu } = land.rechner;
  const monatsname = (m, art = "long") => new Intl.DateTimeFormat(EWA.sprache, { month: art, timeZone: "UTC" }).format(Date.UTC(daten.jahr, Number(m) - 1, 1));
  if (!kalender.some((k) => k.month === monat)) [monat, tag] = [];
  if (!kalender.some((k) => k.month === monat && k.day === tag)) tag = undefined;
  const tagesname = (d) => new Intl.DateTimeFormat(EWA.sprache, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(Date.UTC(daten.jahr, Number(monat) - 1, Number(d)));
  const basis = "#/rechner/DEU/stunden", titel = tag ? tagesname(tag) : monat ? monatsname(monat) : String(daten.jahr);
  const pfad = [[t("Welt", "World"), "#/rechner"], [landName("DEU"), "#/rechner/DEU"], [`${t("Stunden", "Hours")} ${daten.jahr}`, basis]];
  if (monat) pfad.push([monatsname(monat), `${basis}/${monat}`]);
  if (tag) pfad.push([tagesname(tag), ""]);

  const buendel = () => {
    const gruppen = new Map();
    kalender.forEach((k, i) => {
      if ((monat && k.month !== monat) || (tag && k.day !== tag)) return;
      // In der Nacht der Zeitumstellung gibt es eine Uhrzeit doppelt, deshalb zählt auf Stundenebene die Stelle.
      const schluessel = tag ? i : monat ? k.day : k.month;
      const name = tag ? `${k.hour}:00` : monat ? tagesname(k.day) : monatsname(k.month);
      const g = gruppen.get(schluessel) ?? { name, ziel: tag ? null : `${basis}/${monat ? `${monat}/` : ""}${schluessel}`, voll: 0, stunden: 0 };
      const s = rechneStunde(daten.reihen, i, REGLER.wind, REGLER.solar);
      for (const [n, v] of Object.entries(s)) g[n] = (g[n] ?? 0) + v * daten.gwh_je_schritt;
      g.voll += s.vollstaendig && s.kohle + s.gas === 0 ? 1 : 0;
      g.stunden += s.vollstaendig ? 1 : 0;
      gruppen.set(schluessel, g);
    });
    return [...gruppen.values()];
  };
  const ergebnis = el("div", { class: "ergebnis", "aria-live": "polite" });
  const reihen = () => [["kohle", t("Kohle bleibt", "Coal remains"), farbe("kohle")], ["gas", t("Gas bleibt", "Gas remains"), farbe("gas")], ["ersetzt", t("durch Wind und Sonne ersetzt", "replaced by wind and sun"), farbe("wind")], ["ueber", t("Überschuss", "Surplus"), farbe("solar")]];
  let gruppen = buendel();
  const summe = (n) => gruppen.reduce((s, g) => s + g[n], 0);
  const berichte = () => {
    const fossilAlt = summe("kohle") + summe("gas") + summe("ersetzt"), erspart = (summe("kohleWeg") * (eiKohle - eiNeu) + summe("gasWeg") * (eiGas - eiNeu)) / 1000;
    const zeile = (wert, text) => el("p", {}, el("strong", { text: wert }), el("span", { text }));
    fuelle(ergebnis, 
      zeile(`${ganzeZahl((summe("ersetzt") / fossilAlt) * 100)} %`, t("des Kohle- und Gasstroms wären ersetzt.", "of coal and gas power would be replaced.")),
      zeile(co2Text(erspart), t("weniger CO₂-Äquivalente in diesem Zeitraum.", "fewer CO₂ equivalents in this period.")),
      zeile(`${zahl(summe("voll"), 0)} ${t("von", "of")} ${zahl(summe("stunden"), 0)}`, t("Stunden kämen ganz ohne Kohle- und Gasstrom aus.", "hours would need no coal or gas power at all.")),
      zeile(stromText(summe("ueber")), t("wären Überschuss für Speicher, Export oder neue Verbraucher.", "would be surplus for storage, export or new uses.")));
  };
  const kasten = karteikarte({ id: "stunden", titel: tag ? t("Jede Stunde des Tages", "Every hour of the day") : monat ? t("Jeder Tag des Monats", "Every day of the month") : t("Jeder Monat des Jahres", "Every month of the year"),
    unter: `${t("Ersetzter Anteil am Kohle- und Gasstrom.", "Share of coal and gas power replaced.")} ${tag ? "" : t("Zum Hineinklicken.", "Click to go deeper.")}`, quellen: ["smard"], stand: daten.jahr,
    zeichne: (f) => fuelle(f, legende(reihen().map(([, name, f1]) => ({ name, farbe: f1 }))), balkenliste(gruppen.map((g) => {
      const alt = g.kohle + g.gas + g.ersetzt;
      return { name: g.name, ziel: g.ziel, teile: reihen().map(([n, , f1]) => ({ wert: g[n], farbe: f1 })), text: alt > 0 ? `${zahl((g.ersetzt / alt) * 100, 0)} %` : "–" };
    }))),
    tabelle: () => [[t("Zeit", "Time"), ...[t("Verbrauch", "Demand"), t("Wind heute", "Wind, actual"), t("Solar heute", "Solar, actual"), ...reihen().map((r) => r[1])].map((n) => `${n} (GWh)`)], gruppen.map((g) => [g.name, ...["last", "wind", "solar", "kohle", "gas", "ersetzt", "ueber"].map((n) => Number(g[n].toFixed(2)))])],
    notiz: t("Echte Stundenwerte der Bundesnetzagentur, neu gerechnet. Annahme: Zusätzlicher Strom verdrängt zuerst Kohle, dann Gas. Kraftwerke, die für Wärme oder Netzstabilität laufen müssen, sowie Speicher und Export sind nicht berücksichtigt. Keine Prognose.", "Actual hourly values from the Bundesnetzagentur, recalculated. Assumption: additional power displaces coal first, then gas. Plants that must run for heat or grid stability, storage and exports are not considered. Not a forecast.") });
  const regler = (n, name) => {
    const wert = el("output", { text: `${zahl(REGLER[n])}×` });
    return el("label", { class: "regler" }, el("span", {}, name, " ", wert), el("input", { type: "range", min: 1, max: 5, step: 0.5, value: REGLER[n], "data-ausbau": n, oninput: (e) => { REGLER[n] = Number(e.target.value); wert.textContent = `${zahl(REGLER[n])}×`; gruppen = buendel(); berichte(); kasten.neuZeichnen(); } }));
  };
  berichte();
  fuelle(ziel, brotkrumen(pfad), el("h1", { text: `${t("Stunde für Stunde", "Hour by hour")}: ${titel}` }),
    el("p", { class: "vorspann", text: t(`Was wäre ${daten.jahr} in Deutschland mit mehr Wind und Sonne passiert, bei gleichem Wetter und Verbrauch?`, `What would have happened in Germany in ${daten.jahr} with more wind and sun, given the same weather and demand?`) }),
    el("section", { class: "karteikarte rechner" }, el("div", { class: "rechnerraster" }, el("div", {}, regler("wind", t("Windstrom, verglichen mit damals:", "Wind power compared with then:")), regler("solar", t("Solarstrom, verglichen mit damals:", "Solar power compared with then:"))), ergebnis),
      el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quellen", "Sources")}: SMARD, Ember · ${URHEBER}` }), quellenknopf(() => zeigeQuelle(t("Stundenrechnung", "Hourly calculation"), t("Je Stunde: zusätzlicher Wind- und Solarstrom ersetzt Kohle, dann Gas. Ersparnis = ersetzte Strommenge × (CO₂ des Trägers minus CO₂ von Wind und Solar).", "Per hour: additional wind and solar power replaces coal, then gas. Saving = replaced electricity × (CO₂ of the fuel minus CO₂ of wind and solar)."), ["smard", "ember"], daten.jahr)))),
    kasten);
}
