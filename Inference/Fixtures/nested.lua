Nested_Table_Num_Str = {
	v = (function() return 1, "a" end)()
}
Nested_Table_Str_Num = {
	v = (function() return "a", 1 end)()
}

function Nested_Func_Num_Str()
	return (function() return 1, "a" end)()
end
function Nested_Func_Str_Num()
	return (function() return "a", 1 end)()
end
