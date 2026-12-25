// Persönlicher Einfluss: eigene Emissionen überschlagen und sehen, welche Änderung wie viel bringt.
"use strict";
const WOCHEN = 52;
// Startwerte sind ein Beispiel und bleiben nur im Arbeitsspeicher.
const ICH = { personen: 2, strom: HAUSHALT_KWH, flaeche: 90, heizung: "gas", autoKm: 150, antrieb: "benzin", imAuto: 1, bahnKm: 30, flugKm: 1000, essen: "misch" };

/* Emissionen je Person und Jahr in Tonnen CO2-Äquivalenten, nach Bereichen. */
function rechneIch(e, f) {
  const strom = f.strom / 1e6;
  const heizen = { gas: f.gas, oel: f.oel, fern: f.fern * (1 + f.fern_netzverlust), pumpe: f.strom / f.arbeitszahl, strom: f.strom }[e.heizung] / 1e6;
  return {
    wohnen: (e.flaeche * f.waerme_je_m2 * heizen + e.strom * strom) / e.personen,
    // Die Quelle nennt Werte je Person bei durchschnittlicher Besetzung, hier zählt die eigene Besetzung.
    unterwegs: (e.autoKm * WOCHEN * f.auto[e.antrieb] * f.auto_besetzung / e.imAuto + e.bahnKm * WOCHEN * f.bahn_nah) / 1e6,
    fliegen: (e.flugKm * f.flug) / 1e6,
    essen: f.fussabdruck * f.anteil_essen * (1 - f.essen_weniger[e.essen]),
  };
}
const summeIch = (e, f) => Object.values(rechneIch(e, f)).reduce((s, w) => s + w, 0);

function schritteIch(e, f) {
  const plan = [
    ["flamme", t("Mit Wärmepumpe heizen", "Heat with a heat pump"), { heizung: "pumpe" }],
    ["haus", t("Ein Fünftel weniger Wärme brauchen, etwa durch Dämmen", "Need a fifth less heat, for example through insulation"), { flaeche: e.flaeche * 0.8 }],
    ["auto", t("Elektroauto statt jetzigem Antrieb", "Electric car instead of current drive"), { antrieb: "elektro" }],
    ["auto", t("Halb so viel Auto fahren, dafür Bahn", "Drive half as much, take the train instead"), { autoKm: e.autoKm / 2, bahnKm: e.bahnKm + e.autoKm / 2 }],
    ["mensch", t("Zu zweit statt allein im Auto", "Share the car instead of driving alone"), { imAuto: Math.max(2, e.imAuto) }],
    ["flugzeug", t("Nicht fliegen", "Do not fly"), { flugKm: 0 }],
    ["essen", t("Überwiegend pflanzlich essen", "Eat mostly plant-based"), { essen: "flexi" }],
    ["blitz", t("Ein Fünftel weniger Haushaltsstrom", "Use a fifth less household electricity"), { strom: e.strom * 0.8 }],
  ];
  const jetzt = summeIch(e, f);
  return plan.map(([symbol, name, neu]) => ({ symbol, name, weniger: jetzt - summeIch({ ...e, ...neu }, f) })).filter((s) => s.weniger > 0.005).sort((a, b) => b.weniger - a.weniger);
}

async function ansichtIch(ziel) {
  const w = await hole("wissen.json"), f = w.ich, ergebnis = el("div", { "aria-live": "polite" }), kurz = el("strong"), einwohner = f.einwohner;
  const bereiche = [["wohnen", "haus", t("Heizen und Strom", "Heating and electricity"), "var(--reihe-2)"], ["unterwegs", "auto", t("Auto und Bahn", "Car and train"), "var(--reihe-1)"], ["fliegen", "flugzeug", t("Fliegen", "Flying"), "var(--reihe-5)"], ["essen", "essen", t("Essen", "Food"), "var(--reihe-3)"]];
  const quellen = ["uba_person", "uba_waerme", "uba_verkehr", "uba_essen", "destatis", "ise_pumpe"];
  const rechne = () => {
    const teile = rechneIch(ICH, f), summe = summeIch(ICH, f), schnitt = f.fussabdruck * (f.anteil_wohnen + f.anteil_mobil + f.anteil_essen), schritte = schritteIch(ICH, f), massstab = Math.max(summe, schnitt);
    kurz.textContent = `${zahl(summe)} t`;
    fuelle(ergebnis,
      el("p", { class: "grosssatz" }, el("strong", { text: `${zahl(summe)} t` }), t(" CO₂-Äquivalente im Jahr für Wohnen, Wege und Essen.", " CO₂ equivalents per year for home, travel and food.")),
      balkenliste([{ name: t("Deine Angaben", "Your entries"), teile: bereiche.map(([id, , , fb]) => ({ wert: teile[id], farbe: fb })), text: `${zahl(summe)} t` }, { name: t("Durchschnitt in Deutschland", "Average in Germany"), teile: [{ wert: schnitt, farbe: "var(--leer-2)" }], text: `${zahl(schnitt)} t` }], massstab),
      el("ul", { class: "legende" }, bereiche.map(([id, s, name, fb]) => el("li", {}, symbolBild(s, fb), `${name}: ${zahl(teile[id])} t`))),
      el("p", { class: "notiz", text: t(`Dazu kommen im Durchschnitt rund ${zahl(f.fussabdruck - schnitt)} t für Einkäufe, Freizeit und öffentliche Leistungen wie Straßen und Schulen.`, `On average, about ${zahl(f.fussabdruck - schnitt)} t are added for purchases, leisure and public services such as roads and schools.`) }),
      el("h3", { text: t("Was am meisten bringt", "What helps the most") }),
      schritte.length ? balkenliste(schritte.map((s) => ({ name: s.name, teile: [{ wert: s.weniger, farbe: "var(--reihe-3)" }], text: `−${zahl(s.weniger, s.weniger < 0.1 ? 2 : 1)} t` }))) : el("p", { text: t("Hier ist bei diesen Angaben kaum noch etwas zu holen.", "With these entries there is little left to gain here.") }),
      schritte.length ? el("div", { class: "zusammen" }, el("h3", { text: t("Und wenn viele mitmachen?", "And if many join in?") }), el("p", { text: t(`Der erste Schritt, „${schritte[0].name}“, spart ${zahl(schritte[0].weniger)} t. Macht das jeder zehnte Mensch in Deutschland mit gleicher Wirkung, sind es ${zahl((schritte[0].weniger * einwohner) / 1e7, 1)} Millionen Tonnen im Jahr.`, `The first step, “${schritte[0].name}”, saves ${zahl(schritte[0].weniger)} t. If one in ten people in Germany did this with the same effect, it would be ${zahl((schritte[0].weniger * einwohner) / 1e7, 1)} million tonnes a year.`) }),
        el("div", { class: "symbole", "aria-hidden": "true" }, Array.from({ length: 10 }, (_, i) => symbolBild("mensch", i ? "var(--leer-2)" : "var(--reihe-3)")))) : null);
  };
  const feld = (id, text, max, schritt = 1, min = 0) => {
    const wert = el("output", { text: zahl(ICH[id], 0) });
    return el("label", { class: "regler" }, el("span", {}, text, " ", wert), el("input", { type: "range", "data-ich": id, min, max, step: schritt, value: ICH[id], oninput: (e) => { ICH[id] = Number(e.target.value); wert.textContent = zahl(ICH[id], 0); rechne(); } }));
  };
  const liste = (id, text, optionen) => auswahl(text, optionen, ICH[id], (v) => { ICH[id] = v; rechne(); }, `ich-${id}`);
  rechne();
  const gruppe = (symbol, titel, ...teile) => el("fieldset", {}, el("legend", {}, symbolBild(symbol, "var(--akzent)"), titel), teile);
  fuelle(ziel, el("h1", { text: t("Mein Einfluss", "My impact") }), el("p", { class: "vorspann", text: t("Regler auf dein Leben einstellen und sehen, was wirklich etwas bringt. Die Startwerte sind ein Beispiel. Deine Angaben verlassen dieses Gerät nicht und werden nicht gespeichert.", "Set the sliders to match your life and see what really helps. The starting values are an example. Your entries never leave this device and are not stored.") }),
    el("div", { class: "ichraster" }, el("section", { class: "karteikarte" },
      gruppe("haus", t("Wohnen", "Home"), feld("personen", t("Menschen im Haushalt:", "People in the household:"), 8, 1, 1), feld("flaeche", t("Wohnfläche in m²:", "Living space in m²:"), 250, 5, 10), liste("heizung", t("Heizung", "Heating"), [["gas", t("Erdgas", "Natural gas")], ["oel", t("Heizöl", "Heating oil")], ["fern", t("Fernwärme", "District heating")], ["pumpe", t("Wärmepumpe", "Heat pump")], ["strom", t("Strom direkt", "Direct electric")]]), feld("strom", t("Strom im Haushalt, kWh im Jahr:", "Household electricity, kWh per year:"), 8000, 50)),
      gruppe("auto", t("Unterwegs", "Travel"), feld("autoKm", t("Auto, km in der Woche:", "Car, km per week:"), 1000, 10), liste("antrieb", t("Antrieb", "Drive"), [["benzin", t("Benzin", "Petrol")], ["diesel", "Diesel"], ["hybrid", t("Hybrid", "Hybrid")], ["elektro", t("Elektro", "Electric")]]), feld("imAuto", t("Menschen im Auto:", "People in the car:"), 5, 1, 1), feld("bahnKm", t("Bahn, km in der Woche:", "Train, km per week:"), 1000, 10), feld("flugKm", t("Flugzeug, km im Jahr:", "Plane, km per year:"), 30000, 500)),
      gruppe("essen", t("Essen", "Food"), liste("essen", t("Ernährung", "Diet"), [["misch", t("Durchschnitt mit Fleisch", "Average with meat")], ["flexi", t("Überwiegend pflanzlich, wenig tierische Lebensmittel", "Mostly plant-based, few animal products")]])),
        // Am Handy liegt das Ergebnis weit unter den Reglern, deshalb bleibt die Summe am unteren Rand stehen.
        el("p", { class: "ergebniszeile" }, el("span", {}, t("Ergebnis: ", "Result: "), kurz, t(" im Jahr", " per year")), el("a", { href: "#ich-ergebnis", text: t("Einzelheiten", "Details"), onclick: (e) => { e.preventDefault(); document.getElementById("ich-ergebnis").scrollIntoView(); } }))),
      el("section", { class: "karteikarte", id: "ich-ergebnis" }, ergebnis,
        el("p", { class: "notiz", text: t("Überschlag mit Durchschnittswerten für Deutschland. Der Flugwert gilt für Inlandsflüge und ist für weite Flüge nur eine Näherung. Warmes Wasser aus der Heizung fehlt, deshalb fallen die eigenen Werte etwas zu niedrig aus. Bei der Wärmepumpe ist die Ersparnis eher größer als gezeigt, weil die Verluste alter Kessel nicht herausgerechnet sind. Für Heizen mit Holz und für vegetarisches oder veganes Essen liegt kein belegter Wert vor. Der Bau von Autos und Häusern ist nicht enthalten.", "Rough estimate using average values for Germany. The flight value applies to domestic flights and is only an approximation for long distances. Hot water from the heating system is missing, so your own values are slightly too low. For the heat pump, the saving is probably larger than shown, because losses of old boilers are not deducted. For heating with wood and for vegetarian or vegan food, no documented value is available. Building cars and houses is not included.") }),
        el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quellen", "Sources")}: Umweltbundesamt, Destatis, Fraunhofer ISE · ${URHEBER}` }), quellenknopf(() => zeigeQuelle(t("Mein Einfluss", "My impact"), t("Verbrauch × Emissionen je Einheit, geteilt durch die Menschen, die ihn teilen. Beim Essen: Durchschnittswert minus Anteil laut Studie.", "Use × emissions per unit, divided by the people who share it. For food: average value minus the share given in the study."), quellen, "2021–2026"))))));
}
