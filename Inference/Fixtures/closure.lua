-- Transitive use of parameter constrains it.
function Closure_Add_One_Transitive_1(a)
	local get = function() return a end
	local _ = get() + 1
	return a
end
function Closure_Add_One_Transitive_2(a)
	local get = function() return a + 1 end
	local _ = get()
	return a
end

-- Shadowing a parameter doesn't constrain it.
function Closure_Add_One_Shadowed(a)
	local get = function(a) return a + 1 end
	local _ = get(0)
	return a
end

-- Somehow Lua allows this O.O
function Closure_Add_One_Local_Redefined(a)
	local get = function() return a end
	local a = "s"
	local _ = get() + 1-- still the parameter, so it's a number
	return get()
end

local id = function(a) return a end
function Closure_Nested(a) return id(a) end

Closure_Captured_Var = nil
local sideEffect = function(a)
	Closure_Captured_Var = a
end
sideEffect(5)
sideEffect("hello")
