# Energiewende-Weltatlas

## [▶ Weltatlas öffnen](https://dario-lanz.github.io/energiewende-weltatlas/)

[![Weltkarte: Anteil erneuerbarer Energien am Strom im Jahr 2024. Klick öffnet den Weltatlas.](vorschau.png)](https://dario-lanz.github.io/energiewende-weltatlas/)

Interaktive Seite zum Stand der Energiewende in 231 Ländern und Gebieten: Strommix, CO₂, Ausbau von Wind und Solar, Weltkarte, Vergleich, Rangliste und eine Vertiefung für Deutschland. Der Rechner führt vom Groben ins Feine: Welt, Land, Energieträger, einzelnes Kraftwerk. Für Deutschland geht er zusätzlich vom Jahr bis zur einzelnen Stunde.

Außerdem: eine Karte mit über 29.000 Kraftwerken, Einzelseiten bis zur kleinen Anlage, eine Übersicht zum Stromhandel, Lösungswege je Land, ein Rechner für den eigenen Einfluss, ein druckbares Lagebild für Entscheidende und neue Studien je Land mit Archiv. Auf Deutsch und Englisch, für Handy, Tablet und Rechner.

Jede Zahl nennt Quelle, Lizenz und Abrufdatum. Die Seite lädt nichts von fremden Servern nach, setzt keine Cookies und misst keine Besuche.

## Was ist öffentlich, was ist privat?

| Repository | Inhalt | Sichtbarkeit |
|---|---|---|
| **energiewende-weltatlas** (dieses hier) | Die fertige Seite und alle Daten im Ordner `daten/` | Für die Öffentlichkeit bestimmt |
| **energiewende-weltatlas-app** | Programm, das die Daten lädt, prüft und die Seite baut, dazu Recherche und Arbeitsnotizen | Privat |

Zum Ansehen und Nutzen der Seite reicht dieses Repository.

## Urheber
© 2026 Dario Lanz. Das gilt für Gestaltung und Programm. Die Daten stammen von den genannten Quellen und stehen unter deren Lizenzen.

## Aufbau
Die Seite besteht aus `index.html`, den Skripten (`.js`), `stil.css`, `symbol.svg` und dem Ordner `daten/`. Es gibt nichts zu installieren, und die Seite braucht keine fremden Bibliotheken oder Dienste. Im Rechner lassen sich die Annahmen mit eigenen, neueren Werten überschreiben.

## Daten und Lizenzen
Alle Quellen mit Lizenz stehen in der Seite unter „Quellen“, alle Länderwerte in `daten/energiewende-weltatlas.csv`, die Lizenzen dazu in `daten/QUELLEN.txt`. Die eigene Aufbereitung steht unter CC BY 4.0, soweit die jeweilige Quelle es erlaubt. Für den Programmcode ist noch keine freie Lizenz vergeben.

Dieses Repository wird aus einer Datenpipeline erzeugt. Änderungen von Hand gehen beim nächsten Bau verloren.
