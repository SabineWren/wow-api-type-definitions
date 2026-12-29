local id = function(a) return a end
local snd = function(a, b) return b end

Generic_Alias_1 = id

Generic_Alias_2 = id

function Generic_Id(a) return a end
Generic_Id_Num = Generic_Id(1)
Generic_Id_Str = Generic_Id("1")
Generic_Id_Nil = Generic_Id()

Generic_Second_Str = snd(1, "a")
Generic_Second_Num = snd("a", 1)
