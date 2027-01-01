-- ************ or ************
-- `or` never returns a nil or false from its left side.
Or_Nil = nil or 5
Or_Comparison = (1 == 2) or "s"

local function default_num(a)
	a = a or 5
	return a
end
Or_Default_Num = default_num(false)

-- Undeclared globals are unknown, so the result is too.
Or_Undeclared = Undeclared_Var or 5
Or_Undeclared_Call = Undeclared_Func() or 5

function Or_Param(a) return a or 5 end

-- The constraints from `+` distribute across the `or`
function Or_Add(a) return (a or 5) + 1 end

-- TODO - RELEASE BLOCKER - Calling a parameter isn't supported.
local g = function() return 1 end
function Or_Param_Callee(a) return (a or g)(1) end

local f = function(a) return a end
local g = function(b) return "s" end
Or_Union_Func = (f or g)(1)

-- Function reassignment
Or_Later = nil
function Or_Read() return Or_Later or "s" end
Or_Later = 7

-- Edge case: the closure reads a parameter of a function that nothing calls.
-- There's no good solution here because it's a flaw in Lua that you can
-- declare global variables from within a deeper scope.
function Or_Set(a)
	Or_Get = function() return a or 5 end
end
Or_Got = Or_Get()

-- ************ and ************
-- `and` only returns a nil or false from its left side.
And_Truthy = 1 and "s"
And_Nil = nil and 5
function And(a) return a and 1 end
And_String = And("s")
And_Call_Nil = And(nil)

local unassigned
And_Unassigned = unassigned and 5
And_Undeclared = Undeclared_Var and 5

-- ************ both ************
function Ternary(a) return a and 1 or "s" end
-- The `+` needs 1 and 2 to be numbers, but not `a`.
function Ternary_Add(a) return (a and 1 or 2) + 1 end
Ternary_Undefined = Undeclared_Var and 1 or 2
