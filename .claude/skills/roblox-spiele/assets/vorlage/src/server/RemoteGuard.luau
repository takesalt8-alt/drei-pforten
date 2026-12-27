--!strict
-- Jeder Remote läuft hier durch: Aufrufrate, Anzahl und Typ der Argumente.
-- Spielregeln (Preis, Abstand, Besitz) prüft danach der jeweilige Handler.

local Players = game:GetService("Players")

local RemoteGuard = {}

export type Check = (value: any) -> boolean
export type Options = { perSecond: number, burst: number, args: { Check } }

type Bucket = { tokens: number, last: number }

function RemoteGuard.number(min: number, max: number): Check
	return function(value)
		-- value == value ist nur bei NaN falsch
		return type(value) == "number" and value == value and value >= min and value <= max
	end
end

function RemoteGuard.integer(min: number, max: number): Check
	local inRange = RemoteGuard.number(min, max)
	return function(value)
		return inRange(value) and value % 1 == 0
	end
end

function RemoteGuard.oneOf(allowed: { string }): Check
	return function(value)
		return type(value) == "string" and table.find(allowed, value) ~= nil
	end
end

function RemoteGuard.on(remote: RemoteEvent, options: Options, handler: (player: Player, ...any) -> ())
	local buckets: { [Player]: Bucket } = {}

	Players.PlayerRemoving:Connect(function(player)
		buckets[player] = nil
	end)

	remote.OnServerEvent:Connect(function(player: Player, ...: any)
		if player.Parent ~= Players then
			return
		end

		local now = os.clock()
		local bucket = buckets[player]
		if not bucket then
			bucket = { tokens = options.burst, last = now }
			buckets[player] = bucket
		end
		bucket.tokens = math.min(options.burst, bucket.tokens + (now - bucket.last) * options.perSecond)
		bucket.last = now
		if bucket.tokens < 1 then
			return
		end
		bucket.tokens -= 1

		if select("#", ...) ~= #options.args then
			return
		end
		local args = { ... }
		for index, check in options.args do
			if not check(args[index]) then
				return
			end
		end

		handler(player, ...)
	end)
end

return RemoteGuard
