---@meta

---@type number
Or_Nil = 5

---@type boolean | string
Or_Comparison = nil

---@type boolean | number
Or_Default_Num = nil

---@type number | string
Or_Union_Func = nil

---@type nil | number
Or_Later = nil

-- TODO - Is this correct? Should we also include nil?
---@return number | string
---@nodiscard
function Or_Read() end

---@return unknown
---@nodiscard
function Or_Get() end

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
