---@meta

---@generic A
---@param a A | nil | false
---@return A | number
---@nodiscard
function Get_Or_Default_Num(a) end

---@type number
Get_Or_Default_Num_False = nil

---@type number
Get_Or_Default_Num_Nil = nil

---@type string
Get_Or_Default_Num_Str = nil

---@param a nil | false | number
---@return number
---@nodiscard
function Or_Add(a) end

---@generic A
---@param a A
---@return unknown
---@nodiscard
function Or_Param_Callee(a) end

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

-- ************ Both `or` and `and` ************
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
