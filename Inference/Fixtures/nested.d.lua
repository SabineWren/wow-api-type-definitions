---@meta

-- ****** Tables ******
---@type { v: number | string }
Nested_Table_Num_Str = { }

---@type { v: number | string }
Nested_Table_Str_Num = { }

---@type { v: boolean | nil }
Nested_Table_Bool_Nil = { }

---@type { f: (fun(): boolean, nil), a: number }
Nested_Table_Function = { }

-- ****** Functions ******
---@return number | string
---@nodiscard
function Nested_Func_Num_Str() end

---@return number | string
---@nodiscard
function Nested_Func_Str_Num() end

---@return boolean | nil
---@nodiscard
function Nested_Func_Bool_Nil() end

---@return number
---@return fun(): boolean, nil
---@nodiscard
function Nested_Func_Multiple_Return() end
