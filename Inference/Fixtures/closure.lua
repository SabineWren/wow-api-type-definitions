-- Transitive use of parameter constrains it.
function Closure_Add_One_Transitive_1(a)
	local get = function() return a end
	local _ = get() + 1
	return a
end
function Closure_Add_One_Transitive_2(a)
	local get = function() return a + 1 end
	local _ = get()
	return a
end

-- Shadowing a parameter doesn't constrain it.
function Closure_Add_One_Shadowed(a)
	local get = function(a) return a + 1 end
	local _ = get(0)
	return a
end

-- TODO - remove before flight - currently crashes code
-- local id = function(a) return a end
-- function Closure_Nested(a) return id(a) end
