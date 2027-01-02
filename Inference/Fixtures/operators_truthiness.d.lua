---@meta

-- ************ and: Truthy, Truthy ************
---@param a number
---@param b number | string
---@return string
---@nodiscard
function Num_And_Str(a, b) end

---@param a number
---@param b number | string
---@return number
---@nodiscard
function Str_And_Num(a, b) end

-- ************ and: Truthy, Falsy ************
---@param a number
---@return nil
function Num_And_Nil(a) end

---@param a number
---@return false
---@nodiscard
function Num_And_False(a) end

-- ************ and: Falsy, Truthy ************
---@param a number
---@return nil
function Nil_And_Num(a) end

---@param a number
---@return false
---@nodiscard
function False_And_Num(a) end

-- ************ and: Falsy, Falsy ************
---@return nil
function Nil_And_False() end

---@return false
---@nodiscard
function False_And_Nil() end

-- ************ and: Boolean, could be either ************
---@param a number
---@return false | number
---@nodiscard
function Bool_And_Num(a) end

---@generic A
---@param a A
---@return nil | false
---@nodiscard
function Bool_And_Nil(a) end

---@generic A
---@param a A
---@return false
---@nodiscard
function Bool_And_False(a) end

---@generic A
---@param a A
---@return boolean
---@nodiscard
function Bool_And_Bool(a) end

---@param a number
---@return boolean
---@nodiscard
function Num_And_Bool(a) end

---@generic A
---@param a A
---@return nil
function Nil_And_Bool(a) end

-- ************ or: Truthy, Truthy ************
---@param a number
---@param b number | string
---@return number
---@nodiscard
function Num_Or_Str(a, b) end

---@param a number
---@param b number | string
---@return string
---@nodiscard
function Str_Or_Num(a, b) end

-- ************ or: Truthy, Falsy ************
---@param a number
---@return number
---@nodiscard
function Num_Or_Nil(a) end

---@param a number
---@return number
---@nodiscard
function Num_Or_False(a) end

-- ************ or: Falsy, Truthy ************
---@param a number
---@return number
---@nodiscard
function Nil_Or_Num(a) end

---@param a number
---@return number
---@nodiscard
function False_Or_Num(a) end

-- ************ or: Falsy, Falsy ************
---@return false
---@nodiscard
function Nil_Or_False() end

---@return nil
function False_Or_Nil() end

-- ************ or: Boolean, could be either ************
---@param a number
---@return true | number
---@nodiscard
function Bool_Or_Num(a) end

---@generic A
---@param a A
---@return nil | true
---@nodiscard
function Bool_Or_Nil(a) end

---@generic A
---@param a A
---@return boolean
---@nodiscard
function Bool_Or_False(a) end

---@generic A
---@param a A
---@return boolean
---@nodiscard
function Bool_Or_Bool(a) end

---@param a number
---@return number
---@nodiscard
function Num_Or_Bool(a) end

---@generic A
---@param a A
---@return boolean
---@nodiscard
function Nil_Or_Bool(a) end

-- ************ Short Circuiting ************
---@type nil
Eager_And_Unassigned = nil

---@return nil | false | number
---@nodiscard
function Eager_And_Undeclared() end

---@return nil | false | number
---@nodiscard
function Eager_And_Undeclared_Call() end

---@type number
Eager_Or_Unassigned = 5

---@type unknown
Eager_Or_Undeclared = nil

---@type unknown
Eager_Or_Undeclared_Call = nil

---@return string
---@nodiscard
function Eager_Fun_And_Fun() end

---@return number
---@nodiscard
function Eager_Fun_Or_Fun() end

-- ************ Edge Cases ************
---@type number
Or_Global_Init = 5

---@type nil | number
Or_Global_Cleared = nil

---@type nil | number
Or_Global_Explicit_Nil = nil

---@return nil | number | string x
---@nodiscard
function Local_Starts_As_Nil() end

---@return nil | number cache
---@nodiscard
function Or_Lazy_Cache() end

---@generic A
---@param a A
---@return number | string
---@nodiscard
function Or_Maybe_Assigned(a) end

---@generic A
---@param a A
---@return nil | string
---@nodiscard
function And_Maybe_Assigned(a) end

---@generic A
---@param a A
---@return unknown
---@nodiscard
function Or_Endless_Recursion(a) end
