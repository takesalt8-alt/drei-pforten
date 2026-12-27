# Spielstände und Käufe

## So arbeitet `PlayerData`

- Ein Schlüssel je Spieler (`player_<UserId>`) mit `{ data, lock }`. Alles Zusammengehörige liegt in einem Datensatz, damit es ganz oder gar nicht gespeichert wird.
- Beim Laden setzt `UpdateAsync` in einem Zug eine Sperre. Hält ein anderer Server sie noch, wird bis zu etwa 30 Sekunden gewartet, danach freundlich gekickt.
- Autosave alle 120 Sekunden frischt die Sperre auf. Nach 300 Sekunden gilt sie als verfallen. Nach einem Serverabsturz kann ein Spieler deshalb bis zu 5 Minuten ausgesperrt sein. Das ist Absicht: Lieber kurz warten als Fortschritt verlieren.
- Beim Verlassen und beim Serverende (`BindToClose`, höchstens 30 Sekunden) wird gespeichert und freigegeben.
- In Studio ohne DataStore-Zugriff läuft das Spiel mit Startwerten und speichert nicht. Eine gelbe Warnung im Output sagt das.

Regeln beim Erweitern:

- `update` nie mit Warten darin.
- Speicherbar sind nur Zahlen, Texte, Wahrheitswerte und Tabellen daraus. `Vector3`, `Color3` und Instanzen vorher in Zahlen oder Namen umwandeln. Keine gemischten Tabellen (Liste und Namen zugleich), keine Lücken in Listen, kein NaN.
- Feld umbenennen oder umrechnen: eine Zahl `version` in `defaults()` aufnehmen und beim Laden Schritt für Schritt umbauen. `reconcile` ergänzt nur fehlende Felder der obersten Ebene.
- `Config.DataStoreName` bei einem veröffentlichten Spiel nicht ändern, sonst sind alle Stände weg. Vorher ausdrücklich nachfragen.
- Ein Wert darf höchstens 4 MB groß sein, ein Schlüssel höchstens 50 Zeichen lang.
- Die Anfragegrenzen hat Roblox 2026 umgebaut, die Zahlen im Netz widersprechen sich. Vor lastkritischen Entscheidungen nachsehen: https://create.roblox.com/docs/cloud-services/data-stores/error-codes-and-limits. Mit einem Autosave alle zwei Minuten ist man weit davon entfernt. Bei jeder Münze zu speichern ist falsch.

Bestenliste über alle Server: `OrderedDataStore`, nur ganze Zahlen, beim Speichern mitschreiben, etwa jede Minute einmal lesen. Tausch zwischen Spielern: beide Stände im selben Server ändern, dann beide sofort speichern. Ein Absturz dazwischen kann verdoppeln, deshalb bei wertvollen Dingen ein Tauschprotokoll mitführen.

## Entwicklerprodukte (mehrfach kaufbar)

1. Produkt im Creator Dashboard anlegen (Spiel > Monetarisierung > Entwicklerprodukte), Nummer kopieren.
2. In `Config.Products` eintragen: `[Nummer] = { Coins = 500 }`. Für andere Waren `processReceipt` erweitern und die Ware im selben `update` gutschreiben.
3. Auf dem Client: `MarketplaceService:PromptProductPurchase(player, nummer)`.

Gutgeschrieben wird ausschließlich in `ProcessReceipt`. `PromptProductPurchaseFinished` kommt auch, wenn die Zahlung nicht durchging. Ablauf: Ware und Beleg zusammen eintragen, speichern, erst dann `PurchaseGranted`. Klappt etwas nicht, `NotProcessedYet`: Roblox fragt später erneut, und der Beleg verhindert doppelte Ware. Verschwindet eine Produktnummer aus `Config.Products`, bleiben offene Käufe hängen. Alte Nummern also stehen lassen.

## Gamepässe (einmalig, dauerhaft)

```luau
local function ownsPass(player: Player, passId: number): boolean
	local ok, owns = pcall(MarketplaceService.UserOwnsGamePassAsync, MarketplaceService, player.UserId, passId)
	return ok and owns
end
```

Beim Betreten auf dem Server prüfen und das Ergebnis merken. Zusätzlich auf dem Server `PromptGamePassPurchaseFinished` abhören, damit der Pass ohne Neustart wirkt. Preise nicht fest einbauen, sondern mit `MarketplaceService:GetProductInfoAsync` holen, denn sie können je Region abweichen.

## Zufallskäufe (Eier, Kisten, Glücksrad)

Sobald Robux im Spiel sind, auch über gekaufte Spielwährung, gelten strenge Regeln:

- Vor dem Kauf die Chance **jedes einzelnen** Ergebnisses als Prozentzahl zeigen, Summe 100 %. Nur nach Seltenheit zusammengefasst reicht nicht. Ein Fenster hinter einem Knopf „Info“ oder „Details“ ist erlaubt, ein bloßes (i) nicht.
- Glücks-Boni und Garantien mit Zahlen erklären und in den angezeigten Chancen berücksichtigen.
- Jedes Ergebnis muss etwas geben, keine Nieten.
- Auf dem Server `PolicyService:GetPolicyInfoForPlayerAsync(player)` abfragen. Ist `ArePaidRandomItemsRestricted` wahr, den Kauf sperren oder einen direkten Kauf anbieten. Scheitert die Abfrage, wie gesperrt behandeln.
- Für den Handel mit bezahlten Dingen `IsPaidItemTradingAllowed` prüfen.

Anzeige und Auslosung müssen dieselbe Tabelle nutzen, sonst laufen sie auseinander. Aktueller Stand: https://create.roblox.com/docs/production/monetization/paid-random-items
