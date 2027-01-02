-- `and` only returns a nil or false from its left side.
And_Truthy = 1 and "s"
And_Nil = nil and 5
function And(a) return a and 1 end
And_String = And("s")
And_Call_Nil = And(nil)

local unassigned
And_Unassigned = unassigned and 5
And_Undeclared = Undeclared_Var and 5
