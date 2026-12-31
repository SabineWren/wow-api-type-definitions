-- ************ Source ************
local FOO = 1
bar = "hello"
function F(a)
	bar = FOO + a
end

-- ************ Collect ************
local FOO = 1-- FOO: ?0
-- assign: ?0 can hold 1
bar = "hello"-- bar: ?1
-- assign: ?1 can hold "hello"
function F(a)-- F: ?2, a: ?3
	bar = FOO + a
	-- require: ?0 needs number
	-- require: ?3 needs number
	-- assign: ?1 can hold number
end
-- assign: ?2 can hold (?3) -> nil, enclosing [?0]

-- ************ Solve ************
-- assign: ?0 can hold 1
-- assign: ?1 can hold "hello"
-- require: ?0 needs number
--    ?0 is 1, which is already a number
-- require: ?3 needs number
--    ?3 is unsolved, so it becomes number
-- assign: ?1 can hold number
-- assign: ?2 can hold (?3) -> nil

-- Dict<MetaVariable, Solution>
Solved = {
	["?0"] = "1",
	["?1"] = "\"hello\" | number",
	["?2"] = "(?3) -> nil",
	["?3"] = "number",
}

-- ************ Generalize ************
-- bar
--    Apply solutions: "hello" | number
--    Create mapping:  {}
-- F
--    Apply solutions: (number) -> nil
--    Create mapping:  {}

-- ************ Zonk ************
-- bar
--    Apply solutions: "hello" | number
--    Apply mapping:   "hello" | number
-- F
--    Apply solutions: (number) -> nil
--    Apply mapping:   (number) -> nil

-- ************ Annotate ************
---@meta

---@type number | string
bar = nil

---@param a number
---@return nil
function F(a) end
