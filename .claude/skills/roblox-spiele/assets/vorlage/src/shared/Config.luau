--!strict
-- Alle Stellschrauben des Spiels an einer Stelle.
-- Achtung: Clients können dieses Modul lesen. Keine Geheimnisse hier ablegen.

local Config = {}

-- Neuer Name = alle Spielstände beginnen von vorn.
Config.DataStoreName = "PlayerData_v1"

Config.Coins = {
	Count = 30, -- Münzen gleichzeitig in der Welt
	Value = 5,
	RespawnSeconds = 8,
	AreaSize = 180, -- Kantenlänge des Feldes in Studs
	MaxPickupDistance = 16, -- Studs, fängt gefälschte Berührungen ab
}

Config.Speed = {
	Base = 16,
	PerLevel = 2,
	MaxLevel = 10,
	BasePrice = 25,
	PriceGrowth = 1.6,
}

-- Entwicklerprodukte: [Produkt-ID] = { Coins = Menge }
-- Beispiel: [1234567890] = { Coins = 500 },
Config.Products = {} :: { [number]: { Coins: number } }

function Config.speedPrice(level: number): number
	return math.floor(Config.Speed.BasePrice * Config.Speed.PriceGrowth ^ level)
end

return Config
