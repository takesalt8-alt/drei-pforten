--!strict
-- Käufe mit Robux. ProcessReceipt darf im ganzen Spiel nur EINMAL gesetzt werden.

local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config")) :: any
local PlayerData = require(script.Parent:WaitForChild("PlayerData")) :: any

local Purchases = {}

local function processReceipt(receipt: any): Enum.ProductPurchaseDecision
	local player = Players:GetPlayerByUserId(receipt.PlayerId)
	local product = Config.Products[receipt.ProductId]
	if not player then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	if not product then
		warn(`[Purchases] Unbekanntes Produkt {receipt.ProductId}. In Config.Products eintragen!`)
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end

	-- Ware und Beleg landen im selben Datensatz. So gibt es nie das eine ohne das andere.
	local purchaseId = tostring(receipt.PurchaseId)
	local applied = PlayerData.update(player, function(data)
		if data.receipts[purchaseId] == nil then
			data.coins += product.Coins
			PlayerData.addReceipt(data, purchaseId)
		end
		return true
	end)

	-- Erst bestätigen, wenn es gespeichert ist. Sonst fragt Roblox später erneut.
	if applied and PlayerData.saveNow(player) then
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
	return Enum.ProductPurchaseDecision.NotProcessedYet
end

function Purchases.start()
	MarketplaceService.ProcessReceipt = processReceipt
end

return Purchases
