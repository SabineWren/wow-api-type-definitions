function F(a)
	local get = function() return a end
	local id = function(b) return b end
	local x = get()
	local y = id(x)
	return y
end
