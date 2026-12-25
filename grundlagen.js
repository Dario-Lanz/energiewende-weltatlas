// Gemeinsame Grundlagen: Sprache, Zahlen, Datenabruf, Bausteine und Quellenfenster.
"use strict";
const EWA = {
  sprache: "de", index: null, speicher: new Map(),
  // Reihenfolge entspricht der Stapelfolge im Strommix.
  mix: [
    ["kohle", "Kohle", "Coal"], ["gas", "Gas", "Gas"], ["sonst_fossil", "Sonstige fossile", "Other fossil"], ["kern", "Kernenergie", "Nuclear"],
    ["bio_sonst", "Bioenergie und sonstige Erneuerbare", "Bioenergy and other renewables"], ["wasser", "Wasser", "Hydro"], ["wind", "Wind", "Wind"], ["solar", "Solar", "Solar"],
  ],
};

// Jahresverbrauch eines Zwei-Personen-Haushalts in Deutschland, zugleich Startwert von „Mein Einfluss“.
const HAUSHALT_KWH = 3470;

const t = (de, en) => (EWA.sprache === "de" ? de : en);
const keineDaten = () => t("keine Daten", "no data");

function zahl(wert, stellen = 1) {
  if (wert === null || wert === undefined || Number.isNaN(wert)) return keineDaten();
  return new Intl.NumberFormat(EWA.sprache, { minimumFractionDigits: stellen, maximumFractionDigits: stellen }).format(wert);
}

// Große Werte ohne, kleine mit mehr Nachkommastellen, damit kleine Länder nicht als 0 erscheinen.
function wertText(wert, k) {
  if (wert === null || wert === undefined) return keineDaten();
  const klein = Math.abs(wert) > 0 && Math.abs(wert) < 1;
  return `${zahl(wert, klein ? Math.max(k.stellen, 2) : k.stellen)}\u00a0${einheit(k)}`;
}

const MIO_TONNEN = () => t("Mio. t", "million t");
const einheit = (k) => (k.einheit === "kg ÖE" ? t("kg ÖE", "kg oe") : k.einheit === "Mt" ? MIO_TONNEN() : k.einheit);
const kennzahl = (id) => EWA.index.kennzahlen.find((k) => k.id === id);
const kName = (k) => k[EWA.sprache];
const kInfo = (k) => k[`info_${EWA.sprache}`];
const quellenVon = (k) => [k.quelle, k.quelle2].filter(Boolean);
const landName = (iso) => EWA.index.laender[iso]?.[EWA.sprache] ?? iso;
const istAggregat = (iso) => iso === "WLD" || iso === "EUU";
const farbe = (name) => `var(--${name.replaceAll("_", "-")})`;
const letzterWert = (reihe) => (reihe?.length ? reihe[reihe.length - 1] : null);
const wertImJahr = (reihe, jahr) => reihe?.find((p) => p[0] === jahr)?.[1] ?? null;

// Jüngstes Jahr, in dem fast alle Länder gemeldet haben.
function juengstesVollesJahr(jahre) {
  const liste = Object.keys(jahre).map(Number);
  const meiste = Math.max(...liste.map((j) => Object.keys(jahre[j]).length));
  return liste.filter((j) => Object.keys(jahre[j]).length >= meiste * 0.9).at(-1);
}

function laenderSortiert() {
  const namen = Object.keys(EWA.index.laender).filter((i) => !istAggregat(i));
  return ["WLD", "EUU", ...namen.sort((a, b) => landName(a).localeCompare(landName(b), EWA.sprache))];
}

// Lädt eine Datendatei einmal; die Einzeldatei für das Tablet bringt alle Daten eingebettet mit.
const WARTEZEIT_MS = 4000, AUFGEBEN_MS = 20000;
const pause = (ms) => new Promise((weiter) => { setTimeout(weiter, ms); });

// Kommt auf eine Anfrage lange nichts zurück, geht eine zweite hinaus. Die schnellere Antwort zählt.
async function frage(adresse) {
  // „no-cache“ fragt nach, ob sich die Datei geändert hat, und lädt sie nur dann neu.
  const erste = fetch(adresse, { cache: "no-cache" });
  const antwort = await Promise.race([erste, pause(WARTEZEIT_MS)]);
  if (antwort) return antwort;
  // „no-store“, weil der Browser sonst auf die erste Anfrage zur selben Datei wartet.
  const zweite = fetch(adresse, { cache: "no-store" }).then((a) => { if (!a.ok) throw new Error(`HTTP ${a.status}`); return a; });
  return Promise.race([Promise.any([erste, zweite]), pause(AUFGEBEN_MS).then(() => { throw new Error("Keine Antwort"); })]);
}

function hole(pfad) {
  if (window.EINGEBETTET) return Promise.resolve(window.EINGEBETTET[pfad]);
  if (!EWA.speicher.has(pfad)) {
    const abruf = frage(`daten/${pfad}`).then((a) => {
      if (!a.ok) throw new Error(`${pfad}: HTTP ${a.status}`);
      return a.json();
    });
    abruf.catch(() => EWA.speicher.delete(pfad));
    EWA.speicher.set(pfad, abruf);
  }
  return EWA.speicher.get(pfad);
}

// Erzeugt ein Element. Texte laufen immer über textContent, nie über innerHTML.
function el(name, eigenschaften = {}, ...kinder) {
  const svg = ["svg", "g", "path", "line", "rect", "circle", "text", "defs", "pattern", "title"].includes(name);
  const knoten = svg ? document.createElementNS("http://www.w3.org/2000/svg", name) : document.createElement(name);
  for (const [schluessel, wert] of Object.entries(eigenschaften)) {
    if (wert === null || wert === undefined || wert === false) continue;
    if (schluessel.startsWith("on")) knoten.addEventListener(schluessel.slice(2), wert);
    else if (schluessel === "text") knoten.textContent = wert;
    else if (schluessel === "stil") Object.entries(wert).forEach(([k, v]) => knoten.style.setProperty(k, v));
    else knoten.setAttribute(schluessel, wert === true ? "" : wert);
  }
  knoten.append(...kinder.flat().filter((k) => k !== null && k !== undefined));
  return knoten;
}

// Tauscht den Inhalt aus. Leere Teile fallen weg, sonst schriebe der Browser "null" auf die Seite.
function fuelle(ziel, ...teile) {
  ziel.replaceChildren(...teile.flat().filter((k) => k !== null && k !== undefined));
}

function auswahl(beschriftung, optionen, aktuell, beiWahl, id) {
  const feld = el("select", { id, onchange: (e) => beiWahl(e.target.value) }, optionen.map(([wert, name]) => el("option", { value: wert, text: name, selected: wert === aktuell })));
  return el("label", { class: "feld" }, el("span", { text: beschriftung }), feld);
}

function gruppierteKennzahlen(aktuell, beiWahl) {
  return auswahl(t("Kennzahl", "Indicator"), EWA.index.kennzahlen.map((k) => [k.id, kName(k)]), aktuell, beiWahl, "kennzahlwahl");
}

function umschalter(beschriftung, optionen, aktuell, beiWahl) {
  const gruppe = el("div", { class: "umschalter", role: "group", "aria-label": beschriftung });
  for (const [wert, name] of optionen) {
    gruppe.append(el("button", { type: "button", text: name, "aria-pressed": String(wert === aktuell), onclick: (e) => {
      gruppe.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
      beiWahl(wert);
    } }));
  }
  return gruppe;
}

function datumText(iso) {
  return new Intl.DateTimeFormat(EWA.sprache, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

// Der Urheber gilt für Gestaltung und Programm. Die Daten gehören den jeweiligen Quellen.
const URHEBER = "© 2026 Dario Lanz";
const urheberText = () => `${URHEBER}. ${t("Die Daten stammen von den genannten Quellen und stehen unter deren Lizenzen.", "The data come from the sources named and are subject to their licences.")}`;
// Ab diesem Alter sagt die Seite selbst, dass Angaben überholt sein können.
const ALT_AB_TAGE = 180;
const alterTage = (iso) => (Date.now() - Date.parse(iso)) / 86400000;
const abrufVon = (id) => EWA.index.quellen[id].geprueft ?? EWA.index.abruf;
// Datum des letzten Laufs und, falls einzelne Quellen älter sind, das älteste davon.
function datenstand() {
  const alt = Object.values(EWA.index.quellen).filter((q) => q.veraltet).map((q) => q.geprueft).sort()[0];
  const satz = alt
    ? t(`Daten zuletzt erneuert am ${datumText(EWA.index.abruf)}. Einzelne Quellen sind älter, die älteste vom ${datumText(alt)}.`, `Data last renewed on ${datumText(EWA.index.abruf)}. Some sources are older, the oldest from ${datumText(alt)}.`)
    : t(`Daten abgerufen am ${datumText(EWA.index.abruf)}.`, `Data retrieved on ${datumText(EWA.index.abruf)}.`);
  return alterTage(alt ?? EWA.index.abruf) > ALT_AB_TAGE ? `${satz} ${t("Heutige Werte können abweichen.", "Today's values may differ.")}` : satz;
}
const externerLink = (url, text) => el("a", { href: url, rel: "noopener", target: "_blank", text });
const quellenknopf = (beiKlick) => el("button", { type: "button", text: t("Quelle und Lizenz", "Source and licence"), onclick: beiKlick });

function quellenAngaben(id) {
  const q = EWA.index.quellen[id];
  return el("dl", { class: "angaben" },
    el("dt", { text: t("Quelle", "Source") }), el("dd", {}, externerLink(q.url, q.name)),
    el("dt", { text: t("Lizenz", "Licence") }), el("dd", {}, externerLink(q.lizenz_url, q.lizenz), q.lizenz_beleg ? " · " : null, q.lizenz_beleg ? externerLink(q.lizenz_beleg, t("Nachweis", "Proof")) : null),
    el("dt", { text: t("Quellenangabe", "Attribution") }), el("dd", { text: q.nennung }),
    el("dt", { text: t("Abgerufen am", "Retrieved") }), el("dd", { text: `${datumText(abrufVon(id))}${q.veraltet ? t(", seitdem nicht erneuert", ", not renewed since") : ""}` }));
}

function zeigeQuelle(titel, erklaerung, quellen, stand) {
  const fenster = document.getElementById("quellenfenster");
  fuelle(fenster, 
    el("h2", { id: "quellentitel", text: titel }), erklaerung ? el("p", { text: erklaerung }) : null,
    stand ? el("p", { class: "stand", text: `${t("Datenstand", "Data as of")}: ${stand}` }) : null,
    ...quellen.map(quellenAngaben),
    el("button", { type: "button", class: "haupt", text: t("Schließen", "Close"), onclick: () => fenster.close() }));
  fenster.showModal();
}

function ladeHerunter(name, zeilen) {
  // Texte mit Formelzeichen am Anfang würde eine Tabellenkalkulation sonst ausführen.
  // Tabellenprogramme erwarten auf Deutsch Dezimalkomma und Semikolon, auf Englisch Punkt und Komma.
  const trenner = t(";", ","), alsText = (w) => (typeof w === "number" ? String(w).replace(".", t(",", ".")) : String(w ?? ""));
  const sicher = (w) => (typeof w === "string" && /^[=+@\t\r-]/.test(w) ? `'${w}` : w);
  const zelle = (roh, w = alsText(sicher(roh))) => (w.includes(trenner) || /["\n]/.test(w) ? `"${w.replaceAll('"', '""')}"` : w);
  const inhalt = "\ufeff" + zeilen.map((z) => z.map((w) => zelle(w)).join(trenner)).join("\r\n");
  const adresse = URL.createObjectURL(new Blob([inhalt], { type: "text/csv;charset=utf-8" }));
  el("a", { href: adresse, download: `${name}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(adresse), 1000);
}

function datentabelle(kopf, zeilen) {
  return el("div", { class: "tabellenrahmen", tabindex: "0", role: "region", "aria-label": t("Datentabelle", "Data table") }, el("table", {},
    el("thead", {}, el("tr", {}, kopf.map((k) => el("th", { scope: "col", text: k })))),
    el("tbody", {}, zeilen.map((z) => el("tr", {}, z.map((w, i) => (i ? el("td", { text: typeof w === "number" ? zahl(w, Number.isInteger(w) ? 0 : 2) : w ?? "–" }) : el("th", { scope: "row", text: w }))))))));
}

// Rahmen für jedes Diagramm: Titel, Zeichnung, Tabelle, CSV und Quelle an immer gleicher Stelle.
function karteikarte({ titel, unter, id, zeichne, tabelle, quellen, stand, notiz, steuerung }) {
  const flaeche = el("div", { class: "zeichnung" });
  const tabellenflaeche = el("div", { hidden: true });
  const tabellenknopf = el("button", { type: "button", "aria-expanded": "false", text: t("Tabelle", "Table"), onclick: () => {
    const zeigen = tabellenflaeche.hidden;
    if (zeigen) fuelle(tabellenflaeche, datentabelle(...tabelle()));
    tabellenflaeche.hidden = !zeigen;
    tabellenknopf.setAttribute("aria-expanded", String(zeigen));
  } });
  const kasten = el("section", { class: "karteikarte", id },
    el("div", { class: "kartenkopf" }, el("div", {}, el("h3", { text: titel }), unter ? el("p", { text: unter }) : null), steuerung),
    flaeche, notiz ? el("p", { class: "notiz", text: notiz }) : null, tabellenflaeche,
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: ${quellen.map((q) => EWA.index.quellen[q].name.split(",")[0]).join(", ")}` }),
      tabellenknopf,
      el("button", { type: "button", text: "CSV", onclick: () => {
        const [k, z] = tabelle(), feld = (f) => quellen.map((q) => EWA.index.quellen[q][f]).join(" | ");
        const herkunft = [...["name", "url", "lizenz", "lizenz_url", "nennung"].map(feld), [...new Set(quellen.map(abrufVon))].join(" | ")];
        ladeHerunter(id || "daten", [[...k, "Quelle", "Quelladresse", "Lizenz", "Lizenzadresse", "Quellenangabe", "Abrufdatum"], ...z.map((r) => [...r, ...herkunft])]);
      } }),
      quellenknopf(() => zeigeQuelle(titel, unter, quellen, stand))));
  kasten.neuZeichnen = () => { zeichne(flaeche); if (!tabellenflaeche.hidden) fuelle(tabellenflaeche, datentabelle(...tabelle())); };
  requestAnimationFrame(kasten.neuZeichnen);
  return kasten;
}
