// Vergrößern und Verschieben der Weltkarten mit Knöpfen, zwei Fingern, Ziehen und Strg plus Mausrad.
"use strict";
const ZOOM = { hoechstens: 16, schritt: 1.8, ziehenPx: 6 };
// Ausschnitt in Kartenmaßen, für alle drei Karten gemeinsam. „rolle“ ist die seitliche Wischstellung schmaler Schirme von 0 bis 1.
const KARTENSICHT = { x: 0, y: 0, b: KARTE.b, rolle: 0.5 };
const kartenHoehe = (breite) => (breite * KARTE.h) / KARTE.b;
const vergroessert = () => KARTENSICHT.b < KARTE.b;

function setzeSicht(x, y, b) {
  const breite = Math.min(KARTE.b, Math.max(KARTE.b / ZOOM.hoechstens, b));
  KARTENSICHT.b = breite;
  KARTENSICHT.x = Math.min(KARTE.b - breite, Math.max(0, x));
  KARTENSICHT.y = Math.min(KARTE.h - kartenHoehe(breite), Math.max(0, y));
}

// rollen: wischbarer Rahmen, svg: die Karte darin, beiWechsel: zeichnet nach, was nicht im SVG steht.
function zoombar(rollen, svg, beiWechsel = () => {}) {
  const finger = new Map();
  let start = null, gezogen = false, bestellt = false;
  const knopf = (zeichen, name, tun) => el("button", { type: "button", "aria-label": name, title: name, text: zeichen, onclick: tun });
  const mitte = () => { const k = rollen.getBoundingClientRect(); return [k.left + k.width / 2, k.top + k.height / 2]; };
  const naeher = knopf("+", t("Karte vergrößern", "Zoom in"), () => zoome(ZOOM.schritt, ...mitte()));
  const weiter = knopf("−", t("Karte verkleinern", "Zoom out"), () => zoome(1 / ZOOM.schritt, ...mitte()));
  const ganz = knopf(t("Ganze Karte", "Whole map"), t("Ganze Karte zeigen", "Show the whole map"), () => { zeige(0, 0, KARTE.b); naeher.focus({ preventScroll: true }); });

  function rolle() { rollen.scrollLeft = (rollen.scrollWidth - rollen.clientWidth) * KARTENSICHT.rolle; }
  function merkeRolle() { const weg = rollen.scrollWidth - rollen.clientWidth; if (weg > 0) KARTENSICHT.rolle = rollen.scrollLeft / weg; }
  function zeige(x, y, b) { setzeSicht(x, y, b); KARTENSICHT.rolle = 0.5; aktualisiere(); rolle(); }
  function aktualisiere() {
    const { x, y, b } = KARTENSICHT, faktor = KARTE.b / b, fokus = document.activeElement;
    svg.setAttribute("viewBox", `${x} ${y} ${b} ${kartenHoehe(b)}`);
    // Linien, kleine Inseln und Schraffur behalten ihre Größe auf dem Schirm.
    svg.style.setProperty("--zoom", faktor);
    svg.querySelectorAll("circle.klein").forEach((k) => k.setAttribute("r", 3.5 / faktor));
    svg.querySelector("#leer")?.setAttribute("patternTransform", `rotate(45) scale(${1 / faktor})`);
    rollen.classList.toggle("vergroessert", vergroessert());
    naeher.disabled = b <= KARTE.b / ZOOM.hoechstens;
    weiter.disabled = ganz.hidden = !vergroessert();
    // Ein gesperrter Knopf verliert den Fokus, dann übernimmt der andere.
    if (fokus === naeher && naeher.disabled) weiter.focus({ preventScroll: true });
    if (fokus === weiter && weiter.disabled) naeher.focus({ preventScroll: true });
    if (bestellt) return;
    bestellt = true;
    requestAnimationFrame(() => { bestellt = false; beiWechsel(); });
  }
  // Der Punkt unter Finger oder Mauszeiger bleibt beim Zoomen stehen.
  function zoome(faktor, schirmX, schirmY) {
    const k = svg.getBoundingClientRect(), px = (schirmX - k.left) / k.width, py = (schirmY - k.top) / k.height, { x, y, b } = KARTENSICHT;
    const neu = Math.min(KARTE.b, Math.max(KARTE.b / ZOOM.hoechstens, b / faktor));
    setzeSicht(x + px * (b - neu), y + py * (kartenHoehe(b) - kartenHoehe(neu)), neu);
    merkeRolle();
    versteckeHinweis();
    aktualisiere();
  }
  function schiebe(dx, dy) {
    const massstab = KARTENSICHT.b / svg.getBoundingClientRect().width, { x, y } = KARTENSICHT;
    setzeSicht(x - dx * massstab, y - dy * massstab, KARTENSICHT.b);
    // Am Kartenrand wandert der Rest in den wischbaren Rahmen, sonst bliebe auf dem Handy ein Streifen unerreichbar.
    rollen.scrollLeft += -dx - (KARTENSICHT.x - x) / massstab;
    merkeRolle();
    // Oben und unten scrollt der Rest die Seite, damit niemand auf der Karte hängen bleibt.
    const rest = -dy - (KARTENSICHT.y - y) / massstab;
    if (Math.abs(rest) >= 0.5) window.scrollBy({ top: rest, behavior: "instant" });
    versteckeHinweis();
    aktualisiere();
  }

  rollen.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    if (e.isPrimary || !finger.size) { finger.clear(); gezogen = false; start = [e.clientX, e.clientY]; }
    finger.set(e.pointerId, [e.clientX, e.clientY]);
  });
  rollen.addEventListener("pointermove", (e) => {
    const alt = finger.get(e.pointerId);
    if (!alt) return;
    if (e.pointerType === "mouse" && !e.buttons) { finger.clear(); return; }
    const neu = [e.clientX, e.clientY];
    if (finger.size === 2) {
      const anderer = [...finger].find(([id]) => id !== e.pointerId)[1];
      const abstand = (a) => Math.max(20, Math.hypot(a[0] - anderer[0], a[1] - anderer[1]));
      gezogen = true;
      zoome(abstand(neu) / abstand(alt), (neu[0] + anderer[0]) / 2, (neu[1] + anderer[1]) / 2);
      if (vergroessert()) schiebe((neu[0] - alt[0]) / 2, (neu[1] - alt[1]) / 2);
    } else if (vergroessert() && (gezogen || Math.hypot(neu[0] - start[0], neu[1] - start[1]) > ZOOM.ziehenPx)) {
      if (!gezogen) { gezogen = true; rollen.setPointerCapture(e.pointerId); }
      schiebe(neu[0] - alt[0], neu[1] - alt[1]);
    }
    finger.set(e.pointerId, neu);
    if (gezogen) e.stopPropagation();
  }, true);
  for (const ende of ["pointerup", "pointercancel"]) rollen.addEventListener(ende, (e) => finger.delete(e.pointerId));
  // Nach dem Ziehen darf der Klick kein Land öffnen.
  rollen.addEventListener("click", (e) => { if (gezogen) { e.stopPropagation(); e.preventDefault(); gezogen = false; } }, true);
  // Zwei Finger gehören der Karte, sonst vergrößert der Browser die ganze Seite.
  for (const art of ["touchstart", "touchmove"]) rollen.addEventListener(art, (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  rollen.addEventListener("wheel", (e) => { if (e.ctrlKey) { e.preventDefault(); zoome(Math.exp(-Math.max(-50, Math.min(50, e.deltaY)) / 100), e.clientX, e.clientY); } }, { passive: false });
  rollen.addEventListener("scroll", () => { if (vergroessert()) merkeRolle(); });
  // Mit der Tab-Taste erreichte Länder rücken in den Ausschnitt.
  rollen.addEventListener("focus", (e) => {
    if (!vergroessert() || !e.target.matches("[data-iso]:focus-visible")) return;
    const k = e.target.getBBox(), { b } = KARTENSICHT;
    setzeSicht(k.x + k.width / 2 - b / 2, k.y + k.height / 2 - kartenHoehe(b) / 2, b);
    aktualisiere();
  }, true);

  aktualisiere();
  requestAnimationFrame(rolle);
  const leiste = el("div", { class: "zoomleiste", role: "group", "aria-label": t("Kartenausschnitt, Pfeiltasten verschieben", "Map section, arrow keys move it"), onkeydown: (e) => {
    const richtung = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!richtung || !vergroessert()) return;
    e.preventDefault();
    const { width, height } = rollen.getBoundingClientRect();
    schiebe(richtung[0] * width * 0.15, richtung[1] * height * 0.15);
  } }, ganz, weiter, naeher);
  const hinweis = [el("p", { class: "notiz wischhinweis", text: t("Mit zwei Fingern vergrößern, mit einem Finger verschieben.", "Zoom with two fingers, move with one finger.") }),
    el("p", { class: "notiz maushinweis", text: t("Mit + vergrößern, dann mit der Maus ziehen.", "Zoom in with +, then drag with the mouse.") })];
  return { leiste, hinweis, aktualisiere, zeige };
}
