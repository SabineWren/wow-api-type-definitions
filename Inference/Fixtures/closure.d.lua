---@meta

---@generic A
---@param a A
---@return A | string a
---@nodiscard
function Closure_Param_Reassigned(a) end

---@param a number
---@return number a
---@nodiscard
function Closure_Add_Transitive_1(a) end

---@param a number
---@return number a
---@nodiscard
function Closure_Add_Transitive_2(a) end

---@param a number
---@return number b
---@nodiscard
function Closure_Add_Transitive_3(a) end

---@param a number
---@return number a
---@nodiscard
function Closure_Add_Transitive_Nested(a) end

---@generic A
---@param a A
---@return A a
---@nodiscard
function Closure_Add_Shadowed(a) end

---@param a number
---@return number
---@nodiscard
function Closure_Add_Local_Redefined(a) end

---@generic A
---@param a A
---@return A
---@nodiscard
function Closure_Id(a) end

---@generic A
---@param a A
---@return A
---@nodiscard
function Closure_Id_Nested(a) end

---@generic A
---@param a A
---@return A
---@nodiscard
function Closure_K(a) end

---@generic A
---@param a A
---@return A
---@nodiscard
function Closure_K_Nested(a) end

---@type nil | number | string
Closure_Captured_Var = nil
