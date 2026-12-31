-- ************ Source ************
Closure_Captured_Var = nil
local sideEffect = function(a)
	Closure_Captured_Var = a
end
sideEffect(5)
sideEffect("hello")

-- ************ Collect ************
Closure_Captured_Var = nil-- Closure_Captured_Var: ?0
-- assign: ?0 can hold nil
local sideEffect = function(a)-- sideEffect: ?1, a: ?2
	Closure_Captured_Var = a
	-- assign: ?2 flows into ?0
end
-- assign: ?1 can hold (?2) -> nil, enclosing []
sideEffect(5)
-- call: ?1(5), result ?3
sideEffect("hello")
-- call: ?1("hello"), result ?4

-- ************ Solve ************
-- assign: ?0 can hold nil
-- assign: ?2 flows into ?0
--    Stored on ?2, because ?0 is outside sideEffect. ?0 doesn't change
-- assign: ?1 can hold (?2) -> nil
-- call: ?1(5), result ?3
--    Instantiate (?2) -> nil: ?2 isn't enclosing, so it's copied: (?5) -> nil
--    assign: ?0 can hold ?5 (copied from ?2)
--    assign: ?5 can hold 5
--    assign: ?3 can hold nil
-- call: ?1("hello"), result ?4
--    Instantiate (?2) -> nil: ?2 isn't enclosing, so it's copied: (?6) -> nil
--    assign: ?0 can hold ?6 (copied from ?2)
--    assign: ?6 can hold "hello"
--    assign: ?4 can hold nil

-- Dict<MetaVariable, Solution>
Solved = {
	["?0"] = "nil | ?5 | ?6",
	["?1"] = "(?2) -> nil",
	["?2"] = "Unsolved",
	["?3"] = "nil",
	["?4"] = "nil",
	["?5"] = "5",
	["?6"] = "\"hello\"",
}

-- ************ Generalize ************
-- Closure_Captured_Var
--    Apply solutions: nil | 5 | "hello"
--    Create mapping:  {}

-- ************ Zonk ************
-- Closure_Captured_Var
--    Apply solutions: nil | 5 | "hello"
--    Apply mapping:   nil | 5 | "hello"

-- ************ Annotate ************
---@meta

---@type nil | number | string
Closure_Captured_Var = nil
