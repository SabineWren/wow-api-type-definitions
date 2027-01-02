-- `or` never returns a nil or false from its left side.
local function Get_Or_Default_Num(a) return a or 5 end

Get_Or_Default_Num_False = Get_Or_Default_Num(false)
Get_Or_Default_Num_Nil = Get_Or_Default_Num(nil)
Get_Or_Default_Num_Str = Get_Or_Default_Num("s")

-- The constraints from `+` distribute across the `or`
function Or_Add(a) return (a or 5) + 1 end

local g = function() return 1 end
function Or_Param_Callee(a) return (a or g)(1) end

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

-- ************ Both `or` and `and` ************
function Ternary(a) return a and 1 or "s" end
-- The `+` needs 1 and 2 to be numbers, but not `a`.
function Ternary_Add(a) return (a and 1 or 2) + 1 end
Ternary_Undefined = Undeclared_Var and 1 or 2
