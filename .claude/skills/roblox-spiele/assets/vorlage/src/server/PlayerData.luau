--!strict
-- Spielstände mit Sitzungssperre: Ein Spielstand gehört immer nur einem Server.
-- Sonst kann ein alter Server neuere Daten überschreiben (Verlust oder Verdopplung).

local DataStoreService = game:GetService("DataStoreService")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config")) :: any

local AUTOSAVE_SECONDS = 120
local LOCK_SECONDS = 300 -- muss deutlich größer sein als AUTOSAVE_SECONDS
local LOAD_ATTEMPTS = 6
local SAVE_ATTEMPTS = 3
local RETRY_SECONDS = 5
local MAX_RECEIPTS = 100

export type Data = {
	coins: number,
	speedLevel: number,
	receipts: { [string]: number },
}

type Profile = {
	data: Data,
	sessionId: string,
	releasing: boolean,
	persistent: boolean,
}

local PlayerData = {}

local profiles: { [Player]: Profile } = {}
local store: any = nil

local function defaults(): Data
	return { coins = 0, speedLevel = 0, receipts = {} }
end

-- Ergänzt neue Felder in alten Spielständen.
local function reconcile(saved: any): Data
	local data = if type(saved) == "table" then saved else {}
	for key, value in defaults() :: any do
		if data[key] == nil then
			data[key] = value
		end
	end
	return data
end

local function keyFor(player: Player): string
	return "player_" .. player.UserId
end

-- Zeigt den Stand dem Client (Attribute) und in der Rangliste.
local function publish(player: Player, data: Data)
	player:SetAttribute("Coins", data.coins)
	player:SetAttribute("SpeedLevel", data.speedLevel)

	local leaderstats = player:FindFirstChild("leaderstats")
	if not leaderstats then
		leaderstats = Instance.new("Folder")
		leaderstats.Name = "leaderstats"
		local coins = Instance.new("IntValue")
		coins.Name = "Münzen"
		coins.Parent = leaderstats
		leaderstats.Parent = player
	end
	(leaderstats :: any)["Münzen"].Value = data.coins
end

local function loadProfile(player: Player): Profile?
	local sessionId = HttpService:GenerateGUID(false)

	if not store then
		return { data = defaults(), sessionId = sessionId, releasing = false, persistent = false }
	end

	for attempt = 1, LOAD_ATTEMPTS do
		local loaded: any = nil
		local ok, err = pcall(function()
			store:UpdateAsync(keyFor(player), function(old: any)
				loaded = nil -- Roblox kann diese Funktion mehrmals aufrufen
				local record = if type(old) == "table" then old else {}
				local lock = record.lock
				if lock and lock.id ~= sessionId and os.time() - lock.time < LOCK_SECONDS then
					return nil -- anderer Server hält den Stand noch
				end
				record.data = reconcile(record.data)
				record.lock = { id = sessionId, time = os.time() }
				loaded = record.data
				return record, { player.UserId }
			end)
		end)

		if ok and loaded then
			return { data = loaded, sessionId = sessionId, releasing = false, persistent = true }
		end
		if not ok then
			warn(`[PlayerData] Laden {player.UserId}, Versuch {attempt}: {err}`)
		end
		if player.Parent ~= Players and ok then
			return nil
		end
		if attempt < LOAD_ATTEMPTS then
			task.wait(RETRY_SECONDS)
		end
	end
	return nil
end

local function writeProfile(player: Player, profile: Profile, releaseLock: boolean): boolean
	if not profile.persistent then
		return true
	end

	for attempt = 1, SAVE_ATTEMPTS do
		local lostLock = false
		local ok, err = pcall(function()
			store:UpdateAsync(keyFor(player), function(old: any)
				lostLock = false
				if type(old) ~= "table" or not old.lock or old.lock.id ~= profile.sessionId then
					lostLock = true
					return nil
				end
				old.data = profile.data
				old.lock = if releaseLock then nil else { id = profile.sessionId, time = os.time() }
				return old, { player.UserId }
			end)
		end)

		if ok and not lostLock then
			return true
		end
		if lostLock then
			-- Ein anderer Server hat übernommen. Weiterspielen würde Fortschritt vortäuschen.
			if not profile.releasing then
				player:Kick("Dein Spielstand wurde auf einem anderen Server geöffnet.")
			end
			return false
		end
		warn(`[PlayerData] Speichern {player.UserId}, Versuch {attempt}: {err}`)
		if attempt < SAVE_ATTEMPTS then
			task.wait(2)
		end
	end
	return false
end

local function release(player: Player)
	local profile = profiles[player]
	if not profile or profile.releasing then
		return
	end
	profile.releasing = true
	writeProfile(player, profile, true)
	profiles[player] = nil
end

local function onPlayerAdded(player: Player)
	local profile = loadProfile(player)
	if not profile then
		-- Niemals mit leerem Stand weiterspielen lassen: Er würde den echten überschreiben.
		if player.Parent == Players then
			player:Kick("Dein Spielstand konnte nicht geladen werden. Bitte versuche es in ein paar Minuten noch einmal.")
		end
		return
	end

	profiles[player] = profile
	if player.Parent ~= Players then
		release(player) -- während des Ladens gegangen
		return
	end
	publish(player, profile.data)
	player:SetAttribute("DataLoaded", true)
end

-- Aktueller Stand oder nil, solange er lädt oder gerade weggespeichert wird. Nur lesen!
function PlayerData.get(player: Player): Data?
	local profile = profiles[player]
	if profile and not profile.releasing then
		return profile.data
	end
	return nil
end

-- Einziger Weg, den Stand zu ändern. Gibt change false zurück, gilt die Änderung als abgelehnt.
-- change darf nicht warten (kein task.wait, keine Async-Aufrufe).
function PlayerData.update(player: Player, change: (data: Data) -> boolean?): boolean
	local data = PlayerData.get(player)
	if not data then
		return false
	end
	if change(data) == false then
		return false
	end
	publish(player, data)
	return true
end

-- Sofort speichern. true nur, wenn der Stand wirklich im DataStore liegt.
function PlayerData.saveNow(player: Player): boolean
	local profile = profiles[player]
	if not profile or profile.releasing then
		return false
	end
	return writeProfile(player, profile, false)
end

function PlayerData.addReceipt(data: Data, purchaseId: string)
	data.receipts[purchaseId] = os.time()
	local count, oldestId, oldestTime = 0, nil :: string?, math.huge
	for id, time in data.receipts do
		count += 1
		if id ~= purchaseId and time < oldestTime then
			oldestId, oldestTime = id, time
		end
	end
	if count > MAX_RECEIPTS and oldestId then
		data.receipts[oldestId] = nil
	end
end

function PlayerData.start()
	local ok, result = pcall(function()
		return DataStoreService:GetDataStore(Config.DataStoreName)
	end)
	if ok then
		store = result
	elseif RunService:IsStudio() then
		warn("[PlayerData] Kein DataStore (Spiel noch nicht veröffentlicht?). Es wird NICHT gespeichert.")
	else
		error(`[PlayerData] DataStore nicht verfügbar: {result}`)
	end

	-- Unveröffentlicht oder ohne API-Freigabe scheitert in Studio erst der erste Zugriff.
	if store and RunService:IsStudio() then
		local reachable, err = pcall(function()
			store:GetAsync("studio_check")
		end)
		if not reachable then
			warn(`[PlayerData] Studio ohne DataStore-Zugriff, es wird NICHT gespeichert: {err}`)
			store = nil
		end
	end

	Players.PlayerRemoving:Connect(release)
	Players.PlayerAdded:Connect(onPlayerAdded)
	for _, player in Players:GetPlayers() do
		task.spawn(onPlayerAdded, player)
	end

	task.spawn(function()
		while true do
			task.wait(AUTOSAVE_SECONDS)
			for player in table.clone(profiles) do
				task.spawn(PlayerData.saveNow, player)
				task.wait(0.1) -- Anfragen verteilen
			end
		end
	end)

	-- Roblox beendet den Server spätestens nach 30 Sekunden.
	game:BindToClose(function()
		for player in table.clone(profiles) do
			task.spawn(release, player)
		end
		local deadline = os.clock() + 25
		while next(profiles) and os.clock() < deadline do
			task.wait(0.1)
		end
	end)
end

return PlayerData
