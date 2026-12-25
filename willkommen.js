// Startseite: Ziel des Weltatlas, drei Schritte dorthin und die Anwendungshilfe.
"use strict";
// Das gewählte Land gilt, bis die Seite geschlossen wird, damit alle drei Schritte beim selben Land bleiben.
const LADEHINWEIS_NACH_MS = 400;
// Das zuletzt gewählte Land gilt für das ganze Menü, bis die Seite geschlossen wird.
const START = { land: "DEU", gewaehlt: false };
function merkeLand(iso) { START.land = iso; START.gewaehlt = true; }

// Kurze Antwort für das gewählte Land: ein Satz und ein Balken von 0 bis 100.
function kurzantwort(iso, reihe) {
  const neu = letzterWert(reihe);
  if (!neu) return el("div", {}, el("h2", { text: landName(iso) }), el("p", { text: t("Für dieses Gebiet liegen keine Stromdaten vor.", "There are no electricity data for this area.") }));
  const alt = wertImJahr(reihe, neu[0] - 10), rund = (w) => (w > 0 && w < 1 ? t("weniger als 1", "less than 1") : w > 99 && w < 99.95 ? t("fast 100", "almost 100") : zahl(w, 0)), anteil = rund(neu[1]), satzanfang = anteil[0].toUpperCase() + anteil.slice(1);
  return el("div", {}, el("h2", { text: landName(iso) }),
    el("p", { class: "grosssatz" }, el("strong", { text: t(`${satzanfang} von 100`, `${satzanfang} out of 100`) }), " ", t(`Kilowattstunden Strom kamen ${neu[0]} aus erneuerbaren Quellen wie Wind, Sonne und Wasser.`, `kilowatt-hours of electricity came from renewable sources such as wind, sun and water in ${neu[0]}.`)),
    el("div", { class: "fortschritt gross", "aria-hidden": "true" }, el("i", { style: `width:${Math.min(100, neu[1])}%` })),
    alt === null ? null : el("p", { class: "leise", text: t(`Zehn Jahre zuvor waren es ${rund(alt)}.`, `Ten years earlier it was ${rund(alt)}.`) }));
}

const schrittkarte = (nummer, symbol, frage, text, ziel, knopf) => el("li", { class: "karteikarte schritt" },
  el("div", { class: "schrittkopf" }, el("b", { class: "schrittnummer", text: nummer }), symbolBild(symbol, "var(--akzent)")),
  el("h2", { text: frage }), el("p", { text }), el("a", { class: "haupt", href: ziel, text: knopf }));

function hilfeListe(iso) {
  const lage = istAggregat(iso) ? "DEU" : iso;
  return [
    ["#/fragen", t("kurze Antworten auf häufige Fragen lesen", "read short answers to common questions")],
    ["#/karte", t("alle Länder auf einer Karte sehen", "see all countries on a map")],
    ["#/kraftwerke", t("sehen, wo Kraftwerke stehen", "see where power plants are")],
    ["#/handel", t("sehen, welches Land Strom einkauft und welches verkauft", "see which countries buy electricity and which sell it")],
    ["#/vergleich", t("Länder miteinander vergleichen", "compare countries")],
    [`#/rechner/${iso}`, t("ausrechnen, was Wind und Sonne ersetzen können", "work out what wind and sun can replace")],
    ["#/erde", t("wissen, wie es der Erde geht", "know how the Earth is doing")],
    [`#/lage/${lage}`, t(`einen Überblick für Politik und Verwaltung ausdrucken (${landName(lage)})`, `print an overview for policymakers (${landName(lage)})`)],
    [`#/studien/${iso}`, t("Berichte, Analysen und Studien zu einem Land finden", "find reports, analyses and studies on a country")],
    ["#/daten", t("prüfen, woher die Zahlen kommen", "check where the numbers come from")],
  ];
}

function anwendungshilfe(iso) {
  const begriffe = [
    [t("Kilowattstunde (kWh)", "Kilowatt-hour (kWh)"), t("Eine Menge Strom. Ein Gerät mit 1.000 Watt verbraucht sie in einer Stunde.", "An amount of electricity. A 1,000 watt appliance uses it in one hour.")],
    [t("Terawattstunde (TWh)", "Terawatt-hour (TWh)"), t("Eine Milliarde Kilowattstunden. Damit misst man den Strom ganzer Länder.", "One billion kilowatt-hours. Used to measure the electricity of whole countries.")],
    [t("Gigawatt (GW)", "Gigawatt (GW)"), t("Die Leistung: wie viel Strom Anlagen gleichzeitig höchstens liefern können. Ein Gigawatt sind eine Million Kilowatt.", "Capacity: how much power plants can deliver at once at most. One gigawatt is one million kilowatts.")],
    [t("Fossil", "Fossil"), t("Kohle, Gas und Öl. Beim Verbrennen entsteht CO₂, das die Erde erwärmt.", "Coal, gas and oil. Burning them releases CO₂, which warms the Earth.")],
    [t("CO₂-Äquivalente", "CO₂ equivalents"), t("Alle Treibhausgase, umgerechnet auf die Wirkung von CO₂.", "All greenhouse gases, converted to the effect of CO₂.")]];
  return el("section", { class: "karteikarte", id: "hilfe" }, el("h2", { text: t("Hilfe", "Help") }),
    el("h3", { text: t("Ich möchte …", "I want to …") }), el("ul", { class: "wunschliste" }, hilfeListe(iso).map(([ziel, text]) => el("li", {}, el("a", { href: ziel, text })))),
    el("details", {}, el("summary", { text: t("So wird der Weltatlas bedient", "How to use the atlas") }), el("ul", {}, [
      t("Diagramm antippen: Der genaue Wert erscheint.", "Tap a chart: the exact value appears."),
      t("Land auf der Weltkarte antippen: Der Wert erscheint unter der Karte, „Land ansehen“ öffnet die Seite dazu.", "Tap a country on the world map: its value appears below the map, “View country” opens its page."),
      t("Land wechseln: oben auf der jeweiligen Seite im Feld „Land wählen“.", "Change country: in the “Choose country” field at the top of the page."),
      t("„Tabelle“ zeigt die Zahlen hinter einem Diagramm, „CSV“ lädt sie für Excel herunter.", "“Table” shows the numbers behind a chart, “CSV” downloads them for Excel."),
      t("„Quelle und Lizenz“ sagt, woher eine Zahl stammt.", "“Source and licence” says where a number comes from."),
      t("Mit einem Tipp auf den Namen „Energiewende-Weltatlas“ geht es immer hierher zurück.", "Tap the name “Energiewende-Weltatlas” to return here at any time.")].map((text) => el("li", { text })))),
    el("details", {}, el("summary", { text: t("Fünf Begriffe, einfach erklärt", "Five terms, simply explained") }), el("dl", { class: "begriffe" }, begriffe.map(([wort, text]) => el("div", {}, el("dt", { text: wort }), el("dd", { text }))))));
}

async function ansichtStart(ziel) {
  const bereich = el("div", { id: "startbereich" });
  const feld = () => wahl.querySelector("select");
  const zeigeLand = async (iso) => {
    const land = await hole(`land/${iso}.json`);
    // Wer schnell umschaltet, soll nicht die Antwort des vorigen Landes sehen.
    if (feld().value !== iso) return;
    const hatStrom = Boolean(letzterWert(land.reihen.ee_anteil));
    fuelle(bereich, el("section", { class: "karteikarte", id: "kurzantwort", "aria-live": "polite" }, kurzantwort(iso, land.reihen.ee_anteil), !hatStrom ? null : el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: Ember` }), quellenknopf(() => zeigeQuelle(t("Erneuerbare am Strom", "Renewables in electricity"), t("Anteil erneuerbarer Quellen an der Stromerzeugung, gerundet.", "Share of renewable sources in electricity generation, rounded."), ["ember"], letzterWert(land.reihen.ee_anteil)?.[0])))),
      el("ol", { class: "schritte" },
        schrittkarte(1, "blitz", t("Wo stehen wir?", "Where do we stand?"), hatStrom ? t(`${landName(iso)}: Strom, CO₂ und Ausbau in Bildern.`, `${landName(iso)}: electricity, CO₂ and expansion in pictures.`) : t(`${landName(iso)}: alles, wozu Daten vorliegen.`, `${landName(iso)}: everything for which data exist.`), `#/${iso}`, t("Lage ansehen", "See the situation")),
        schrittkarte(2, "windrad", t("Was hilft?", "What helps?"), t("Was passiert, wenn der Ausbau so weitergeht oder schneller wird.", "What happens if expansion continues as it is or speeds up."), `#/wege/${iso}`, t("Lösungen ansehen", "See solutions")),
        schrittkarte(3, "mensch", t("Was kann ich tun?", "What can I do?"), t("Wohnen, Wege und Essen einstellen und sehen, was am meisten bringt. Gerechnet mit Werten für Deutschland.", "Set housing, travel and food and see what makes the biggest difference. Uses values for Germany."), "#/ich", t("Einfluss berechnen", "Calculate my impact"))),
      anwendungshilfe(iso));
  };
  const wechsle = async (iso) => {
    merkeLand(iso);
    rahmenBeschriften("start");
    // Dauert das Laden, sollen unter dem neuen Namen nicht die Zahlen des alten Landes stehen.
    const warten = setTimeout(() => { if (feld().value === iso) fuelle(bereich, el("p", { class: "karteikarte", role: "status", text: t(`${landName(iso)} wird geladen …`, `Loading ${landName(iso)} …`) })); }, LADEHINWEIS_NACH_MS);
    try { await zeigeLand(iso); } catch (fehler) {
      console.error(fehler);
      if (feld().value === iso) fuelle(bereich, el("section", { class: "karteikarte", role: "alert" }, el("p", { text: t(`Die Daten für ${landName(iso)} konnten nicht geladen werden. Bitte die Verbindung prüfen.`, `The data for ${landName(iso)} could not be loaded. Please check the connection.`) }), el("button", { type: "button", class: "haupt", text: t("Neu laden", "Reload"), onclick: () => wechsle(iso) })));
    } finally { clearTimeout(warten); }
  };
  const wahl = auswahl(t("Land wählen", "Choose country"), laenderSortiert().map((i) => [i, landName(i)]), START.land, wechsle, "startland");
  fuelle(ziel, el("div", { class: "landkopf" }, el("div", {}, el("h1", { text: t("Wie weit ist die Energiewende?", "How far along is the energy transition?") }),
    el("p", { class: "vorspann", id: "ziel" }, el("strong", { text: t("Das Ziel: ", "The goal: ") }), t("In drei Schritten verstehen, wo ein Land steht, was hilft und was jeder selbst tun kann.", "Understand in three steps where a country stands, what helps and what each of us can do."), " ", el("a", { href: "#hilfe", text: t("Zur Hilfe", "Go to help"), onclick: (e) => { e.preventDefault(); document.getElementById("hilfe")?.scrollIntoView(); } }))), wahl), bereich);
  await zeigeLand(START.land);
}
