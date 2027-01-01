function Closure_Param_Reassigned(a)
	local set = function() a = "s" end
	set()
	return a
end

-- ************ Transitive parameter constraints ************
-- This requires instantiations to reference the original metavariable.
function Closure_Add_Transitive_1(a)
	local get = function() return a end
	local _ = get() + 1
	return a
end
function Closure_Add_Transitive_2(a)
	local get = function() return a + 1 end
	local _ = get()
	return a
end
function Closure_Add_Transitive_3(a)
	local get = function() return a end
	local b = get()
	local _ = a + 1
	return b
end
function Closure_Add_Transitive_Nested(a)
	local add = function(b)
		local get = function() return a end
		return get() + b
	end
	local _ = add(1)
	return a
end

-- ************ Shadowing ************
-- Shadowing a parameter doesn't constrain it.
function Closure_Add_Shadowed(a)
	local get = function(a) return a + 1 end
	local _ = get(0)
	return a
end

-- Somehow Lua allows this O.O
function Closure_Add_Local_Redefined(a)
	local get = function() return a end
	local a = "s"
	local _ = get() + 1-- still the parameter, so it's a number
	return get()
end

-- ************ Combinators ************
local id = function(a) return a end
local k = function(a) return function(b) return a end end

function Closure_Id(a) return id(a) end

function Closure_Id_Nested(a)
	local f = function(b) return b end
	local _ = f(1)
	local _ = f("s")
	return f(a)
end

function Closure_K(a)
	local _ = k(a)(1)
	return k(a)("s")
end

function Closure_K_Nested(a)
	local f = function(b) return a end
	local _ = f(1)
	return f("s")
end

-- ************ Global Capture ************
Closure_Captured_Var = nil
local sideEffect = function(a)
	Closure_Captured_Var = a
end
sideEffect(5)
sideEffect("hello")
