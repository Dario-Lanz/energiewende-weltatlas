// Häufige Fragen zur Energiewende mit kurzer Antwort, Bild, offenem Punkt und Quelle. Die Inhalte stehen in pipeline/fragen.json.
"use strict";

// Waagerechte Balken auf gemeinsamer Skala. Beginnt ein Balken nicht bei null, zeigt er eine Spanne.
function spannenBild(b) {
  const groesster = Math.max(...b.zeilen.map((z) => z.bis)), wert = (w) => zahl(w, b.stellen ?? (Number.isInteger(w) ? 0 : 1));
  const text = (z) => (z.ab ? `${wert(z.ab)} ${t("bis", "to")} ${wert(z.bis)}` : wert(z.bis));
  return el("figure", { class: "spannen" }, el("figcaption", { text: t(b.einheit, b.einheit_en) }),
    el("ul", {}, b.zeilen.map((z) => el("li", {}, el("span", { text: t(z.de, z.en) }), el("b", { text: text(z) }),
      el("div", { "aria-hidden": "true" }, el("i", { stil: { "margin-left": `${(z.ab / groesster) * 100}%`, width: `${((z.bis - z.ab) / groesster) * 100}%`, background: farbe(z.farbe) } }))))));
}

function kaestchenBild(b) {
  const farben = { ziel: farbe("wind"), rest: farbe("leer_2") }, teile = b.teile.map(([id, n, de, en]) => [id, n, t(de, en)]);
  return el("figure", { class: "spannen" }, el("figcaption", { text: t(b.de, b.en) }), el("div", { class: "hundertreihe" },
    el("div", { class: "hundert", role: "img", "aria-label": teile.map(([, n, name]) => `${n}: ${name}`).join(", ") }, teile.flatMap(([id, n]) => Array.from({ length: n }, () => el("i", { stil: { background: farben[id] } })))),
    el("ul", { class: "legende hoch" }, teile.map(([id, n, name]) => el("li", {}, el("i", { stil: { background: farben[id] } }), el("b", { text: n }), name)))));
}

function frageKarte(f) {
  const quellen = f.quellen.map((q) => EWA.index.quellen[q].name.split(",")[0]);
  return el("section", { class: "karteikarte frage", id: `frage-${f.id}`, tabindex: "-1" },
    el("div", { class: "schrittkopf" }, symbolBild(f.symbol, farbe(f.farbe)), el("h2", { text: t(f.de, f.en) })),
    el("p", { class: "kurzantwort", text: t(f.kurz_de, f.kurz_en) }),
    f.bild ? (f.bild.art === "hundert" ? kaestchenBild : spannenBild)(f.bild) : null,
    el("p", { text: t(f.text_de, f.text_en) }),
    el("p", { class: "hinweiskasten" }, el("strong", { text: t("Gut zu wissen: ", "Good to know: ") }), t(f.offen_de, f.offen_en)),
    el("div", { class: "kartenfuss" }, el("span", { text: `${quellen.length > 1 ? t("Quellen", "Sources") : t("Quelle", "Source")}: ${quellen.join(", ")}` }),
      quellenknopf(() => zeigeQuelle(t(f.de, f.en), `${t("Fundstelle", "Reference")}: ${f.stelle}`, f.quellen, f.stand))));
}

async function ansichtFragen(ziel) {
  const { fragen, werkzeuge } = await hole("fragen.json");
  fuelle(ziel, el("h1", { text: t("Häufige Fragen", "Common questions") }),
    el("p", { class: "vorspann", text: t("Kurze Antworten auf Fragen, über die oft gestritten wird. Jede nennt ihre Quelle und sagt, was noch offen ist.", "Short answers to questions that are often debated. Each one names its source and says what is still open.") }),
    el("section", { class: "karteikarte", id: "fragenliste", "aria-label": t("Alle Fragen", "All questions") }, el("ul", { class: "wunschliste" }, fragen.map((f) => el("li", {}, el("a", { href: `#/fragen/${f.id}`, text: t(f.de, f.en) }))))),
    fragen.map(frageKarte),
    el("section", { class: "karteikarte", id: "werkzeuge" }, el("h2", { text: t("Zum Weiterforschen", "Explore further") }), el("p", { text: t("Gute Karten und Rechner anderer Anbieter. Die Verweise führen aus dem Weltatlas heraus.", "Good maps and calculators by other providers. These links lead away from the atlas.") }),
      el("ul", { class: "studien zweispaltig" }, werkzeuge.map((w) => el("li", {}, externerLink(w.url, t(w.name, w.name_en)), el("span", { text: t(w.de, w.en) }))))));
}
