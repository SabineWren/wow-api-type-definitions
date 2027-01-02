---@meta

-- ****** Tables ******
---@type { v: number }
Nested_Table_Num_Str = { }

---@type { v: string }
Nested_Table_Str_Num = { }

---@type { v: boolean }
Nested_Table_Bool_Nil = { }

---@type { f: (fun(): boolean, nil), a: number }
Nested_Table_Function = { }

-- ****** Functions ******
---@return number
---@return string
---@nodiscard
function Nested_Func_Num_Str() end

---@return string
---@return number
---@nodiscard
function Nested_Func_Str_Num() end

---@return boolean
---@return nil
---@nodiscard
function Nested_Func_Bool_Nil() end

---@return number
---@return fun(): boolean, nil
---@nodiscard
function Nested_Func_Multiple_Return() end

---@param x number
---@return fun(): (fun(): number)
---@nodiscard
function Nested_Func_Triple_1(x) end

---@return fun(x: number): (fun(): number)
---@nodiscard
function Nested_Func_Triple_2() end

---@return fun(): (fun(x: number): number)
---@nodiscard
function Nested_Func_Triple_3() end
