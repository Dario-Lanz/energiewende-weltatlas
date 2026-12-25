// Weltkarte mit einzelnen Kraftwerken als Punkten, filterbar nach Energieträger, Größe und Weltgegend.
"use strict";
// Das Baujahr steht nur bei Anlagen ohne Namen.
const AP = { traeger: 0, laenge: 1, breite: 2, mw: 3, iso: 4, name: 5, id: 6, baujahr: 7 };
const werkName = (p) => anlagenName(p[AP.name], p[AP.traeger], p[AP.mw], p[AP.baujahr]);
const istFossil = (traeger) => !Object.hasOwn(ANLAGE_ART, traeger);
// Ausschnitte in Kartenmaßen: links, oben, Breite. Die Höhe folgt aus dem Seitenverhältnis.
const AUSSCHNITTE = { welt: [0, 0, 1000], europa: [462, 20, 190], afrika: [420, 130, 300], asien: [600, 70, 380], nordamerika: [120, 30, 340], suedamerika: [230, 230, 300], ozeanien: [760, 250, 220] };
const TREFFER_PX = 14;
const GROESSTE = 25;
const aktuelleGegend = () => Object.keys(AUSSCHNITTE).find((g) => AUSSCHNITTE[g].every((w, i) => Math.abs(w - [KARTENSICHT.x, KARTENSICHT.y, KARTENSICHT.b][i]) < 0.01)) ?? "eigen";
const KARTENFILTER = { aus: new Set(), mindestens: 100 };

async function ansichtKraftwerke(ziel) {
  const [geo, daten] = await Promise.all([hole("geo.json"), hole("anlagen.json")]);
  const orte = daten.punkte.map((p) => projiziere([p[AP.laenge], p[AP.breite]]));
  const svg = el("svg", { class: "weltkarte", "aria-hidden": "true" }, geo.formen.map((f) => el("path", { class: "land grund", d: f.r.map((ring) => `M${ring.map((o) => projiziere(o).map((n) => n.toFixed(1)).join(" ")).join("L")}Z`).join("") })));
  const flaeche = el("canvas", { class: "punkte", role: "img" }), rahmen = el("div", { class: "kartenstapel" }, svg, flaeche), rollen = el("div", { class: "kartenrahmen" }, rahmen), zaehler = el("p", { class: "notiz", "aria-live": "polite" });
  const liste = el("div"), verweis = (p) => `#/rechner/${p[AP.iso]}/${p[AP.traeger]}/${p[AP.id]}`;
  let sichtbar = [];
  const radius = (mw, zoom) => Math.max(1.3, Math.sqrt(mw) / 14) * Math.min(2, Math.sqrt(zoom));
  let spaeter;
  const male = (beimZoomen = false) => {
    const s = KARTENSICHT, breite = rahmen.clientWidth, hoehe = kartenHoehe(breite), dichte = window.devicePixelRatio || 1, massstab = breite / s.b;
    if (!breite) return;
    gegend.querySelector("select").value = aktuelleGegend();
    flaeche.width = breite * dichte; flaeche.height = hoehe * dichte;
    const stift = flaeche.getContext("2d"), farben = Object.fromEntries(EWA.mix.map(([q]) => [q, getComputedStyle(document.documentElement).getPropertyValue(`--${q.replaceAll("_", "-")}`).trim()]));
    stift.scale(dichte, dichte);
    stift.globalAlpha = 0.72;
    sichtbar = [];
    let mw = 0, anzahl = 0;
    daten.punkte.forEach((p, i) => {
      if (KARTENFILTER.aus.has(p[AP.traeger]) || p[AP.mw] < KARTENFILTER.mindestens) return;
      const x = (orte[i][0] - s.x) * massstab, y = (orte[i][1] - s.y) * massstab;
      if (x < 0 || y < 0 || x > breite || y > hoehe) return;
      const r = radius(p[AP.mw], KARTE.b / s.b) * Math.max(0.7, breite / KARTE.b);
      stift.fillStyle = farben[p[AP.traeger]];
      stift.beginPath(); stift.arc(x, y, r, 0, Math.PI * 2); stift.fill();
      sichtbar.push([x, y, r, p]);
      anzahl += 1; mw += p[AP.mw];
    });
    const text = `${t("Zu sehen", "Shown")}: ${zahl(anzahl, 0)} ${t("Kraftwerke", "power plants")}, ${zahl(mw / 1000, 0)} GW.`;
    // Beim Ziehen reicht es, Zahl und Liste am Ende zu erneuern.
    const melde = () => {
      zaehler.textContent = text;
      // Die Punkte sind schon nach Leistung geordnet. Die Liste ist der Weg für Tastatur und Vorlesehilfe.
      fuelle(liste, balkenliste(sichtbar.slice(0, GROESSTE).map(([, , , p]) => ({ name: `${werkName(p)}, ${landName(p[AP.iso])}`, ziel: verweis(p), teile: [{ wert: p[AP.mw], farbe: farbe(p[AP.traeger]) }], text: `${zahl(p[AP.mw], 0)} MW` }))));
      flaeche.setAttribute("aria-label", `${t("Weltkarte der Kraftwerke", "World map of power plants")}. ${text}`);
    };
    clearTimeout(spaeter);
    if (beimZoomen && zaehler.textContent) spaeter = setTimeout(melde, 200); else melde();
  };
  const naechster = (e) => {
    const k = flaeche.getBoundingClientRect(), x = e.clientX - k.left, y = e.clientY - k.top;
    let treffer = null, abstand = TREFFER_PX;
    for (const s of sichtbar) { const d = Math.hypot(s[0] - x, s[1] - y) - s[2]; if (d <= abstand) { abstand = d; treffer = s[3]; } }
    return treffer;
  };
  const name = (q) => t(...EWA.mix.find(([id]) => id === q).slice(1));
  const zeige = (e, p) => zeigeHinweis({ x: e.clientX, y: e.clientY }, werkName(p), [{ name: name(p[AP.traeger]), farbe: farbe(p[AP.traeger]), wert: `${zahl(p[AP.mw], 0)} MW` }, { name: t("Land", "Country"), wert: landName(p[AP.iso]) }]);
  const auswahlfeld = el("div", { class: "werkfeld", "aria-live": "polite" });
  flaeche.addEventListener("pointermove", (e) => { const p = naechster(e); flaeche.style.cursor = p ? "pointer" : ""; if (p) zeige(e, p); else versteckeHinweis(); });
  flaeche.addEventListener("pointerleave", versteckeHinweis);
  // Ein Klick wählt aus, erst der Verweis darunter öffnet die Seite. So verirrt sich auf dem Handy niemand.
  flaeche.addEventListener("click", (e) => {
    const p = naechster(e);
    if (!p) return;
    fuelle(auswahlfeld, el("i", { class: "punkt", stil: { background: farbe(p[AP.traeger]) } }), el("strong", { text: werkName(p) }), el("span", { text: `${name(p[AP.traeger])}, ${zahl(p[AP.mw], 0)} MW, ${landName(p[AP.iso])}` }),
      el("a", { href: verweis(p), text: istFossil(p[AP.traeger]) ? t("Kraftwerk ansehen und rechnen", "View plant and calculate") : t("Kraftwerk ansehen", "View plant") }));
  });
  const schalter = el("div", { class: "filterleiste", role: "group", "aria-label": t("Energieträger ein- und ausblenden", "Show or hide energy sources") }, EWA.mix.map(([q, de, en]) => el("button", { type: "button", "data-traeger": q, "aria-pressed": String(!KARTENFILTER.aus.has(q)), onclick: (e) => {
    if (!KARTENFILTER.aus.delete(q)) KARTENFILTER.aus.add(q);
    e.currentTarget.setAttribute("aria-pressed", String(!KARTENFILTER.aus.has(q)));
    male();
  } }, el("i", { stil: { background: farbe(q) } }), t(de, en))));
  const gegend = auswahl(t("Weltgegend", "Region"), [["welt", t("Ganze Welt", "Whole world")], ["europa", t("Europa", "Europe")], ["afrika", t("Afrika", "Africa")], ["asien", t("Asien", "Asia")], ["nordamerika", t("Nordamerika", "North America")], ["suedamerika", t("Südamerika", "South America")], ["ozeanien", t("Ozeanien", "Oceania")], ["eigen", t("Eigener Ausschnitt", "Custom section")]], aktuelleGegend(), (w) => { if (w === "eigen") zoom.aktualisiere(); else zoom.zeige(...AUSSCHNITTE[w]); }, "ausschnitt");
  const groesse = auswahl(t("Größe", "Size"), [[String(daten.ab_mw), t(`ab ${daten.ab_mw} MW`, `from ${daten.ab_mw} MW`)], ["100", t("ab 100 MW", "from 100 MW")], ["500", t("ab 500 MW", "from 500 MW")], ["1000", t("ab 1.000 MW", "from 1,000 MW")]], String(KARTENFILTER.mindestens), (w) => { KARTENFILTER.mindestens = Number(w); male(); }, "mindestgroesse");
  const zoom = zoombar(rollen, svg, () => male(true));
  const kasten = el("section", { class: "karteikarte" }, schalter, zoom.leiste, rollen, zaehler, zoom.hinweis, auswahlfeld,
    el("details", {}, el("summary", { text: t(`Die ${GROESSTE} größten dieser Auswahl als Liste`, `The ${GROESSTE} largest of this selection as a list`) }), liste),
    el("div", { class: "kartenfuss" }, el("span", { text: `${t("Quellen", "Sources")}: Climate TRACE, powerplantmatching, World Resources Institute` }), quellenknopf(() => zeigeQuelle(t("Kraftwerke der Welt", "Power plants of the world"), null, ["climatetrace", "ppm", "wri", "naturalearth"], `${daten.jahr} / ${datumText(EWA.index.abruf)} / ${daten.stand}`))));
  kasten.neuZeichnen = () => male();
  fuelle(ziel, el("h1", { text: t("Kraftwerke der Welt", "Power plants of the world") }), kartenwahl("kraftwerke"),
    el("p", { class: "vorspann", text: t("Jeder Punkt ist ein Kraftwerk. Je größer der Punkt, desto mehr Leistung. Energieträger antippen, um sie aus- und einzublenden.", "Each dot is a power plant. The larger the dot, the more capacity. Tap an energy source to hide or show it.") }),
    el("div", { class: "steuerleiste" }, gegend, groesse), kasten,
    el("p", { class: "notiz", text: t(`Kohle, Gas und Öl: Stand ${daten.jahr}. Alle anderen: in 36 europäischen Ländern laut powerplantmatching, abgerufen am ${datumText(EWA.index.abruf)}, sonst laut World Resources Institute, Stand ${daten.stand}, nicht mehr gepflegt. Neue Wind- und Solarparks können fehlen, geschlossene Anlagen noch enthalten sein. Die Karte zeigt Anlagen ab ${daten.ab_mw} MW, kleinere ab 1 MW stehen in den Listen der Länder. Solardächer fehlen. Pumpspeicher sind ausgenommen, außerhalb Europas können einzelne enthalten sein.`, `Coal, gas and oil: as of ${daten.jahr}. All others: in 36 European countries from powerplantmatching, retrieved on ${datumText(EWA.index.abruf)}, elsewhere from the World Resources Institute, as of ${daten.stand}, no longer maintained. New wind and solar parks may be missing, closed plants may still be included. The map shows plants from ${daten.ab_mw} MW, smaller ones from 1 MW are in the country lists. Solar roofs are missing. Pumped storage is excluded, outside Europe some may still be included.`) }),
    el("p", { class: "notiz", text: t("Grenzen nach Natural Earth. Die Darstellung ist keine Aussage zu strittigen Grenzen.", "Borders from Natural Earth. The depiction makes no statement on disputed borders.") }));
}
