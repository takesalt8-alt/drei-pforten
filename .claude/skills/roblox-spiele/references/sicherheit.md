# Cheat-Schutz

Grundsatz: Ein Cheater kann jedes RemoteEvent beliebig oft mit beliebigen Werten auslösen, jedes LocalScript und alles in `ReplicatedStorage` lesen und die eigene Figur weitgehend frei bewegen. Verstecken hilft nicht, nur Prüfen auf dem Server.

## Reihenfolge der Prüfung

1. Rate und Typen: `RemoteGuard.on(remote, { perSecond, burst, args }, handler)`.
2. Zahlen mit `RemoteGuard.number` oder `.integer` samt Grenzen. NaN rutscht sonst durch jeden Vergleich: `nan < preis` ist falsch, und der Kauf geht durch.
3. Spielregel: lebt die Figur, ist sie nah genug, ist die Abklingzeit um, gehört ihr der Gegenstand, reicht das Geld?
4. Erst dann ändern, in **einem** Schritt ohne Warten zwischen Prüfen und Abziehen. Mit `task.wait` oder einem Async-Aufruf dazwischen kann man zweimal vom selben Geld kaufen.

`RemoteGuard` lehnt optionale Argumente ab. Tabellen als Argument vermeiden. Gehen sie nicht anders, jedes Feld einzeln prüfen und die Länge begrenzen. Instanzen auf Klasse und Ort prüfen: `typeof(x) == "Instance" and x:IsDescendantOf(erlaubterOrdner)`.

## Beispiel: Schwertschlag

```luau
local lastHit: { [Player]: number } = {} -- bei PlayerRemoving leeren

RemoteGuard.on(swing, { perSecond = 5, burst = 5, args = {} }, function(player)
	local now = os.clock()
	if now - (lastHit[player] or 0) < 0.5 then
		return
	end
	lastHit[player] = now

	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if not root then
		return
	end
	-- Der Server sucht selbst nach Zielen. Der Client nennt weder Ziel noch Schaden.
	local seen = {}
	for _, part in workspace:GetPartBoundsInRadius(root.Position + root.CFrame.LookVector * 4, 5) do
		local model = part:FindFirstAncestorOfClass("Model")
		local humanoid = model and model:FindFirstChildOfClass("Humanoid")
		if humanoid and model ~= player.Character and not seen[humanoid] then
			seen[humanoid] = true
			humanoid:TakeDamage(20)
		end
	end
end)
```

## Weitere Punkte

- **`RemoteFunction:InvokeClient` meiden.** Antwortet der Client nicht, hängt der Server-Thread.
- **`Touched`** kann der Client fälschen. Abstand auf dem Server prüfen wie in `World.luau`.
- **ProximityPrompt und ClickDetector** ebenfalls als bloßen Wunsch behandeln und den Abstand prüfen.
- **Obby-Checkpoints** nur der Reihe nach annehmen: neuer Punkt = alter + 1.
- **Tempo- und Teleportprüfung** mit Spielraum. Schlechtes Internet sieht aus wie Cheaten. Zurücksetzen statt bannen.
- **Geheimnisse** (Webhooks, Schlüssel, Admin-Regeln) nur in `ServerScriptService` oder `ServerStorage`, Schlüssel am besten über `HttpService:GetSecret`.
- **Gratis-Modelle** aus der Toolbox vor dem Einbau nach Skripten durchsuchen. Warnzeichen: `require(<lange Nummer>)`, `getfenv`, `loadstring`, unleserlicher Code. Im Zweifel Skripte löschen und nur die Teile behalten.
- **Geheime Admin-Befehle** an `player.UserId` binden, nie an den Namen.

## Server Authority

Seit Juli 2026 gibt es für alle Spiele ein Modell, bei dem der Server auch die Bewegung bestimmt (`Workspace.AuthorityMode` auf `Server`). Es lohnt sich bei Kampf-, Renn- und Wettbewerbsspielen. Es ändert aber, wie Eingaben und Bewegung geschrieben werden (`RunService:BindToSimulation`, Input Action System) und schaltet Streaming und verzögerte Signale mit ein. Nicht nebenbei in ein fertiges Spiel einbauen. Vorher lesen: https://create.roblox.com/docs/projects/server-authority. Remote-Prüfungen braucht es trotzdem.
