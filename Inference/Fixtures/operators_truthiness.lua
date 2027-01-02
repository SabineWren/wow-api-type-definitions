-- `and` and `or` do not commute, but their truthiness does.
--
--   a      | b      | a or b | b or a
--   -------+--------+--------+-------
--   truthy | truthy | a      | b
--   truthy | falsy  | a      | a
--   falsy  | truthy | b      | b
--   falsy  | falsy  | b      | a
--
--   a      | b      | a and b | b and a
--   -------+--------+---------+--------
--   truthy | truthy | b       | a
--   truthy | falsy  | b       | b
--   falsy  | truthy | a       | a
--   falsy  | falsy  | a       | b
--
-- We separate that logic from eager resolution, or short-circuiting
-- simplifies the type. To do this, we call a function that can't
-- statically narrow to specifically `true` or `false`.
--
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
