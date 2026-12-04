# ExpenseTrack – Finanztracker

Eine einfache Webapp zur Verwaltung persönlicher Finanzen. Läuft komplett im Browser, ohne Server und ohne Konto.

## Funktionen

- Einnahmen und Ausgaben erfassen
- Ausgaben kategorisieren
- Monatliche Statistiken mit Diagrammen (Chart.js)
- Monatsbudget mit Fortschrittsbalken
- CSV-Export (aktueller Monat oder alle Buchungen)
- Daten bleiben im Browser (LocalStorage)

## Technologien

HTML, CSS, JavaScript, [Chart.js](https://www.chartjs.org/), LocalStorage

## Starten

Datei `index.html` per Doppelklick im Browser öffnen. Für die Diagramme wird eine Internetverbindung benötigt.

## Anpassen

Währung und Kategorien lassen sich oben in `app.js` ändern.

## Hinweis

Die Daten liegen nur im Browser des jeweiligen Geräts. Wer den Browser-Speicher löscht, verliert die Daten – nutze deshalb regelmässig den CSV-Export als Sicherung.
