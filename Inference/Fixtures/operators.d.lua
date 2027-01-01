---@meta

---@type number
Or_Nil = 5

---@type boolean | string
Or_Comparison = nil

---@type boolean | number
Or_Default_Num = nil

---@type unknown
Or_Undeclared = nil

---@type unknown
Or_Undeclared_Call = nil

---@generic A
---@param a A
---@return A | number
---@nodiscard
function Or_Param(a) end

-- It's not clear whether this should be `false` or `boolean`.
-- We normally widen literals, but `true` doesn't make sense here.
-- Same issue occurs in `And_Undeclared`
---@param a nil | false | number
---@return number
---@nodiscard
function Or_Add(a) end

-- TODO - RELEASE BLOCKER
---@generic A
---@param a A
---@return unknown
---@nodiscard
function Or_Param_Callee(a) end

---@type number | string
Or_Union_Func = nil

---@type nil | number
Or_Later = nil

---@return number | string
---@nodiscard
function Or_Read() end

---@type unknown
Or_Get = nil

---@generic A
---@param a A
---@return nil
function Or_Set(a) end

---@type unknown
Or_Got = nil

---@type string
And_Truthy = "s"

---@type nil | number
And_Nil = nil

---@generic A
---@param a A
---@return nil | boolean | number
---@nodiscard
function And(a) end

---@type number
And_String = 1

---@type nil | number
And_Call_Nil = nil

---@type nil | number
And_Unassigned = nil

---@type nil | false | number
And_Undeclared = nil

---@generic A
---@param a A
---@return number | string
---@nodiscard
function Ternary(a) end

---@generic A
---@param a A
---@return number
---@nodiscard
function Ternary_Add(a) end

---@type number
Ternary_Undefined = nil
