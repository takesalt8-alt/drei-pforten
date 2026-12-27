--!strict
-- Baut eine einfache Testwelt und verteilt Münzen. Durch eigene Karte ersetzbar.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config")) :: any
local PlayerData = require(script.Parent:WaitForChild("PlayerData")) :: any

local World = {}

local random = Random.new()

local function randomPosition(): Vector3
	local half = Config.Coins.AreaSize / 2
	return Vector3.new(random:NextNumber(-half, half), 3, random:NextNumber(-half, half))
end

local function spawnCoin(parent: Instance)
	local coin = Instance.new("Part")
	coin.Name = "Coin"
	coin.Shape = Enum.PartType.Cylinder
	coin.Size = Vector3.new(0.4, 3, 3)
	coin.Color = Color3.fromRGB(255, 200, 40)
	coin.Material = Enum.Material.SmoothPlastic
	coin.Anchored = true
	coin.CanCollide = false
	coin.CastShadow = false
	coin.Position = randomPosition()

	local available = true
	coin.Touched:Connect(function(hit)
		if not available then
			return
		end
		local character = hit.Parent
		local player = character and Players:GetPlayerFromCharacter(character :: Model)
		local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not player or not root then
			return
		end
		-- Touched-Ereignisse lassen sich vom Client fälschen, der Abstand auf dem Server schwerer.
		if (root.Position - coin.Position).Magnitude > Config.Coins.MaxPickupDistance then
			return
		end

		local collected = PlayerData.update(player, function(data)
			data.coins += Config.Coins.Value
			return true
		end)
		if not collected then
			return
		end

		available = false
		coin.Transparency = 1
		task.delay(Config.Coins.RespawnSeconds, function()
			coin.Position = randomPosition()
			coin.Transparency = 0
			available = true
		end)
	end)

	coin.Parent = parent
end

function World.start()
	-- Eigene Karte vorhanden? Dann nichts darüberbauen.
	if not Workspace:FindFirstChildWhichIsA("SpawnLocation", true) then
		local size = Config.Coins.AreaSize + 40

		local ground = Instance.new("Part")
		ground.Name = "Ground"
		ground.Size = Vector3.new(size, 4, size)
		ground.Position = Vector3.new(0, -2, 0)
		ground.Anchored = true
		ground.Color = Color3.fromRGB(96, 170, 90)
		ground.Material = Enum.Material.Grass
		ground.Parent = Workspace

		local spawnPad = Instance.new("SpawnLocation")
		spawnPad.Size = Vector3.new(12, 1, 12)
		spawnPad.Position = Vector3.new(0, 0.5, 0)
		spawnPad.Anchored = true
		spawnPad.Neutral = true
		spawnPad.Parent = Workspace
	end

	local folder = Instance.new("Folder")
	folder.Name = "Coins"
	folder.Parent = Workspace
	for _ = 1, Config.Coins.Count do
		spawnCoin(folder)
	end
end

return World
