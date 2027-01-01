-- Identifier: f()
-- MemberExpression: obj.method()
-- IndexExpression: obj["method"]()
-- CallExpression: factory()() or IIFE
-- StringCallExpression: f"hello"

local fooStrUnion = function(a) return "$"..a end
local id = function(a) return a end

Fn_Call_Str_From_Num = fooStrUnion(1)-- "$1"

Fn_Call_Str_From_Str = fooStrUnion("1")-- "$1"

Fn_Call_Str_From_StrCallExpr = fooStrUnion "1"-- "$1"

Fn_Call_Num_From_Id = id(1)

Fn_Call_Str_From_Id = id("1")

Fn_Call_Num_IIFE_Id = (function(a) return a end)(1)

local factory = function() return id end
Fn_Call_Num_From_Factory = factory()(1)

local function self_Return_Func(a)
	local _ = a .. "x"
	return a
end
Self_Return_Num = self_Return_Func(1)
Self_Return_Str = self_Return_Func("a")

function Fn_Call_Chain_1() return Fn_Call_Chain_2() end
function Fn_Call_Chain_2() return Fn_Call_Chain_3() end
function Fn_Call_Chain_3() return 1 end

-- Arguments don't match parameters
local second = function(a, b) return b end
Param_Missing = second(1)
Param_Extra = second(1, "s", true)
