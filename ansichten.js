// Ansichten für Erde, Vergleich, Rangliste und Datenquellen.
"use strict";
const MAX_VERGLEICH = 5;
const MIN_STROM_TWH = 10;

function fakt(wert, text, k, quelle, stand) {
  return el("button", { type: "button", class: "kachel fakt", onclick: () => zeigeQuelle(k ? kName(k) : text, k ? kInfo(k) : null, [quelle], stand) }, el("strong", { text: wert }), el("span", { text }));
}

// Rekordsätze erscheinen nur, solange der jüngste Wert wirklich der höchste ist.
const hoechstwert = (reihe) => reihe.at(-1)[1] === Math.max(...reihe.map((p) => p[1]));

async function ansichtErde(ziel) {
  const [welt, erde, ee] = await Promise.all([hole("land/WLD.json"), hole("erde.json"), hole("karte/ee_anteil.json")]);
  const r = welt.reihen, luft = erde.co2_ppm.at(-1), luftStart = erde.co2_ppm[0];
  const [co2, anteil, kohle, zubau] = [r.co2_mt, r.ee_anteil, r.kohle_anteil, r.zubau_ws].map(letzterWert);
  const co2Alt = wertImJahr(r.co2_mt, 1990), eeAlt = wertImJahr(r.ee_anteil, anteil[0] - 10), zubauAlt = wertImJahr(r.zubau_ws, zubau[0] - 10);
  fuelle(ziel, 
    el("h1", { text: t("So steht es um die Erde", "The state of the Earth") }),
    el("p", { class: "vorspann", text: [
      hoechstwert(erde.co2_ppm) ? t(`In der Luft ist so viel CO₂ wie nie seit Beginn dieser Messreihe ${luftStart[0]}.`, `The air holds more CO₂ than at any time since this record began in ${luftStart[0]}.`) : "",
      hoechstwert(r.zubau_ws) ? t(`${zubau[0]} kam mehr Wind- und Solarleistung dazu als in jedem früheren Jahr der Daten.`, `${zubau[0]} added more wind and solar capacity than any earlier year in the data.`) : "",
    ].join(" ").trim() }),
    el("div", { class: "kacheln vier" },
      fakt(`${zahl(luft[1], 0)} ppm`, t(`CO₂ in der Luft, ${luft[0]}. ${luftStart[0]} waren es ${zahl(luftStart[1], 0)} ppm.`, `CO₂ in the air, ${luft[0]}. In ${luftStart[0]} it was ${zahl(luftStart[1], 0)} ppm.`), null, "noaa", luft[0]),
      fakt(`${zahl(co2[1] / 1000)} Gt`, t(`fossiles CO₂ im Jahr ${co2[0]}. 1990 waren es ${zahl(co2Alt / 1000)} Gt.`, `fossil CO₂ in ${co2[0]}. In 1990 it was ${zahl(co2Alt / 1000)} Gt.`), kennzahl("co2_mt"), "gcb", co2[0]),
      fakt(`${zahl(anteil[1], 0)} %`, t(`des Stroms waren ${anteil[0]} erneuerbar. ${anteil[0] - 10} waren es ${zahl(eeAlt, 0)} %.`, `of electricity was renewable in ${anteil[0]}. In ${anteil[0] - 10} it was ${zahl(eeAlt, 0)}%.`), kennzahl("ee_anteil"), "ember", anteil[0]),
      fakt(`${zahl(zubau[1], 0)} GW`, t(`Wind und Solar kamen ${zubau[0]} dazu, ${zahl(zubau[1] / zubauAlt, 1)}-mal so viel wie ${zubau[0] - 10}.`, `of wind and solar were added in ${zubau[0]}, ${zahl(zubau[1] / zubauAlt, 1)} times as much as in ${zubau[0] - 10}.`), kennzahl("zubau_ws"), "ember", zubau[0])),
    el("div", { class: "raster" },
      verlaufKarte({ id: "luft", titel: t("Zuwachs des CO₂-Gehalts der Luft", "Rise in atmospheric CO₂"), unter: t(`Anstieg gegenüber ${luftStart[0]} (${zahl(luftStart[1], 0)} ppm), globales Jahresmittel`, `Increase since ${luftStart[0]} (${zahl(luftStart[1], 0)} ppm), global annual mean`), einheit: "ppm", ab: 1979, quellen: ["noaa"], reihen: [{ name: t("Anstieg", "Increase"), farbe: "var(--reihe-1)", punkte: erde.co2_ppm.map(([j, w]) => [j, w - luftStart[1]]) }] }),
      mixKarte(welt.mix)),
    hundertKarte(welt.mix),
    el("h2", { text: t("So geht es besser: Wo es schon gelingt", "How it works: where it already succeeds") }),
    fortschrittKarte(ee), rechnerKarte(welt), vorbildKarte(welt),
    el("p", { class: "notiz" }, t("Zur Erwärmung selbst: ", "On warming itself: "), externerLink("https://data.giss.nasa.gov/gistemp/", "NASA GISTEMP"), t(". Die Reihe ist nur verlinkt, weil dort keine Lizenz genannt ist.", ". The series is linked only, because no licence is stated there.")),
    el("p", {}, el("a", { class: "haupt", href: "#/WLD", text: t("Alle Kennzahlen für die Welt", "All indicators for the world") })));
}

function fortschrittKarte(ee) {
  const jahre = Object.keys(ee).map(Number), ende = jahre.filter((j) => Object.keys(ee[j]).length > 150).at(-1), start = ende - 10;
  const zeilen = Object.keys(ee[ende]).filter((i) => !istAggregat(i) && ee[start]?.[i] !== undefined && (EWA.index.letzte[i].strom_twh?.[1] ?? 0) >= MIN_STROM_TWH)
    .map((i) => [i, ee[start][i], ee[ende][i], ee[ende][i] - ee[start][i]]).sort((a, b) => b[3] - a[3]).slice(0, 10);
  return karteikarte({ id: "fortschritt", titel: t(`Größter Zuwachs an erneuerbarem Strom, ${start} bis ${ende}`, `Largest gains in renewable electricity, ${start} to ${ende}`), unter: t(`Prozentpunkte, Länder ab ${MIN_STROM_TWH} TWh Stromerzeugung`, `Percentage points, countries with at least ${MIN_STROM_TWH} TWh of generation`), quellen: ["ember"], stand: ende,
    zeichne: (f) => fuelle(f, balkenliste(zeilen.map(([i, a, b, d]) => ({ name: landName(i), ziel: `#/${i}`, teile: [{ wert: a, farbe: "var(--stufe-1)" }, { wert: d, farbe: "var(--reihe-1)" }], text: `${zahl(a, 0)} → ${zahl(b, 0)} %` })), 100)),
    tabelle: () => [[t("Land", "Country"), `${start} (%)`, `${ende} (%)`, t("Zuwachs (Prozentpunkte)", "Gain (percentage points)")], zeilen.map(([i, ...w]) => [landName(i), ...w])],
    notiz: t("Hell: Anteil zu Beginn. Kräftig: Zuwachs. In Ländern mit viel Wasserkraft schwankt der Anteil auch mit dem Wetter.", "Light: share at the start. Strong: gain. In countries with much hydropower the share also varies with the weather.") });
}

// Rechnet, wie viel weniger Emissionen entstünden, wenn der Weltstrom so sauber wäre wie im gewählten Land.
function vorbildKarte(welt) {
  const laender = laenderSortiert().filter((i) => !istAggregat(i) && EWA.index.letzte[i]?.co2_intensitaet?.[1] < EWA.index.letzte.WLD.co2_intensitaet[1] && (EWA.index.letzte[i].strom_twh?.[1] ?? 0) >= MIN_STROM_TWH);
  const satz = el("p", { class: "grosssatz", "aria-live": "polite" });
  const zeige = (iso) => {
    const [jahr, wert] = EWA.index.letzte[iso].co2_intensitaet, r = welt.rechner, [weltJahr, heute] = EWA.index.letzte.WLD.co2_intensitaet;
    const stand = jahr === weltJahr ? jahr : `${landName(iso)} ${jahr}, ${t("Welt", "world")} ${weltJahr}`;
    const erspart = (r.strom_twh * (heute - wert)) / 1e6;
    fuelle(satz, el("strong", { text: `${zahl(erspart)} Gt` }), t(` CO₂-Äquivalente weniger im Jahr, wenn der Strom weltweit so sauber wäre wie in diesem Land: ${landName(iso)} (${zahl(wert, 0)} statt ${zahl(heute, 0)} g/kWh, Stand ${stand}).`, ` fewer CO₂ equivalents per year if electricity worldwide were as clean as in this country: ${landName(iso)} (${zahl(wert, 0)} instead of ${zahl(heute, 0)} g/kWh, as of ${stand}).`));
  };
  const start = laender.includes("FRA") ? "FRA" : laender[0];
  zeige(start);
  return el("section", { class: "karteikarte", id: "vorbild" }, el("div", { class: "kartenkopf" }, el("h3", { text: t("Wenn der Strom überall so sauber wäre wie in …", "If electricity everywhere were as clean as in …") }), auswahl(t("Land", "Country"), laender.map((i) => [i, landName(i)]), start, zeige, "vorbildwahl")), satz,
    el("p", { class: "notiz", text: t("Rechenbeispiel zur Einordnung. Welche Quellen ein Land nutzen kann, hängt von Wasser, Wind, Sonne und Netzen ab.", "Illustrative calculation. Which sources a country can use depends on water, wind, sun and grids.") }),
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: Ember` }),
      quellenknopf(() => zeigeQuelle(t("Rechenbeispiel Strommix", "Electricity mix example"), t("Weltweite Stromerzeugung × (CO₂-Intensität der Welt minus CO₂-Intensität des gewählten Landes).", "World electricity generation × (CO₂ intensity of the world minus CO₂ intensity of the chosen country)."), ["ember"], welt.rechner.jahr))));
}

async function ansichtVergleich(ziel, id = "ee_anteil", liste = "DEU,FRA,CHN,USA,WLD") {
  const k = kennzahl(id) ?? EWA.index.kennzahlen[0];
  const iso = [...new Set(liste.split(","))].filter((i) => Object.hasOwn(EWA.index.laender, i)).slice(0, MAX_VERGLEICH);
  const daten = await Promise.all(iso.map((i) => hole(`land/${i}.json`)));
  const gehe = (neuesK, neu) => { location.hash = `#/vergleich/${neuesK}/${neu.join(",")}`; };
  const marken = iso.map((i, n) => el("span", { class: "marke-land" }, el("i", { stil: { background: `var(--reihe-${n + 1})` } }), el("a", { href: `#/${i}`, text: landName(i) }),
    el("button", { type: "button", "aria-label": `${landName(i)} ${t("entfernen", "remove")}`, text: "×", onclick: () => gehe(k.id, iso.filter((x) => x !== i)) })));
  const frei = laenderSortiert().filter((i) => !iso.includes(i));
  fuelle(ziel, el("h1", { text: t("Länder vergleichen", "Compare countries") }), el("p", { class: "vorspann", text: kInfo(k) }),
    el("div", { class: "steuerleiste" }, gruppierteKennzahlen(k.id, (neu) => gehe(neu, iso)),
      iso.length < MAX_VERGLEICH ? auswahl(t("Land hinzufügen", "Add country"), [["", "…"], ...frei.map((i) => [i, landName(i)])], "", (i) => i && gehe(k.id, [...iso, i]), "vergleichwahl") : el("p", { class: "notiz", text: t("Höchstens fünf Länder. Zum Wechseln eines entfernen.", "Up to five countries. Remove one to switch.") })),
    el("div", { class: "marken" }, marken),
    verlaufKarte({ id: "vergleich", titel: kName(k), unter: einheit(k), einheit: einheit(k), stellen: k.stellen, quellen: quellenVon(k), ab: k.quelle === "gcb" ? 1990 : 2000,
      reihen: iso.map((i, n) => ({ name: landName(i), farbe: `var(--reihe-${n + 1})`, punkte: daten[n].reihen[k.id] })) }));
}

async function ansichtRangliste(ziel, id = "ee_anteil") {
  const k = kennzahl(id) ?? EWA.index.kennzahlen[0], jahre = await hole(`karte/${k.id}.json`);
  const jahr = juengstesVollesJahr(jahre);
  let absteigend = k.gut !== "tief" || k.id === "co2_mt";
  let kasten;
  const zeilen = () => Object.entries(jahre[jahr]).filter(([i]) => !istAggregat(i)).sort((a, b) => (absteigend ? b[1] - a[1] : a[1] - b[1]));
  kasten = karteikarte({ id: "rangliste", titel: `${kName(k)}, ${jahr}`, unter: kInfo(k), quellen: quellenVon(k), stand: jahr,
    steuerung: umschalter(t("Reihenfolge", "Order"), [["ab", t("Höchste zuerst", "Highest first")], ["auf", t("Niedrigste zuerst", "Lowest first")]], absteigend ? "ab" : "auf", (m) => { absteigend = m === "ab"; kasten.neuZeichnen(); }),
    zeichne: (f) => fuelle(f, balkenliste(zeilen().map(([i, w]) => ({ name: landName(i), ziel: `#/${i}`, hervor: i === "DEU", teile: [{ wert: w, farbe: "var(--reihe-1)" }], text: wertText(w, k) })))),
    tabelle: () => [[t("Land", "Country"), `${kName(k)} (${einheit(k)})`], zeilen().map(([i, w]) => [landName(i), w])] });
  fuelle(ziel, el("h1", { text: t("Rangliste", "Ranking") }), el("p", { class: "vorspann", text: t("Die Reihenfolge ist eine Sortierung nach Zahlen, keine Bewertung von Ländern.", "The order sorts by numbers and does not rate countries.") }),
    el("div", { class: "steuerleiste" }, gruppierteKennzahlen(k.id, (neu) => { location.hash = `#/rangliste/${neu}`; })), kasten);
}

async function ansichtDaten(ziel) {
  const eingebettet = Boolean(window.EINGEBETTET);
  const nurLinks = [
    ["Agorameter", "https://www.agora-energiewende.de/service/agorameter/"],
    ["Climate Action Tracker", "https://climateactiontracker.org/"],
    ["Electricity Maps", "https://www.electricitymaps.com/"],
    ["Energy-Charts", "https://www.energy-charts.info/"],
    ["ENTSO-E Transparency Platform", "https://transparency.entsoe.eu/"],
    [t("Klimaschutz-Index CCPI", "Climate Change Performance Index"), "https://ccpi.org/"],
    ["IRENA", "https://www.irena.org/Data"],
    [t("Netzausbau, Bundesnetzagentur", "Grid expansion, Bundesnetzagentur"), "https://www.netzausbau.de/"],
    [t("Fachagentur Wind und Solar (Genehmigungsdauern)", "Fachagentur Wind und Solar (permitting times)"), "https://www.fachagentur-wind-solar.de/"],
    [t("SMARD, Netzengpässe 2025", "SMARD, grid congestion 2025"), "https://www.smard.de/page/en/topic-article/5892/220534/volume-of-measures-stable-in-the-year-as-a-whole"],
  ];
  fuelle(ziel, el("h1", { text: t("Daten, Quellen und Lizenzen", "Data, sources and licences") }),
    el("p", { class: "vorspann", text: t(`Die Länderdaten stammen aus Quellen, die Darstellung und Weitergabe erlauben. Aus einigen weiteren Veröffentlichungen sind nur einzelne Werte genannt, das steht jeweils bei der Lizenz. Abgerufen am ${datumText(EWA.index.abruf)}.`, `The country data come from sources that permit display and redistribution. From some other publications only individual values are quoted, as noted under the licence. Retrieved on ${datumText(EWA.index.abruf)}.`) }),
    eingebettet ? null : el("p", {}, el("a", { class: "haupt", href: "daten/energiewende-weltatlas.csv", download: true, text: t("Alle Länderdaten als CSV laden", "Download all country data as CSV") }), " ", el("a", { href: "daten/QUELLEN.txt", text: t("Quellen und Lizenzen zur CSV", "Sources and licences for the CSV") })),
    el("div", { class: "raster" }, Object.entries(EWA.index.quellen).map(([id, q]) => el("section", { class: "karteikarte" }, el("h3", { text: q.name }), quellenAngaben(id)))),
    el("h2", { text: t("Kennzahlen", "Indicators") }),
    datentabelle([t("Kennzahl", "Indicator"), t("Einheit", "Unit"), t("Bedeutung", "Meaning"), t("Quelle", "Source")], EWA.index.kennzahlen.map((k) => [kName(k), einheit(k), kInfo(k), quellenVon(k).map((q) => EWA.index.quellen[q].name).join(", ")])),
    el("h2", { text: t("Nur verlinkt", "Linked only") }), el("p", { text: t("Diese Werkzeuge sind nützlich, ihre Daten sind hier wegen eingeschränkter oder ungeklärter Bedingungen nicht übernommen.", "These tools are useful, but their data are not included because of restrictive or unclear terms.") }),
    el("ul", {}, nurLinks.map(([name, url]) => el("li", {}, externerLink(url, name)))),
    el("p", { class: "notiz", text: t("Eigene Aufbereitung unter CC BY 4.0, soweit die jeweilige Quelle es erlaubt. Kein Tracking, keine Cookies. Sprache und Farbschema werden nur auf diesem Gerät gespeichert.", "Own processing under CC BY 4.0 as far as the respective source permits. No tracking, no cookies. Language and colour scheme are stored on this device only.") }));
}
