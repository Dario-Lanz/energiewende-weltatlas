// Studien, Berichte und Länderprofile je Land, gefüllt von pipeline/studien.py, pipeline/berichte.py und pipeline/berichte.json.
"use strict";
const STUDIEN_ALT_AB_TAGE = 120;
const BERICHTE_GLEICH_SICHTBAR = 12;
const BERICHTE_AUF_LANDSEITE = 4;

function listenDatum(d) {
  return new Intl.DateTimeFormat(EWA.sprache, { year: "numeric", ...(d.length > 4 ? { month: "long" } : {}), timeZone: "UTC" }).format(new Date(`${d}-01-01`.slice(0, 10)));
}

const doiAdresse = (doi) => `https://doi.org/${encodeURIComponent(doi).replaceAll("%2F", "/")}`;

function studienListe(eintraege) {
  return el("ul", { class: "studien" }, eintraege.map((s) => el("li", {}, externerLink(doiAdresse(s.doi), s.titel), el("span", { text: [listenDatum(s.datum), s.ort, s.zitiert ? t(`${zahl(s.zitiert, 0)}-mal zitiert`, `cited ${zahl(s.zitiert, 0)} times`) : null].filter(Boolean).join(" · ") }))));
}

const berichtArt = (art) => ({ amtlich: t("amtlich", "official"), forschung: t("Forschung", "research"), netzbetreiber: t("Netzbetreiber", "grid operator"), verband: t("Interessenverband", "interest group"), international: t("international", "international") })[art];

// Von Hand geprüfte Berichte tragen eine Art und eine Sprache, automatisch gefundene nur Titel, Datum und Herausgeber.
function berichtsListe(eintraege) {
  const sprachname = (s) => new Intl.DisplayNames([EWA.sprache], { type: "language" }).of(s);
  const titel = (b) => { const a = externerLink(b.url ?? doiAdresse(b.doi), b.titel); if (b.sprache) a.lang = b.sprache; return a; };
  return el("ul", { class: "studien" }, eintraege.map((b) => {
    const fremd = b.sprache && b.sprache !== EWA.sprache, uebersetzt = fremd && b.titel_en && (EWA.sprache === "en" || b.sprache !== "de");
    return el("li", {}, titel(b), uebersetzt ? el("em", { text: b.titel_en }) : null,
      el("span", { text: [b.datum ? listenDatum(b.datum) : null, b.ort, berichtArt(b.art), fremd ? sprachname(b.sprache) : null].filter(Boolean).join(" · ") }));
  }));
}

// Fehlen die automatisch gefundenen Listen, bleibt die geprüfte Handliste sichtbar.
const OHNE_FUNDE = { aktuell: [], archiv: [], profile: [] }, OHNE_STAND = { datum: null, tot: [] };
// Die Einzeldatei liefert für fehlende Dateien undefined, die Webseite einen Fehler.
const oder = (pfad, ersatz) => hole(pfad).then((w) => w ?? ersatz, () => ersatz);
async function ladeBerichte(iso) {
  const [hand, funde, stand] = await Promise.all([hole("handberichte.json"), oder(`berichte/${iso}.json`, OHNE_FUNDE), oder("berichte/stand.json", OHNE_STAND)]);
  const geprueft = (Object.hasOwn(hand, iso) ? hand[iso] : []).filter((b) => !stand.tot.includes(b.url));
  // Dieselbe Veröffentlichung steht oft auch bei den Funden, Länderberichte der IEA dort mit dem Zusatz „Energy Policy Review“.
  const kern = (titel) => titel.toLowerCase().replace(/ energy policy review$/, "");
  const bekannt = new Set(geprueft.map((b) => kern(b.titel)));
  const neu = (e) => !bekannt.has(kern(e.titel));
  return { ...funde, aktuell: funde.aktuell.filter(neu), archiv: funde.archiv.filter(neu), stand, hand: geprueft };
}

function gekuerzteListe(eintraege) {
  const rest = eintraege.slice(BERICHTE_GLEICH_SICHTBAR);
  return [berichtsListe(eintraege.slice(0, BERICHTE_GLEICH_SICHTBAR)), rest.length ? el("details", {}, el("summary", { text: t(`${rest.length} weitere anzeigen`, `Show ${rest.length} more`) }), berichtsListe(rest)) : null];
}

// Kleine Karte für Länderseite, Lagebild und Lösungswege. Sie füllt sich, sobald die Listen da sind.
function berichteKarte(iso) {
  const inhalt = el("div"), karte = el("section", { class: "karteikarte druckaus", id: "berichte" }, el("h2", { text: t("Berichte und Studien", "Reports and studies") }), inhalt);
  const verweis = (text) => el("p", {}, el("a", { class: "haupt", href: `#/studien/${iso}`, text }));
  ladeBerichte(iso).then((b) => {
    const alle = [...b.hand, ...b.aktuell, ...b.archiv], zeigen = alle.slice(0, BERICHTE_AUF_LANDSEITE);
    fuelle(inhalt, zeigen.length ? berichtsListe(zeigen) : el("p", { text: t("Für dieses Gebiet liegt noch kein eigener Bericht in der Sammlung.", "There is no separate report on this area in the collection yet.") }),
      verweis(alle.length > zeigen.length ? t(`Alle ${alle.length} Berichte, dazu Studien und Profile`, `All ${alle.length} reports, plus studies and profiles`) : t("Weiter suchen: Studien und Länderprofile", "Keep looking: studies and country profiles")));
  }).catch(() => fuelle(inhalt, verweis(t("Zu Berichten und Studien", "To reports and studies"))));
  return karte;
}

async function ansichtStudien(ziel, isoText = "DEU") {
  const iso = Object.hasOwn(EWA.index.laender, isoText.toUpperCase()) ? isoText.toUpperCase() : "DEU";
  const [liste, stand, b] = await Promise.all([hole(`studien/${iso}.json`), hole("studien/stand.json"), ladeBerichte(iso)]);
  const alter = (Date.now() - Math.min(...[stand.datum, b.stand.datum].filter(Boolean).map((d) => Date.parse(d)))) / 86400000;
  const teile = [["profile", t("Länderprofile", "Country profiles"), b.profile.length], ["berichte", t("Berichte", "Reports"), b.hand.length + b.aktuell.length + b.archiv.length], ["studienliste", t("Studien", "Studies"), liste.aktuell.length + liste.archiv.length]];
  const springe = (id) => (e) => { e.preventDefault(); const k = document.getElementById(id); k.scrollIntoView(); k.focus({ preventScroll: true }); };
  fuelle(ziel, el("div", { class: "landkopf" }, el("div", {}, el("h1", { text: `${t("Berichte und Studien", "Reports and studies")}: ${landName(iso)}` }),
    el("p", { class: "vorspann", text: t("Berichte von Behörden, Instituten und internationalen Organisationen, Länderprofile und neue wissenschaftliche Arbeiten. Jeder Titel führt zum Original.", "Reports by authorities, institutes and international organisations, country profiles and new scientific work. Every title leads to the original.") }),
    el("p", { class: "wegweiser" }, teile.filter(([, , n]) => n).map(([id, name, n]) => el("a", { href: `#/studien/${iso}`, onclick: springe(id), text: `${name} (${zahl(n, 0)})` })))),
    auswahl(t("Land wählen", "Choose country"), laenderSortiert().map((i) => [i, landName(i)]), iso, (i) => { location.hash = `#/studien/${i}`; }, "studienland")),
  alter > STUDIEN_ALT_AB_TAGE ? el("p", { class: "karteikarte", text: t("Diese Liste wurde länger nicht erneuert. Es kann neuere Arbeiten geben.", "This list has not been renewed for a while. There may be newer work.") }) : null,
  b.profile.length ? el("section", { class: "karteikarte", id: "profile", tabindex: "-1" }, el("h2", { text: t("Länderprofile zum Einstieg", "Country profiles to get started") }), el("ul", { class: "studien zweispaltig" }, b.profile.map((p) => el("li", {}, externerLink(p.url, t(p.titel, p.titel_en)), el("span", { text: `${p.ort} · ${t("Englisch", "English")}` }))))) : null,
  el("section", { class: "karteikarte", id: "berichte", tabindex: "-1" }, el("h2", { text: t("Berichte und Analysen", "Reports and analyses") }),
    b.hand.length ? [el("h3", { text: t("Ausgewählt und geprüft", "Selected and checked") }), el("p", { class: "notiz", text: t("Von Hand gesammelt, jeder Verweis wurde geöffnet. Interessenverbände sind gekennzeichnet, ihre Sicht ist nicht die des Atlas.", "Collected by hand, every link was opened. Interest groups are labelled, their view is not that of the atlas.") }), ...gekuerzteListe(b.hand)] : null,
    b.aktuell.length ? [el("h3", { text: t("Automatisch gefunden, letzte drei Jahre", "Found automatically, last three years") }), ...gekuerzteListe(b.aktuell)] : null,
    !b.hand.length && !b.aktuell.length ? el("p", { class: "keinedaten", text: t("Kein neuerer Bericht gefunden.", "No recent report found.") }) : null,
    b.archiv.length ? el("details", {}, el("summary", { text: `${t("Archiv: ältere Berichte", "Archive: older reports")} (${b.archiv.length})` }), berichtsListe(b.archiv)) : null,
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quellen", "Sources")}: Crossref, DataCite, ${t("eigene Sammlung", "own collection")}` }), quellenknopf(() => zeigeQuelle(t("Berichte", "Reports"), t("Gesucht werden Berichte, deren Titel das Land und ein Energiethema nennt. Plattformen, auf denen jeder ungeprüft hochladen kann, sind ausgeschlossen.", "The search looks for reports whose title names the country and an energy topic. Platforms where anyone can upload unchecked are excluded."), ["crossref", "datacite"], b.stand.datum)))),
  el("section", { class: "karteikarte", id: "studienliste", tabindex: "-1" }, el("h2", { text: t("Studien aus den letzten zwölf Monaten", "Studies from the last twelve months") }), liste.aktuell.length ? studienListe(liste.aktuell) : el("p", { class: "keinedaten", text: t("Die automatische Suche hat nichts Aktuelles gefunden.", "The automatic search found nothing recent.") }),
    liste.archiv.length ? el("details", {}, el("summary", { text: `${t("Archiv", "Archive")} (${liste.archiv.length})` }), studienListe(liste.archiv)) : null,
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: Crossref` }), quellenknopf(() => zeigeQuelle(t("Studien", "Studies"), t("Gesucht werden Titel, die das Land und ein Energiethema nennen.", "The search looks for titles that name the country and an energy topic."), ["crossref"], stand.datum)))),
  el("p", { class: "notiz", text: t(`Zuletzt gesucht am ${datumText(b.stand.datum ?? stand.datum)}, geplant ist eine neue Suche alle drei Monate. Automatische Funde sind nach dem Titel ausgewählt und nicht von Fachleuten geprüft. Die Aufnahme sagt nichts über die Güte einer Arbeit. Viele Titel sind englisch, manche Arbeiten sind nur gegen Bezahlung lesbar.`, `Last searched on ${datumText(b.stand.datum ?? stand.datum)}, a new search is planned every three months. Automatic finds are selected by title and not reviewed by experts. Inclusion says nothing about the quality of a work. Some works can only be read for a fee.`) }));
}
