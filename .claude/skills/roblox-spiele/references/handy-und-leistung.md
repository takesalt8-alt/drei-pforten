# Handy und Leistung

## Bedienung

- Unten links sitzt der Joystick, unten rechts der Sprungknopf. Eigene Knöpfe an die Seiten oder nach oben. Aktionsknöpfe links neben oder über den Sprungknopf.
- Knöpfe mindestens 44 Pixel, wichtige 60. `Activated` reagiert auf Tippen, Maus und Gamepad.
- Lage mit `Scale` und `AnchorPoint`, Größe von Knöpfen mit `Offset`. Große Fenster mit `Scale` plus `UISizeConstraint` und `UIAspectRatioConstraint`.
- `ScreenGui.ScreenInsets` auf dem Standard lassen, damit Kamera-Aussparung und obere Leiste frei bleiben. `ResetOnSpawn = false`, wenn das Skript die Oberfläche nur einmal baut.
- Lange Listen: `ScrollingFrame` mit `AutomaticCanvasSize` und `UIListLayout`.
- Texte kurz, ab Größe 16. Zum Lesen nie nur Farbe benutzen (Rot-Grün-Schwäche).
- Tasten nie als einzigen Weg. Für neue Eingaben das Input Action System (`InputAction`, `InputBinding`) nehmen oder `ProximityPrompt`, das auf allen Geräten von allein passt.
- Jede Aktion braucht eine sofortige Antwort: Ton, kurze Bewegung, Zahl. Der Client zeigt sie gleich, der Server bestätigt.

## Ruckeln: erst messen

`F9` öffnet die Entwicklerkonsole, `Strg+F6` (Mac `Cmd+F6`) den MicroProfiler. Auf einem echten, älteren Handy testen, der Emulator zeigt nur die Bildschirmgröße. Danach von oben nach unten:

1. **Zu viele Teile.** Gleiche MeshParts mit gleicher Textur werden gebündelt gezeichnet, also wenige Modelle oft wiederholen. Alles Unbewegte `Anchored`.
2. **Streaming** (`Workspace.StreamingEnabled`) an lassen. Der Client muss damit umgehen, dass ferne Teile fehlen.
3. **Schatten und Durchsichtigkeit.** `CastShadow = false` bei Kleinkram, wenige überlappende halbdurchsichtige Teile, wenige Lichter mit Schatten.
4. **Schleifen.** Kein `while true` und kein `Heartbeat` je Münze oder Gegner. Ein Verwalter für alle, Zuordnung über `CollectionService`-Tags. Lieber auf Ereignisse reagieren.
5. **Kollision.** `CanCollide`, `CanTouch` und `CanQuery` bei Deko aus, `CollisionFidelity` auf `Box` oder `Hull`.
6. **Netz.** Effekte auf dem Client abspielen, der Server schickt nur das Ereignis. Für häufige, unwichtige Werte `UnreliableRemoteEvent`. Drehende Münzen gehören auf den Client.
7. **Speicher.** Verbindungen trennen, `Destroy` statt `Parent = nil`, Tabellen mit `Player` als Schlüssel bei `PlayerRemoving` leeren. Steigt der Speicher ständig, liegt es meist daran.
8. **Texturen** bis 512 Pixel für Kleines, 1024 nur für Großes.

Viele Gegner: Bewegung alle 0,1 bis 0,2 Sekunden berechnen, Wege erst neu suchen, wenn das Ziel sich deutlich bewegt hat, ferne Gegner schlafen lassen.
