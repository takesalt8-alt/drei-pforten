--!strict
-- Einziger Server-Einstieg. Neue Systeme werden als Modul angelegt und hier gestartet.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config")) :: any
local PlayerData = require(script.Parent:WaitForChild("PlayerData")) :: any
local Purchases = require(script.Parent:WaitForChild("Purchases")) :: any
local RemoteGuard = require(script.Parent:WaitForChild("RemoteGuard")) :: any
local World = require(script.Parent:WaitForChild("World")) :: any

local remotes = Instance.new("Folder")
remotes.Name = "Remotes"
local buyUpgrade = Instance.new("RemoteEvent")
buyUpgrade.Name = "BuyUpgrade"
buyUpgrade.Parent = remotes
remotes.Parent = ReplicatedStorage

local function applySpeed(player: Player)
	local data = PlayerData.get(player)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if data and humanoid then
		humanoid.WalkSpeed = Config.Speed.Base + data.speedLevel * Config.Speed.PerLevel
	end
end

local function onPlayerAdded(player: Player)
	player.CharacterAdded:Connect(function(character)
		character:WaitForChild("Humanoid", 10)
		applySpeed(player)
	end)
	-- Der Spielstand kann nach der Figur fertig werden.
	player:GetAttributeChangedSignal("SpeedLevel"):Connect(function()
		applySpeed(player)
	end)
	applySpeed(player)
end

-- Der Client nennt nur, WAS er will. Preis und Guthaben kennt allein der Server.
RemoteGuard.on(buyUpgrade, {
	perSecond = 4,
	burst = 6,
	args = { RemoteGuard.oneOf({ "Speed" }) },
}, function(player: Player, _upgrade: string)
	PlayerData.update(player, function(data)
		if data.speedLevel >= Config.Speed.MaxLevel then
			return false
		end
		local price = Config.speedPrice(data.speedLevel)
		if data.coins < price then
			return false
		end
		data.coins -= price
		data.speedLevel += 1
		return true
	end)
end)

World.start()
Players.PlayerAdded:Connect(onPlayerAdded)
for _, player in Players:GetPlayers() do
	task.spawn(onPlayerAdded, player)
end
-- PlayerData vor Purchases: Belege brauchen einen geladenen Spielstand.
PlayerData.start()
Purchases.start()
