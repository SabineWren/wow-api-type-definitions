---@meta

---@param a number
---@return number a
---@nodiscard
function Closure_Add_One_Transitive_1(a) end

---@param a number
---@return number a
---@nodiscard
function Closure_Add_One_Transitive_2(a) end

---@generic A
---@param a A
---@return A a
---@nodiscard
function Closure_Add_One_Shadowed(a) end

---@param a number
---@return number
---@nodiscard
function Closure_Add_One_Local_Redefined(a) end

---@generic A
---@param a A
---@return A
---@nodiscard
function Closure_Nested(a) end

---@type nil | number | string
Closure_Captured_Var = nil
