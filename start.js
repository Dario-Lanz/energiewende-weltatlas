// Startet die Seite: Navigation, Direktlinks, Sprache und Farbschema.
"use strict";
const ANSICHTEN = { start: ansichtStart, karte: ansichtKarte, erde: ansichtErde, vergleich: ansichtVergleich, rangliste: ansichtRangliste, daten: ansichtDaten, rechner: ansichtRechner, kraftwerke: ansichtKraftwerke, wege: ansichtWege, ich: ansichtIch, studien: ansichtStudien, fragen: ansichtFragen, lage: ansichtLage, handel: ansichtHandel, mehr: ansichtMehr };
const WEITERE = new Set(["erde", "fragen", "lage", "studien", "vergleich", "rangliste", "daten"]);
// Ansichten, deren Adresse an zweiter Stelle ein Land nennen kann.
const MIT_LAND = new Set(["wege", "lage", "studien", "rechner", "handel"]);
let laufendeAnsicht = 0;
// Merkt sich je Verlaufseintrag die Leseposition, damit „Zurück“ an die alte Stelle führt.
const LESESTELLEN = new Map();
let verlaufsnummer, gezeichnet;

// Übersicht der übrigen Ansichten, damit das Menü kurz bleibt.
function ansichtMehr(ziel) {
  const kacheln = [["fragen", "mensch", t("Häufige Fragen", "Common questions"), t("Vögel, Flaute, Kosten, Stromausfall: kurze Antworten mit Quelle.", "Birds, lulls, costs, power cuts: short answers with sources.")],
    ["handel", "blitz", t("Stromhandel", "Electricity trade"), t("Welches Land Strom einkauft, welches verkauft, und wer Deutschland beliefert.", "Which country buys electricity, which sells it, and who supplies Germany.")],
    ["erde", "wolke", t("Erde", "Earth"), t("CO₂ in der Luft, Erwärmung und Strom weltweit.", "CO₂ in the air, warming and electricity worldwide.")],
    ["lage", "fabrik", t("Lagebild für Politik und Verwaltung", "Briefing for policymakers"), t("Je Land zum Ausdrucken: Stand, größte Quellen, Möglichkeiten.", "Printable, per country: status, largest sources, options.")],
    ["studien", "einkauf", t("Berichte und Studien", "Reports and studies"), t("Amtliche Berichte, Analysen, Länderprofile und neue Forschung zu jedem Land.", "Official reports, analyses, country profiles and new research on every country.")],
    ["vergleich", "haus", t("Vergleich", "Compare"), t("Bis zu fünf Länder nebeneinander.", "Up to five countries side by side.")],
    ["rangliste", "windrad", t("Rangliste", "Ranking"), t("Alle Länder nach einer Kennzahl geordnet.", "All countries sorted by one indicator.")],
    ["daten", "blitz", t("Quellen", "Sources"), t("Woher jede Zahl stammt, mit Lizenz und Download.", "Where every number comes from, with licence and download.")]];
  fuelle(ziel, el("h1", { text: t("Mehr entdecken", "Discover more") }), el("div", { class: "raster" }, kacheln.map(([id, symbol, name, text]) => el("a", { class: "karteikarte kachellink", href: `#/${id}${START.gewaehlt && (id === "studien" || (id === "lage" && !istAggregat(START.land))) ? `/${START.land}` : ""}` }, symbolBild(symbol, "var(--akzent)"), el("div", {}, el("strong", { text: name }), el("span", { text }))))));
}

function merke(schluessel, wert) {
  try { localStorage.setItem(`weltatlas-${schluessel}`, wert); } catch { /* Speicher gesperrt: Einstellung gilt nur bis zum Schließen. */ }
}

function erinnere(schluessel) {
  try { return localStorage.getItem(`weltatlas-${schluessel}`); } catch { return null; }
}

function rahmenBeschriften(teil) {
  document.documentElement.lang = EWA.sprache;
  const punkte = [["start", "#/", t("Start", "Start")], ["DEU", `#/${START.land}`, t("Länder", "Countries")], ["karte", "#/karte", t("Karte", "Map")], ["wege", START.gewaehlt ? `#/wege/${START.land}` : "#/wege", t("Lösungen", "Solutions")], ["ich", "#/ich", t("Mein Einfluss", "My impact")], ["rechner", START.gewaehlt && !istAggregat(START.land) ? `#/rechner/${START.land}` : "#/rechner", t("Rechner", "Calculator")], ["mehr", "#/mehr", t("Mehr", "More")]];
  const aktiv = teil === "kraftwerke" || teil === "handel" ? "karte" : WEITERE.has(teil) ? "mehr" : ANSICHTEN[teil] ? teil : "DEU";
  fuelle(document.getElementById("navigation"), ...punkte.map(([id, ziel, name]) => el("a", { href: ziel, "aria-current": id === aktiv ? "page" : null, text: name })));
  // Auf dem Handy ist das Menü breiter als der Schirm: Der aktive Punkt rückt ins Bild, die Seite selbst bleibt stehen.
  const leiste = document.getElementById("navigation"), punkt = leiste.querySelector("[aria-current]");
  if (punkt) leiste.scrollLeft = punkt.offsetLeft - leiste.offsetLeft - (leiste.clientWidth - punkt.offsetWidth) / 2;
  const dunkel = getComputedStyle(document.documentElement).colorScheme.includes("dark");
  const sprache = document.getElementById("sprache"), schema = document.getElementById("farbschema");
  sprache.textContent = t("English", "Deutsch");
  sprache.lang = t("en", "de");
  schema.textContent = dunkel ? t("Hell", "Light") : t("Dunkel", "Dark");
  document.getElementById("sprung").textContent = t("Zum Inhalt", "Skip to content");
  fuelle(document.getElementById("fuss"), el("p", {}, `${t("Daten abgerufen am", "Data retrieved on")} ${datumText(EWA.index.abruf)}. `, el("a", { href: "#/daten", text: t("Alle Quellen und Lizenzen", "All sources and licences") }), `. ${t("Kein Tracking.", "No tracking.")}`), el("p", { class: "urheber", text: urheberText() }));
}

function wechsleAnsicht() {
  // Lädt die Ansicht noch, gehört die Stelle auf dem Schirm zur Seite davor.
  if (gezeichnet === verlaufsnummer) LESESTELLEN.set(verlaufsnummer, window.scrollY);
  const bekannt = history.state?.nummer;
  verlaufsnummer = bekannt ?? verlaufsnummer + 1;
  if (bekannt === undefined) history.replaceState({ nummer: verlaufsnummer }, "");
  return zeige(true, bekannt === undefined ? undefined : LESESTELLEN.get(bekannt));
}

async function zeige(fokus, stelle) {
  const nummer = ++laufendeAnsicht;
  let teile;
  try {
    teile = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/").filter(Boolean);
  } catch (fehler) {
    if (!(fehler instanceof URIError)) throw fehler;
    teile = ["ungueltig"];
  }
  const [erster = "start", ...rest] = teile;
  const iso = erster.toUpperCase();
  const ziel = document.getElementById("inhalt");
  // Jede Ansicht zeichnet in eine eigene Fläche, damit ein schneller Wechsel keine ältere Antwort anzeigt.
  const flaeche = el("div", { class: "ansicht" });
  versteckeHinweis();
  const genannt = MIT_LAND.has(erster) ? (rest[0] ?? "").toUpperCase() : iso;
  if (Object.hasOwn(EWA.index.laender, genannt)) merkeLand(genannt);
  rahmenBeschriften(erster);
  try {
    if (Object.hasOwn(ANSICHTEN, erster)) await ANSICHTEN[erster](flaeche, ...rest);
    else if (Object.hasOwn(EWA.index.laender, iso)) await ansichtLand(flaeche, iso);
    else fuelle(flaeche, el("h1", { text: t("Nicht gefunden", "Not found") }), el("p", {}, t("Diese Adresse gibt es nicht. ", "This address does not exist. "), el("a", { href: "#/", text: t("Zur Startseite", "Go to the start page") })));
  } catch (fehler) {
    console.error(fehler);
    fuelle(flaeche, el("h1", { text: t("Daten nicht erreichbar", "Data not available") }), el("p", { text: t("Die Daten konnten nicht geladen werden. Bitte die Verbindung prüfen und neu laden.", "The data could not be loaded. Please check the connection and reload.") }), el("button", { type: "button", class: "haupt", text: t("Neu laden", "Reload"), onclick: () => zeige() }));
  }
  if (nummer !== laufendeAnsicht) return;
  fuelle(ziel, flaeche);
  gezeichnet = verlaufsnummer;
  document.title = `${flaeche.querySelector("h1")?.textContent ?? ""} | Energiewende-Weltatlas`;
  const abschnitt = rest[0] && (erster === "fragen" ? document.getElementById(`frage-${rest[0]}`) : Object.hasOwn(ANSICHTEN, erster) ? null : document.getElementById(rest[0]));
  if (fokus) ziel.focus({ preventScroll: true });
  requestAnimationFrame(() => requestAnimationFrame(() => (abschnitt && stelle === undefined ? abschnitt.scrollIntoView() : window.scrollTo({ top: stelle ?? 0, behavior: "instant" }))));
}

async function starte() {
  const schema = erinnere("farbschema");
  if (schema) document.documentElement.dataset.theme = schema;
  EWA.sprache = erinnere("sprache") === "en" ? "en" : "de";
  try { EWA.index = await hole("index.json"); } catch (fehler) {
    console.error(fehler);
    fuelle(document.getElementById("inhalt"), el("p", { text: "Die Daten konnten nicht geladen werden. / The data could not be loaded." }));
    return;
  }
  document.getElementById("sprache").addEventListener("click", () => { EWA.sprache = EWA.sprache === "de" ? "en" : "de"; merke("sprache", EWA.sprache); zeige(); });
  document.getElementById("farbschema").addEventListener("click", () => {
    const neu = getComputedStyle(document.documentElement).colorScheme.includes("dark") ? "light" : "dark";
    document.documentElement.dataset.theme = neu; merke("farbschema", neu); rahmenBeschriften(location.hash.split("/")[1] || "start");
  });
  // Die Uhrzeit als Anfang hält Einträge von vor dem Neuladen auseinander.
  history.scrollRestoration = "manual";
  verlaufsnummer = Date.now();
  history.replaceState({ nummer: verlaufsnummer }, "");
  window.addEventListener("hashchange", wechsleAnsicht);
  document.getElementById("sprung").addEventListener("click", (e) => { e.preventDefault(); document.getElementById("inhalt").focus(); });
  // Gedruckt wird immer hell, sonst stünde helle Schrift auf weißem Papier.
  let schemaVorDruck;
  window.addEventListener("beforeprint", () => { schemaVorDruck = document.documentElement.dataset.theme; document.documentElement.dataset.theme = "light"; });
  window.addEventListener("afterprint", () => { if (schemaVorDruck) document.documentElement.dataset.theme = schemaVorDruck; else delete document.documentElement.dataset.theme; });
  let warten, breite = innerWidth;
  window.addEventListener("resize", () => { if (innerWidth === breite) return; breite = innerWidth; clearTimeout(warten); warten = setTimeout(() => document.querySelectorAll(".karteikarte").forEach((k) => k.neuZeichnen?.()), 150); });
  await zeige();
}
starte();
