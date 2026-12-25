// Lagebild: eine druckbare Seite je Land für Entscheidende, mit Stand, Tempo, Quellen und Möglichkeiten.
"use strict";
const LAGE_JAHRE = 10;
const AEHNLICH_PUNKTE = 10;

// Länder, die vor zehn Jahren einen ähnlichen Anteil erneuerbaren Stroms hatten und seither stärker zugelegt haben.
function aehnlicheLaender(iso, ee) {
  const ende = juengstesVollesJahr(ee), start = ende - LAGE_JAHRE, eigen = ee[start]?.[iso];
  if (eigen === undefined || ee[ende][iso] === undefined) return null;
  const zeilen = Object.keys(ee[ende]).filter((i) => i !== iso && !istAggregat(i) && ee[start][i] !== undefined && Math.abs(ee[start][i] - eigen) <= AEHNLICH_PUNKTE && (EWA.index.letzte[i].strom_twh?.[1] ?? 0) >= MIN_STROM_TWH)
    .map((i) => ({ iso: i, start: ee[start][i], ende: ee[ende][i] })).filter((z) => z.ende - z.start > Math.max(0, ee[ende][iso] - eigen)).sort((a, b) => (b.ende - b.start) - (a.ende - a.start)).slice(0, 5);
  return { start, ende, zeilen, eigen: { iso, start: eigen, ende: ee[ende][iso] } };
}

async function ansichtLage(ziel, isoText = "DEU") {
  const iso = Object.hasOwn(EWA.index.laender, isoText.toUpperCase()) ? isoText.toUpperCase() : "DEU";
  const [land, ee, werke] = await Promise.all([hole(`land/${iso}.json`), hole("karte/ee_anteil.json"), hole("kraftwerke/welt.json")]);
  const liste = Object.hasOwn(werke.laender, iso) ? await hole(`kraftwerke/${iso}.json`) : [], r = land.reihen, lage = ausgangslage(land.mix), aehnlich = aehnlicheLaender(iso, ee), rechenbar = lage?.fossil > 0 && lage.zuwachs > 0;
  const saetze = [kurzfassung(iso, r)], anteil = letzterWert(r.ee_anteil), gesamt = liste.reduce((s, k) => s + k[KW.kt], 0), top = liste.slice(0, 5), topAnteil = top.reduce((s, k) => s + k[KW.kt], 0) / gesamt;
  if (rechenbar) {
    const jahr = zieljahr(lage, 1, 0), doppelt = zieljahr(lage, 2, 0), oder = (j) => (j ? t(`im Jahr ${j}`, `in ${j}`) : t(`erst nach ${lage.jahr + WEGE_JAHRE}`, `only after ${lage.jahr + WEGE_JAHRE}`));
    saetze.push(t(`Beim Tempo der letzten ${JAHRE_FUER_TEMPO} Jahre wäre der Strom aus Kohle, Gas und Öl rechnerisch ${oder(jahr)} ersetzt, bei doppeltem Tempo ${oder(doppelt)}.`, `At the pace of the last ${JAHRE_FUER_TEMPO} years, electricity from coal, gas and oil would be replaced on paper ${oder(jahr)}, at twice the pace ${oder(doppelt)}.`));
  }
  const fehlend = KACHELN.filter((id) => !r[id]?.length).map((id) => kName(kennzahl(id)));
  fuelle(ziel, el("div", { class: "landkopf" }, el("div", {}, el("h1", { text: `${t("Lagebild", "Briefing")}: ${landName(iso)}` }), el("p", { class: "vorspann", text: t("Das Wichtigste für Entscheidungen auf einen Blick: Stand, größte Quellen, Möglichkeiten.", "The essentials for decision-making at a glance: status, largest sources, options.") })),
    el("div", { class: "druckaus" }, auswahl(t("Land wählen", "Choose country"), laenderSortiert().filter((i) => !istAggregat(i)).map((i) => [i, landName(i)]), iso, (i) => { location.hash = `#/lage/${i}`; }, "lageland"), el("button", { type: "button", class: "haupt", text: t("Drucken oder als PDF sichern", "Print or save as PDF"), onclick: () => window.print() }))),
    el("section", { class: "karteikarte", id: "lage-kurz" }, el("h2", { text: t("1. Wo steht das Land?", "1. Where does the country stand?") }), saetze.map((s) => el("p", { text: s })), el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quellen", "Sources")}: Ember, Global Carbon Budget` }), quellenknopf(() => zeigeQuelle(t("Lagebild", "Briefing"), null, ["ember", "gcb"], anteil?.[0])))),
    el("div", { class: "kacheln" }, KACHELN.map((id) => kachel(kennzahl(id), r[id]))),
    land.mix?.jahre.length ? hundertKarte(land.mix) : null,
    top.length ? karteikarte({ id: "lage-quellen", titel: t("2. Wo entstehen die meisten Emissionen beim Strom?", "2. Where do most power sector emissions arise?"), unter: t(`Die ${top.length} größten von ${zahl(liste.length, 0)} erfassten Kraftwerken verursachen ${zahl(topAnteil * 100, 0)} % der Emissionen aller hier erfassten fossilen Kraftwerke.`, `The ${top.length} largest of ${zahl(liste.length, 0)} recorded plants cause ${zahl(topAnteil * 100, 0)}% of the emissions of all fossil plants recorded here.`), quellen: ["climatetrace"], stand: werke.jahr,
      zeichne: (f) => fuelle(f, balkenliste(top.map((k) => ({ name: k[KW.name], ziel: `#/rechner/${iso}/${k[KW.traeger]}/${k[KW.id]}`, teile: [{ wert: k[KW.kt], farbe: farbe(k[KW.traeger]) }], text: co2Text(k[KW.kt]) })))),
      tabelle: () => [[t("Kraftwerk", "Plant"), t("Emissionen (t)", "Emissions (t)"), t("Strom (GWh)", "Electricity (GWh)")], top.map((k) => [k[KW.name], Math.round(k[KW.kt] * 1000), k[KW.gwh]])], notiz: hinweisSchaetzung() }) : null,
    rechenbar ? el("h2", { text: t("3. Was bewirkt mehr Tempo?", "3. What does a faster pace achieve?") }) : null, rechenbar ? tempoKarte(iso, lage) : null,
    aehnlich && !aehnlich.zeilen.length ? el("section", { class: "karteikarte", id: "lage-aehnlich" }, el("h2", { text: t("4. Länder mit ähnlichem Start", "4. Countries with a similar starting point") }), el("p", { text: t(`Verglichen werden Länder mit mindestens ${MIN_STROM_TWH} TWh Strom im Jahr. Von denen mit ähnlichem Anteil im Jahr ${aehnlich.start} (höchstens ${AEHNLICH_PUNKTE} Prozentpunkte Abstand) hat bis ${aehnlich.ende} keines stärker zugelegt.`, `Only countries with at least ${MIN_STROM_TWH} TWh of electricity per year are compared. Of those with a similar share in ${aehnlich.start} (within ${AEHNLICH_PUNKTE} percentage points), none grew faster by ${aehnlich.ende}.`) }), el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: Ember` }), quellenknopf(() => zeigeQuelle(t("Länder mit ähnlichem Start", "Countries with a similar starting point"), null, ["ember"], aehnlich.ende)))) : null,
    aehnlich?.zeilen.length ? karteikarte({ id: "lage-aehnlich", titel: t("4. Wo lief es bei ähnlichem Start schneller voran?", "4. Where did a similar starting point lead to faster growth?"), unter: t(`Länder, die ${aehnlich.start} einen ähnlichen Anteil an erneuerbarem Strom hatten (höchstens ${AEHNLICH_PUNKTE} Prozentpunkte Abstand) und mindestens ${MIN_STROM_TWH} TWh Strom im Jahr erzeugen.`, `Countries with a similar share of renewable electricity in ${aehnlich.start} (within ${AEHNLICH_PUNKTE} percentage points) that generate at least ${MIN_STROM_TWH} TWh per year.`), quellen: ["ember"], stand: aehnlich.ende,
      zeichne: (f) => fuelle(f, balkenliste([aehnlich.eigen, ...aehnlich.zeilen].map((z) => ({ name: landName(z.iso), ziel: `#/lage/${z.iso}`, hervor: z.iso === iso, teile: [{ wert: Math.min(z.start, z.ende), farbe: "var(--stufe-1)" }, { wert: z.ende - z.start, farbe: "var(--reihe-1)" }], text: `${zahl(z.start, 0)} → ${zahl(z.ende, 0)} %` })), 100)),
      tabelle: () => [[t("Land", "Country"), `${aehnlich.start} (%)`, `${aehnlich.ende} (%)`], [aehnlich.eigen, ...aehnlich.zeilen].map((z) => [landName(z.iso), z.start, z.ende])], notiz: t("Das ist keine Bewertung. Wasser, Wind, Sonne, Netze und Einkommen unterscheiden sich von Land zu Land. Auch das Wetter eines Jahres verändert den Anteil.", "This is not a rating. Water, wind, sun, grids and income differ from country to country. The weather in a given year also changes the share.") }) : null,
    el("section", { class: "karteikarte" }, el("h2", { text: t("Was hier fehlt", "What is missing here") }), el("p", { text: t("Kosten, Arbeitsplätze, Netze und Gesetze des Landes sind nicht enthalten. Für eine Entscheidung sind sie nötig.", "Costs, jobs, grids and national laws are not included. They are needed for a decision.") + (fehlend.length ? ` ${t("Keine Daten gibt es zu", "No data are available on")}: ${fehlend.join(", ")}.` : "") })),
    berichteKarte(iso),
    el("p", { class: "druckaus" }, el("a", { class: "haupt", href: `#/wege/${iso}`, text: t("Zu den Lösungen", "To the solutions") })));
}
