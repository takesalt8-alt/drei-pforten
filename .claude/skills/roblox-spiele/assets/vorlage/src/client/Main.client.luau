--!strict
-- Anzeige und Eingabe. Der Client zeigt nur an, was der Server über Attribute meldet.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config")) :: any
local buyUpgrade = ReplicatedStorage:WaitForChild("Remotes"):WaitForChild("BuyUpgrade") :: RemoteEvent

local player = Players.LocalPlayer

local gui = Instance.new("ScreenGui")
gui.Name = "Hud"
gui.ResetOnSpawn = false

local function round(target: GuiObject)
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, 12)
	corner.Parent = target
end

local coinsLabel = Instance.new("TextLabel")
coinsLabel.AnchorPoint = Vector2.new(0.5, 0)
coinsLabel.Position = UDim2.new(0.5, 0, 0, 8)
coinsLabel.Size = UDim2.fromOffset(200, 44)
coinsLabel.BackgroundColor3 = Color3.fromRGB(30, 34, 45)
coinsLabel.TextColor3 = Color3.fromRGB(255, 215, 90)
coinsLabel.Font = Enum.Font.GothamBold
coinsLabel.TextSize = 22
coinsLabel.Text = "Lädt …"
round(coinsLabel)
coinsLabel.Parent = gui

-- Links, oberhalb des Joysticks: am Handy frei von Joystick und Sprungknopf.
local speedButton = Instance.new("TextButton")
speedButton.AnchorPoint = Vector2.new(0, 0.5)
speedButton.Position = UDim2.new(0, 12, 0.36, 0)
speedButton.Size = UDim2.fromOffset(150, 60)
speedButton.BackgroundColor3 = Color3.fromRGB(52, 120, 246)
speedButton.TextColor3 = Color3.new(1, 1, 1)
speedButton.Font = Enum.Font.GothamBold
speedButton.TextSize = 18
speedButton.Text = ""
speedButton.Visible = false
round(speedButton)
speedButton.Parent = gui

local function refresh()
	if not player:GetAttribute("DataLoaded") then
		return
	end
	local coins = player:GetAttribute("Coins") or 0
	local level = player:GetAttribute("SpeedLevel") or 0
	coinsLabel.Text = `{coins} Münzen`

	speedButton.Visible = true
	if level >= Config.Speed.MaxLevel then
		speedButton.Text = "Tempo: Maximum"
		speedButton.BackgroundTransparency = 0.5
		return
	end
	local price = Config.speedPrice(level)
	speedButton.Text = `Schneller ({level + 1})\n{price} Münzen`
	speedButton.BackgroundTransparency = if coins >= price then 0 else 0.5
end

for _, name in { "DataLoaded", "Coins", "SpeedLevel" } do
	player:GetAttributeChangedSignal(name):Connect(refresh)
end

-- Activated statt MouseButton1Click: gilt für Tippen, Maus und Gamepad.
speedButton.Activated:Connect(function()
	buyUpgrade:FireServer("Speed")
end)

refresh()
gui.Parent = player:WaitForChild("PlayerGui")
