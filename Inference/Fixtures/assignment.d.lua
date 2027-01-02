---@meta

-- Casing indicates literal
GLOBAL_ENUM_1 = 1

GLOBAL_ENUM_5 = 5

HELLO = "world!"

FLAG = true

SOME_COLOR = { r = 1.0, g = 0.52, b = 0 }

-- Value indicates mutation
---@type nil
W = nil

---@type {  }
EMPTY_TABLE = { }

-- Casing indicates mutation
---@type number
x = 7

---@type string
y = "world"

---@type boolean
z = false

---@type number
WeIRd = 20

-- Multiple assignments in one line
---@type number
x1 = 1

---@type string
y1 = "a"

---@type number
x2 = 1

---@type nil
y2 = nil

---@generic A
---@param a A
---@return A | string a
---@nodiscard
function Assignment_To_Parameter(a) end

---@return number | string b
---@nodiscard
function Assignment_Local_Reassigned() end

---@type number
Assignment_From_Function = 1

---@return nil
function Assignment_New_Global_In_Function() end

---@type boolean[]
List_True = { }

-- Unlike TypeScript, array literals lose their length.
---@type boolean[]
LIST_TRUE = { }

---@type boolean[]
List_Boolean = { }

---@type (boolean | number)[]
List_True_Number = { }
