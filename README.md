# Energiewende-Weltatlas

## [▶ Weltatlas öffnen](https://dario-lanz.github.io/energiewende-weltatlas/)

[![Weltkarte: Anteil erneuerbarer Energien am Strom im Jahr 2024. Klick öffnet den Weltatlas.](vorschau.png)](https://dario-lanz.github.io/energiewende-weltatlas/)

*Abbildung 1: Weltkarte des Atlas. Ein Klick öffnet die Seite.*

Der Atlas zeigt, wie weit 231 Länder und Gebiete mit der Energiewende sind, was als Nächstes helfen würde und was jeder selbst tun kann. Er ist für alle gemacht, die sich ein Bild machen wollen, auch ohne technisches Vorwissen. Für Politik und Verwaltung gibt es je Land ein druckbares Lagebild. Die Seite läuft im Browser auf Handy, Tablet und Rechner, auf Deutsch und Englisch.

## Was der Atlas zeigt

*Tabelle 1: Inhalte der Seite, Stand 25.12.2026*

| Bereich | Inhalt |
|---|---|
| Länder | Strommix, CO₂ sowie Ausbau von Wind und Solar. Für Deutschland zusätzlich Ziele, EEG 2027 und Eingriffe wegen Netzengpässen |
| Karten | 13 Kennzahlen im Zeitverlauf und über 29.000 Kraftwerke ab 10 MW, mit Vergrößern und Filtern |
| Rechner | Vom Groben ins Feine: Welt, Land, Energieträger, einzelnes Kraftwerk. Für Deutschland bis zur einzelnen Stunde des Jahres 2025 |
| Stromhandel | Einfuhr und Ausfuhr je Land und Jahr, für Deutschland auch mit den einzelnen Nachbarn |
| Lösungen | Lösungswege je Land und Szenarien zum Ausprobieren |
| Mein Einfluss | Rechner für den eigenen Alltag |
| Häufige Fragen | Acht kurze Antworten mit Quelle, zum Beispiel zu Dunkelflaute, Stromausfall und Kosten |
| Berichte und Studien | Über 1.400 Berichte, dazu Länderprofile und neue wissenschaftliche Studien, nach Ländern geordnet und verlinkt |
| Vergleich und Rangliste | Bis zu fünf Länder nebeneinander, alle Länder nach einer Kennzahl geordnet |

## Stand und Grenzen

1. **Erneuerung:** Die Daten wurden am 25.12.2026 abgerufen. Eine automatische Erneuerung ist vorbereitet, aber noch nicht eingeschaltet.
2. **Kraftwerke:** Kohle, Gas und Öl haben den Stand 2025. Andere Kraftwerke außerhalb von 36 europäischen Ländern haben den Stand 2021. Neue Wind- und Solarparks können fehlen, geschlossene Anlagen noch enthalten sein.
3. **Lücken:** Manche Länder melden wenig. Fehlt ein Wert, steht das auf der Seite. Elektroautos, Speicher und Wasserstoff fehlen als Länderreihen.
4. **Rechner:** Die Ergebnisse sind vereinfachte Rechnungen und keine Prognosen. Die Annahmen stehen dabei und lassen sich ändern.
5. **Berichte:** Ein Teil der Liste wurde von Hand geprüft. Der größere Teil wurde automatisch gefunden, einzelne Treffer können unpassend sein.

## Daten, Lizenzen und Datenschutz

Zu den Zahlen nennt die Seite Quelle, Lizenz und Abrufdatum. Alle Quellen stehen dort unter „Quellen“. Die Länderwerte liegen in `daten/energiewende-weltatlas.csv`, die Lizenzen dazu in `daten/QUELLEN.txt`. Die eigene Aufbereitung steht unter CC BY 4.0, soweit die jeweilige Quelle es erlaubt.

Die Seite lädt nichts von fremden Servern nach, setzt keine Cookies und misst keine Besuche.

## Was liegt wo?

*Tabelle 2: Die beiden Repositories*

| Repository | Inhalt | Sichtbarkeit |
|---|---|---|
| [energiewende-weltatlas](https://github.com/Dario-Lanz/energiewende-weltatlas) (dieses hier) | Die fertige Seite und alle Daten | Öffentlich |
| energiewende-weltatlas-app | Programm, das die Daten lädt, prüft und die Seite baut, dazu Recherche und Arbeitsnotizen | Privat |

```text
energiewende-weltatlas/
├── index.html      Einstieg der Seite
├── *.js, stil.css  Ansichten, Diagramme und Gestaltung
├── daten/          Alle Daten, CSV und Quellenliste
└── vorschau.png    Bild für diese Beschreibung
```

*Abbildung 2: Aufbau dieses Repositorys*

Es gibt nichts zu installieren, und die Seite braucht keine fremden Bibliotheken. Sie wird aus einem Programm erzeugt. Änderungen von Hand gehen beim nächsten Bau verloren.

## Urheber

© 2026 Dario Lanz. Das gilt für Gestaltung und Programm. Für den Programmcode ist noch keine freie Lizenz vergeben. Die Daten stammen von den genannten Quellen und stehen unter deren Lizenzen.
