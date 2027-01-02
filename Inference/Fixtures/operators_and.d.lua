---@meta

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
