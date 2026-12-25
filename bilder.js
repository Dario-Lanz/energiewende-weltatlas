// Bildbausteine: Symbole, Mengen aus Symbolen und das Bild aus hundert Kästchen.
"use strict";
const SYMBOLE = {
  mensch: "M12 2.500a3.500 3.500 0 1 1 0 7a3.500 3.500 0 0 1 0-7zM5 22v-6a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v6z",
  haus: "M2.500 11.500 12 3l9.500 8.500H19V21h-5v-6h-4v6H5v-9.500z",
  auto: "M3 17v-5l2.500-5.500h13L21 12v5h-1.500a2.300 2.300 0 0 1-4.600 0H9.100a2.300 2.300 0 0 1-4.600 0z",
  windrad: "M11 12h2l1 11h-4zM12 11.500C9.500 8 9.800 3.500 11.500.500 14 3 14 8 12 11.500zM11.500 11.500c4.200-.6 8 1.600 9.800 4.500-3.400.9-7.800-1-9.800-4.500zM12.500 11.500c-4.200-.6-8 1.600-9.800 4.500 3.400.9 7.800-1 9.800-4.500z",
  solar: "M4.500 5h6.700v4.500H3.700zM12.800 5h6.700l.8 4.500h-7.500zM3.400 11h7.800v5H2.500zM12.800 11h7.800l.9 5h-8.700zM11 16h2v4h3v2H8v-2h3z",
  fabrik: "M2.500 21V10l5 3.500V10l5 3.500V3h4v9h5v9z",
  blitz: "M13.500 1.500 4.500 14H11l-1 8.500L19.500 10H13z",
  flugzeug: "M11 2h2v7l9 5v2l-9-2.500V19l3 2v1l-4-1-4 1v-1l3-2v-5.500L2 16v-2l9-5z",
  essen: "M6 2h1v6h1V2h1v6h1V2h1v7.500L9.700 12v10H7.300V12L6 9.500zM15 2c3 1.500 4 6 3 11h-1v9h-2z",
  flamme: "M12 1.500c1 5 6 7.500 6 13a6 6 0 0 1-12 0c0-3 1.800-4.500 2-7 1.700.8 2.700 2 3 4 1-3 1.300-6 1-10z",
  batterie: "M9.500 2h5v2H17v18H7V4h2.500z",
  wolke: "M7 19a5 5 0 0 1-.7-9.950A6 6 0 0 1 17.800 10 4.500 4.500 0 0 1 17.500 19z",
  einkauf: "M4 8h16l-1.300 13H5.300zM8 8a4 4 0 0 1 8 0h-1.600a2.400 2.400 0 0 0-4.800 0z",
};
const HOECHSTENS = 20;

// Die Einheit eines Symbols ist immer rund, Nachkommastellen wären hier nur Ballast.
const einheitText = (je) => (je >= 1e6 ? `${zahl(je / 1e6, 0)} ${t("Mio.", "million")}` : zahl(je, 0));

const symbolBild = (name, f = "currentColor") => el("svg", { viewBox: "0 0 24 24", class: "symbol", "aria-hidden": "true" }, el("path", { d: SYMBOLE[name], stil: { fill: f } }));

// Kleinste runde Einheit (1, 2, 5, 10, 20 …), bei der höchstens zwanzig Symbole nötig sind.
function bildeinheit(anzahl) {
  let basis = 1;
  for (;;) {
    const treffer = [1, 2, 5].map((f) => f * basis).find((e) => anzahl / e <= HOECHSTENS);
    if (treffer) return treffer;
    basis *= 10;
  }
}

/* Eine Zahl als Reihe von Symbolen. text beschreibt die Menge, eins das einzelne Ding. */
function bildmenge({ symbol, anzahl, text, eins, f }) {
  // Unter einem halben Stück wäre ein ganzes Symbol irreführend.
  if (!Number.isFinite(anzahl) || anzahl < 0.5) return null;
  const je = bildeinheit(anzahl), menge = Math.max(1, Math.round(anzahl / je));
  return el("figure", { class: "bildmenge" },
    el("figcaption", {}, el("strong", { text: ueberschlag(anzahl) }), " ", text),
    el("div", { class: "symbole", "aria-hidden": "true" }, Array.from({ length: menge }, () => symbolBild(symbol, f))),
    el("small", { text: je === 1 ? t("Ein Symbol steht für eins davon.", "One symbol stands for one of them.") : `${t("Ein Symbol steht für", "One symbol stands for")} ${einheitText(je)} ${eins}.` }));
}

// Eine Strommenge in GWh als Zahl der Haushalte, die sie ein Jahr lang bräuchten.
const haushaltsBild = (gwh, satz) => bildmenge({ symbol: "haus", anzahl: (gwh * 1e6) / HAUSHALT_KWH, f: "var(--reihe-2)", eins: t("Haushalte", "households"),
  text: t(`Zwei-Personen-Haushalte in Deutschland (je ${zahl(HAUSHALT_KWH, 0)} kWh im Jahr) ${satz}.`, `two-person households in Germany (${zahl(HAUSHALT_KWH, 0)} kWh a year each) ${satz}.`) });

// Verteilt hundert Kästchen auf Anteile, die Reste gehen an die größten Nachkommastellen.
function hundertTeile(werte) {
  const summe = werte.reduce((s, w) => s + w, 0), genau = werte.map((w) => (w / summe) * 100), teile = genau.map(Math.floor);
  const rest = 100 - teile.reduce((s, w) => s + w, 0);
  genau.map((g, i) => [g - teile[i], i]).sort((a, b) => b[0] - a[0]).slice(0, rest).forEach(([, i]) => { teile[i] += 1; });
  return teile;
}

/* Das Strombild: Von 100 Kilowattstunden kommen so viele aus Kohle, Gas, Wind und so weiter. */
function hundertKarte(mix) {
  const ende = mix.jahre.length - 1, anfang = Math.max(0, mix.jahre.indexOf(2000));
  let stelle = ende;
  const kasten = karteikarte({ id: "hundert", titel: t("Stell dir 100 Kilowattstunden Strom vor", "Picture 100 kilowatt-hours of electricity"), unter: t("Jedes Kästchen ist eine davon. Die Farbe zeigt, woraus sie entsteht.", "Each square is one of them. The colour shows what it is made from."), quellen: ["ember"], stand: mix.jahre[ende],
    steuerung: anfang === ende ? null : umschalter(t("Jahr", "Year"), [[anfang, String(mix.jahre[anfang])], [ende, String(mix.jahre[ende])]], stelle, (i) => { stelle = i; kasten.neuZeichnen(); }),
    zeichne: (f) => {
      const teile = hundertTeile(EWA.mix.map(([q]) => mix[q][stelle])), sichtbar = EWA.mix.map(([q, de, en], i) => [q, t(de, en), teile[i]]).filter(([, , n]) => n > 0);
      fuelle(f, el("div", { class: "hundertreihe" },
        el("div", { class: "hundert", role: "img", "aria-label": sichtbar.map(([, name, n]) => `${name}: ${n}`).join(", ") }, sichtbar.flatMap(([q, , n]) => Array.from({ length: n }, () => el("i", { stil: { background: farbe(q) } })))),
        el("ul", { class: "legende hoch" }, sichtbar.slice().sort((a, b) => b[2] - a[2]).map(([q, name, n]) => el("li", {}, el("i", { stil: { background: farbe(q) } }), el("b", { text: n }), name)))));
    },
    tabelle: () => [[t("Quelle", "Source"), `${mix.jahre[anfang]} (TWh)`, `${mix.jahre[ende]} (TWh)`], EWA.mix.map(([q, de, en]) => [t(de, en), mix[q][anfang], mix[q][ende]])] });
  return kasten;
}
