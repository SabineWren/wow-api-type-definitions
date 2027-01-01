---@meta

---@return nil
function F() end

---@return nil
function Bare_Return() end

---@type nil
Bare_Return_Result = nil

---@return number
---@nodiscard
function G() end

---@generic A, B
---@param a A
---@param b B
---@return A a
---@nodiscard
function H(a, b) end

---@param x number
---@return number y
---@nodiscard
function I(x) end

---@param x number | string
---@return string
---@nodiscard
function J(x) end

---@param x number
---@return string
---@nodiscard
function K(x) end

---@param x number
---@return number
---@nodiscard
function L(x) end

---@param x number
---@return number
---@return number
---@nodiscard
function Multiple_Return(x) end

---@generic A
---@param a A
---@return number | string
---@nodiscard
function Conditional_Type_Return_Statement(a) end

---@generic A
---@param a A
---@return nil | number
---@nodiscard
function Conditional_Return(a) end

---@return number
---@nodiscard
function Nested_Local_Function() end

---@generic A
---@param a A
---@return number
---@return nil | string
---@nodiscard
function Return_Different_Lengths(a) end
