## Recursion
```lua
local function countdown(n)
	return function()
		if n == 0 then return "done" end
		return countdown(n - 1)()
	end
end
Recursion_Call_Closure = countdown(3)()
```

## Operators
```lua
local f = function(a) return a end
local g = function(b) return "s" end
Both = (f or g)(1)
```
