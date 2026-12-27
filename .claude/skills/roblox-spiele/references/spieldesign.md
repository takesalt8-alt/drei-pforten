# Spieldesign, Shop, Veröffentlichung

## Die ersten fünf Minuten

Die meisten gehen sehr früh wieder. Deshalb: nach 10 Sekunden etwas tun können, nach 30 Sekunden die erste Belohnung, nach 2 Minuten das erste Upgrade. Keine Textfenster zum Start. Ein Pfeil oder Leuchten zeigt das nächste Ziel. Weit sichtbar steht etwas Großes, das man noch nicht hat.

## Genres und kleinste spielbare Fassung

| Genre | Schleife | Erste Fassung | Typischer Fehler |
|---|---|---|---|
| Obby | springen, Checkpoint, schwerer | 15 Stufen, Checkpoints, Stufenzähler | zu schwer ab Stufe 5 |
| Simulator | sammeln, verkaufen, verbessern, neues Gebiet | 1 Gebiet, 1 Upgrade, 1 Tor | nur Zahlen, kein sichtbarer Fortschritt |
| Tycoon | Knopf kaufen, mehr Einkommen, bauen | 1 Grundstück, 10 Knöpfe, Einsammelstelle | lange Wartezeiten ohne Tätigkeit |
| Rundenspiel | Lobby, Runde, Sieger, Shop | 1 Karte, 1 Modus, 90 Sekunden | läuft nicht mit wenigen Spielern |
| Tower Defense | platzieren, Welle, verbessern | 1 Weg, 3 Türme, 10 Wellen | ein Turm schlägt alle |
| Horror | erkunden, verstecken, entkommen | 1 Gebäude, 1 Gegner, 1 Ziel | Schreckmomente nutzen sich ab |
| Rollenspiel | Rolle wählen, Orte nutzen, Freunde | 1 Straße, 3 Rollen, Fahrzeuge | leere, tote Karte |

Ein neues Spiel hat fast leere Server. Es muss allein Spaß machen, mit Bots oder Einzelzielen. Runden ab einem Spieler starten lassen oder ab dem zweiten mit Bots auffüllen.

## Balance

- Preise als Kurve: `Preis = Grundpreis * Faktor ^ Stufe`, Faktor 1,15 bei vielen Stufen, bis 1,6 bei wenigen.
- Rechne in Zeit: Preis geteilt durch Einkommen je Minute. Erstes Upgrade nach etwa 1 Minute, danach langsam länger. Vor dem Übergeben eine kleine Tabelle rechnen, statt zu raten.
- Einkommen und Preise nur in `Config.luau`.
- Bald eine zweite Verwendung für Geld einbauen, sonst sammelt es sich an.

## Wiederkommen, ohne zu tricksen

Gut: Sammelalbum, sichtbarer Rang, tägliches Ziel, neue Gebiete, gemeinsames Spielen mit Bonus, regelmäßige kleine Updates. Viele Spieler sind Kinder. Deshalb keine falschen Countdowns, keine Strafe fürs Aufhören, keine Kauffenster direkt nach einer Niederlage, keine versteckten Preise.

## Shop

Verkaufe Aussehen, Bequemlichkeit und Extras, keinen unschlagbaren Vorteil gegen andere. Ein sinnvoller Anfang sind ein Gamepass (z. B. doppelte Münzen), zwei bis drei Produkte in Stufen und ein kostenloser Weg zu allem Wichtigen. Der Shop ist ein Knopf, kein Fenster beim Start. Erst einbauen, wenn das Spiel ohne ihn Spaß macht. Zufallskäufe: Regeln in `daten-und-kaeufe.md`.

## Veröffentlichen

Bedingungen ändern sich oft. Vorher nachsehen: https://create.roblox.com/docs/production/publishing/publish-experiences-and-places. Stand 2026:

- Für ein öffentliches Spiel braucht das Konto eine Alters- oder Ausweisprüfung oder erfüllt eine andere von Roblox genannte Bedingung. Privat bauen und mit eingeladenen Leuten testen geht ohne.
- Der Fragebogen zur Inhaltsreife ist Pflicht und muss ehrlich ausgefüllt sein. Davon hängt ab, wer das Spiel sieht.
- Für jüngere Zielgruppen („Kids“ und „Select“) gibt es zusätzliche Bedingungen: https://create.roblox.com/docs/production/publishing/kids-and-select
- Minderjährige: Konto- und Geldfragen zusammen mit den Eltern.

Vor dem Start: Symbol und Vorschaubilder zeigen echtes Spielgeschehen, Name sagt, was man tut, alle Käufe einmal getestet, Handy getestet, zwei Leute gleichzeitig getestet. Keine fremden Marken, Figuren oder Lieder ohne Erlaubnis.

Danach in den Statistiken zuerst auf Sitzungsdauer und Wiederkehr am nächsten Tag schauen. Gehen die Leute nach zwei Minuten, hilft keine Werbung, sondern ein besserer Einstieg. Mit `AnalyticsService` und Trichter-Ereignissen lässt sich sehen, an welcher Stelle sie gehen.
