function F() end

function Bare_Return() return end
Bare_Return_Result = Bare_Return()

function G() return 42 end
function H(a, b) return a end

function I(x)
	local y = x + 1
	return y
end

function J(x)
	return x .. 1
end

function K(x)
	local y = x + 1
	return x .. 1
end

function L(x)
	local y = x .. 1
	return x + 1
end

function Multiple_Return(x)
	return x + 1, x + 2
end

function Conditional_Type_Return_Statement(a)
	if a then
		return 1
	else
		return "s"
	end
end

function Conditional_Return(a)
	if a then
		return 1
	end
end

function Nested_Local_Function()
	local function one() return 1 end
	return one()
end

function Return_Different_Lengths(a)
	if a then return 1 end
	return 1, "s"
end
