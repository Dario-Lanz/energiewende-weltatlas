// Studien je Land: aktuelle Liste und Archiv, erneuert im Abstand von drei Monaten.
"use strict";
const STUDIEN_ALT_AB_TAGE = 120;

function studienListe(eintraege) {
  const datum = (d) => new Intl.DateTimeFormat(EWA.sprache, { year: "numeric", ...(d.length > 4 ? { month: "long" } : {}), timeZone: "UTC" }).format(new Date(`${d}-01-01`.slice(0, 10)));
  return el("ul", { class: "studien" }, eintraege.map((s) => el("li", {}, externerLink(`https://doi.org/${encodeURIComponent(s.doi).replaceAll("%2F", "/")}`, s.titel), el("span", { text: [datum(s.datum), s.ort, s.zitiert ? t(`${zahl(s.zitiert, 0)}-mal zitiert`, `cited ${zahl(s.zitiert, 0)} times`) : null].filter(Boolean).join(" · ") }))));
}

async function ansichtStudien(ziel, isoText = "DEU") {
  const iso = Object.hasOwn(EWA.index.laender, isoText.toUpperCase()) ? isoText.toUpperCase() : "DEU";
  const [liste, stand] = await Promise.all([hole(`studien/${iso}.json`), hole("studien/stand.json")]);
  const alter = (Date.now() - Date.parse(stand.datum)) / 86400000;
  fuelle(ziel, el("div", { class: "landkopf" }, el("div", {}, el("h1", { text: `${t("Studien", "Studies")}: ${landName(iso)}` }), el("p", { class: "vorspann", text: t(`Neue wissenschaftliche Arbeiten zur Energiewende. Zuletzt gesucht am ${datumText(stand.datum)}, geplant ist eine neue Suche alle drei Monate. Im Archiv stehen ältere und weitere Arbeiten.`, `New scientific work on the energy transition. Last searched on ${datumText(stand.datum)}, a new search is planned every three months. The archive holds older and additional work.`) })),
    auswahl(t("Land wählen", "Choose country"), laenderSortiert().map((i) => [i, landName(i)]), iso, (i) => { location.hash = `#/studien/${i}`; }, "studienland")),
  alter > STUDIEN_ALT_AB_TAGE ? el("p", { class: "karteikarte", text: t("Diese Liste wurde länger nicht erneuert. Es kann neuere Arbeiten geben.", "This list has not been renewed for a while. There may be newer work.") }) : null,
  el("section", { class: "karteikarte" }, el("h2", { text: t("Aktuell: aus den letzten zwölf Monaten", "Current: from the last twelve months") }), liste.aktuell.length ? studienListe(liste.aktuell) : el("p", { class: "keinedaten", text: t("Die automatische Suche hat nichts Aktuelles gefunden.", "The automatic search found nothing recent.") }),
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quelle", "Source")}: Crossref` }), quellenknopf(() => zeigeQuelle(t("Studien", "Studies"), t("Gesucht werden Titel, die das Land und ein Energiethema nennen.", "The search looks for titles that name the country and an energy topic."), ["crossref"], stand.datum)))),
  liste.archiv.length ? el("details", { class: "karteikarte" }, el("summary", { text: `${t("Archiv", "Archive")} (${liste.archiv.length})` }), studienListe(liste.archiv)) : null,
  el("p", { class: "notiz", text: t("Automatisch ausgewählt nach dem Titel, nicht von Fachleuten geprüft. Die Aufnahme sagt nichts über die Güte einer Arbeit. Viele Titel sind englisch, manche Arbeiten sind nur gegen Bezahlung lesbar.", "Selected automatically by title, not reviewed by experts. Inclusion says nothing about the quality of a work. Some works can only be read for a fee.") }));
}
