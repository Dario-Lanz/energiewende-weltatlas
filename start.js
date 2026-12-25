// Startet die Seite: Navigation, Direktlinks, Sprache und Farbschema.
"use strict";
const ANSICHTEN = { karte: ansichtKarte, erde: ansichtErde, vergleich: ansichtVergleich, rangliste: ansichtRangliste, daten: ansichtDaten, rechner: ansichtRechner };
let laufendeAnsicht = 0;

function merke(schluessel, wert) {
  try { localStorage.setItem(`weltatlas-${schluessel}`, wert); } catch { /* Speicher gesperrt: Einstellung gilt nur bis zum Schließen. */ }
}

function erinnere(schluessel) {
  try { return localStorage.getItem(`weltatlas-${schluessel}`); } catch { return null; }
}

function rahmenBeschriften(teil) {
  document.documentElement.lang = EWA.sprache;
  const punkte = [["DEU", "#/DEU", t("Länder", "Countries")], ["karte", "#/karte", t("Karte", "Map")], ["erde", "#/erde", t("Erde", "Earth")], ["rechner", "#/rechner", t("Rechner", "Calculator")], ["vergleich", "#/vergleich", t("Vergleich", "Compare")], ["rangliste", "#/rangliste", t("Rangliste", "Ranking")], ["daten", "#/daten", t("Quellen", "Sources")]];
  const aktiv = ANSICHTEN[teil] ? teil : "DEU";
  fuelle(document.getElementById("navigation"), ...punkte.map(([id, ziel, name]) => el("a", { href: ziel, "aria-current": id === aktiv ? "page" : null, text: name })));
  const dunkel = getComputedStyle(document.documentElement).colorScheme.includes("dark");
  const sprache = document.getElementById("sprache"), schema = document.getElementById("farbschema");
  sprache.textContent = t("English", "Deutsch");
  sprache.lang = t("en", "de");
  schema.textContent = dunkel ? t("Hell", "Light") : t("Dunkel", "Dark");
  document.getElementById("sprung").textContent = t("Zum Inhalt", "Skip to content");
  fuelle(document.getElementById("fuss"), el("p", {}, `${t("Daten abgerufen am", "Data retrieved on")} ${datumText(EWA.index.abruf)}. `, el("a", { href: "#/daten", text: t("Alle Quellen und Lizenzen", "All sources and licences") }), `. ${t("Kein Tracking.", "No tracking.")}`), el("p", { class: "urheber", text: urheberText() }));
}

async function zeige(fokus) {
  const nummer = ++laufendeAnsicht;
  let teile;
  try {
    teile = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/").filter(Boolean);
  } catch (fehler) {
    if (!(fehler instanceof URIError)) throw fehler;
    teile = ["ungueltig"];
  }
  const [erster = "DEU", ...rest] = teile;
  const iso = erster.toUpperCase();
  const ziel = document.getElementById("inhalt");
  // Jede Ansicht zeichnet in eine eigene Fläche, damit ein schneller Wechsel keine ältere Antwort anzeigt.
  const flaeche = el("div", { class: "ansicht" });
  versteckeHinweis();
  rahmenBeschriften(erster);
  try {
    if (Object.hasOwn(ANSICHTEN, erster)) await ANSICHTEN[erster](flaeche, ...rest);
    else if (Object.hasOwn(EWA.index.laender, iso)) await ansichtLand(flaeche, iso);
    else fuelle(flaeche, el("h1", { text: t("Nicht gefunden", "Not found") }), el("p", {}, t("Diese Adresse gibt es nicht. ", "This address does not exist. "), el("a", { href: "#/DEU", text: t("Zu Deutschland", "Go to Germany") })));
  } catch (fehler) {
    console.error(fehler);
    fuelle(flaeche, el("h1", { text: t("Daten nicht erreichbar", "Data not available") }), el("p", { text: t("Die Daten konnten nicht geladen werden. Bitte die Verbindung prüfen und neu laden.", "The data could not be loaded. Please check the connection and reload.") }), el("button", { type: "button", class: "haupt", text: t("Neu laden", "Reload"), onclick: () => zeige() }));
  }
  if (nummer !== laufendeAnsicht) return;
  fuelle(ziel, flaeche);
  document.title = `${flaeche.querySelector("h1")?.textContent ?? ""} | Energiewende-Weltatlas`;
  const abschnitt = !Object.hasOwn(ANSICHTEN, erster) && rest[0] ? document.getElementById(rest[0]) : null;
  if (fokus) ziel.focus({ preventScroll: true });
  requestAnimationFrame(() => requestAnimationFrame(() => (abschnitt ? abschnitt.scrollIntoView() : window.scrollTo(0, 0))));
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
    document.documentElement.dataset.theme = neu; merke("farbschema", neu); rahmenBeschriften(location.hash.split("/")[1]);
  });
  window.addEventListener("hashchange", () => zeige(true));
  document.getElementById("sprung").addEventListener("click", (e) => { e.preventDefault(); document.getElementById("inhalt").focus(); });
  let warten, breite = innerWidth;
  window.addEventListener("resize", () => { if (innerWidth === breite) return; breite = innerWidth; clearTimeout(warten); warten = setTimeout(() => document.querySelectorAll(".karteikarte").forEach((k) => k.neuZeichnen?.()), 150); });
  await zeige();
}
starte();
