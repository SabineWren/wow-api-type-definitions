function Ternary(a) return a and 1 or "s" end
-- The `+` needs 1 and 2 to be numbers, but not `a`.
function Ternary_Add(a) return (a and 1 or 2) + 1 end
Ternary_Undefined = Undeclared_Var and 1 or 2
