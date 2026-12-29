Nested_Table_Num_Str = {
	v = (function() return 1, "a" end)(),
}
Nested_Table_Str_Num = {
	v = (function() return "a", 1 end)(),
}
Nested_Table_Bool_Nil = {
	v = (function() return true, nil end)(),
}
Nested_Table_Function = {
	f = function() return true, nil end,
	a = 1,
}

function Nested_Func_Num_Str()
	return (function() return 1, "a" end)()
end
function Nested_Func_Str_Num()
	return (function() return "a", 1 end)()
end
function Nested_Func_Bool_Nil()
	return (function() return true, nil end)()
end

function Nested_Func_Multiple_Return()
	return 1, function() return true, nil end
end
