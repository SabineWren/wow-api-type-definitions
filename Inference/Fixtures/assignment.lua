-- Casing indicates literal
GLOBAL_ENUM_1 = 1
GLOBAL_ENUM_5 = 5
HELLO = "world!"
FLAG = true
SOME_COLOR = { r = 1.0, g = 0.52, b = 0 }

-- Value indicates mutation
W = nil
EMPTY_TABLE = { }

-- Casing indicates mutation
x = 7
y = "world"
z = false
WeIRd = 20

-- Locals
local x = 1
local world = "hello!"

-- Multiple assignments in one line
x1, y1 = 1, "a"
x2, y2 = 1

function Assignment_To_Parameter(a)
	if not a then a = "s" end
	return a
end

function Assignment_Local_Reassigned()
	local b = 1
	b = "s"
	return b
end

function Assignment_New_Global_In_Function()
	Assignment_From_Function = 1
end

List_True = { true, true }

LIST_TRUE = { true, true }

List_Boolean = { true, false }

List_True_Number = { true, 1 }
