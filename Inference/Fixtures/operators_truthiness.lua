-- `and` and `or` do not commute, but their truthiness does.
--
--   a      | b      | a and b | b and a
--   -------+--------+---------+--------
--   truthy | truthy | b       | a
--   truthy | falsy  | b       | b
--   falsy  | truthy | a       | a
--   falsy  | falsy  | a       | b
--
--   a      | b      | a or b | b or a
--   -------+--------+--------+-------
--   truthy | truthy | a      | b
--   truthy | falsy  | a      | a
--   falsy  | truthy | b      | b
--   falsy  | falsy  | b      | a
--
-- We separate that logic from eager resolution, because short-circuiting
-- simplifies the type. To do this, each function compares a parameter,
-- which can't statically narrow to specifically `true` or `false`.
--
-- ************ and: Truthy, Truthy ************
function Num_And_Str(a, b) return (a + 1) and (b .. "s") end
function Str_And_Num(a, b) return (b .. "s") and (a + 1) end

-- ************ and: Truthy, Falsy ************
function Num_And_Nil(a) return (a + 1) and nil end
function Num_And_False(a) return (a + 1) and false end

-- ************ and: Falsy, Truthy ************
function Nil_And_Num(a) return nil and (a + 1) end
function False_And_Num(a) return false and (a + 1) end

-- ************ and: Falsy, Falsy ************
function Nil_And_False() return nil and false end
function False_And_Nil() return false and nil end

-- ************ and: Boolean, could be either ************
function Bool_And_Num(a) return (a == 1) and (a + 1) end
function Bool_And_Nil(a) return (a == 1) and nil end
function Bool_And_False(a) return (a == 1) and false end
function Bool_And_Bool(a) return (a == 1) and (a == 1) end
function Num_And_Bool(a) return (a + 1) and (a == 1) end
function Nil_And_Bool(a) return nil and (a == 1) end

-- ************ or: Truthy, Truthy ************
function Num_Or_Str(a, b) return (a + 1) or (b .. "s") end
function Str_Or_Num(a, b) return (b .. "s") or (a + 1) end

-- ************ or: Truthy, Falsy ************
function Num_Or_Nil(a) return (a + 1) or nil end
function Num_Or_False(a) return (a + 1) or false end

-- ************ or: Falsy, Truthy ************
function Nil_Or_Num(a) return nil or (a + 1) end
function False_Or_Num(a) return false or (a + 1) end

-- ************ or: Falsy, Falsy ************
function Nil_Or_False() return nil or false end
function False_Or_Nil() return false or nil end

-- ************ or: Boolean, could be either ************
function Bool_Or_Num(a) return (a == 1) or (a + 1) end
function Bool_Or_Nil(a) return (a == 1) or nil end
function Bool_Or_False(a) return (a == 1) or false end
function Bool_Or_Bool(a) return (a == 1) or (a == 1) end
function Num_Or_Bool(a) return (a + 1) or (a == 1) end
function Nil_Or_Bool(a) return nil or (a == 1) end

-- ************ Short Circuiting ************
local f = function() return 1 end
local g = function() return "s" end
local unassigned

Eager_And_Unassigned = unassigned and 5
Eager_And_Undeclared = function() return Undeclared_Var and 5 end
Eager_And_Undeclared_Call = function() return Undeclared_Func() and 5 end

Eager_Or_Unassigned = unassigned or 5
Eager_Or_Undeclared = Undeclared_Var or 5
Eager_Or_Undeclared_Call = Undeclared_Func() or 5

Eager_Fun_And_Fun = f and g
Eager_Fun_Or_Fun = f or g

-- ************ Edge Cases ************
-- An unsound but common pattern to initialize global variables.
Or_Global_Init = Or_Global_Init or 5

Or_Global_Cleared = Or_Global_Cleared or 5
Or_Global_Cleared = nil

Or_Global_Explicit_Nil = nil
Or_Global_Explicit_Nil = Or_Global_Explicit_Nil or 5

-- This is sound, so we can fully widen the type to include `nil`.
function Local_Starts_As_Nil()
	local x
	x = 5
	x = "s"
	return x
end

-- `or` doesn't locally narrow a variable's type.
-- `cache` can be nil, even though this never returns nil.
local cache
function Or_Lazy_Cache()
	cache = cache or 5
	return cache
end

function Or_Maybe_Assigned(a)
	local x
	if a == 1 then x = 5 end
	return x or "s"
end

function And_Maybe_Assigned(a)
	local x
	if a == 1 then x = 5 end
	return x and "s"
end

-- Never returns, so there's nothing to infer.
function Or_Endless_Recursion(a)
	return Or_Endless_Recursion(a) or 5
end
