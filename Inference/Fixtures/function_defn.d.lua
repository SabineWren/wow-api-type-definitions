---@meta

---@return nil
function F() end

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

---@param x string | number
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
--
-- TODO - implement this after generics
-- ---@param a boolean
-- ---@return number | string
-- ---@nodiscard
-- function Conditional_Type_Return_Statement(a) end
