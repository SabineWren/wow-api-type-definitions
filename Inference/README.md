## Type Inference Pipeline
Infer is the most complicated stage. See the worked example files for what each sub-stage does. The short version:
- Collect - Create unsolved metavariables & Constraints.
- Solve - Apply constraints to build a dictionary from metavariables to types.
- Generalize - Choose a type variable for each unsolved metavariable.
- Zonk - Replace every metavariable using the solutions and generalized mapping.

```fs
// TODO DRY - move this pipeline into a top level file.
// An entry point should basically read like this, but in TypeScript.
// Currently `Annotate` does this, but it doesn't read as clearly.
LuaSourceFiles// string[][]
|> Array.Map ParseOrThrow// AST[]
|> Infer = Collect >> Solve >> Generalize >> Zonk
|> Array.Filter(HasExports)
// Format solved AST into LuaLS type annotations.
|> Array.Map(AnnotateFile)// string[][]
```

## AST
3 stages of tree:
1. Lua AST
2. Types Unsolved (contains metavariables)
3. Types Solved (Zonked)

Only expressions may appear on the RHS of assignment.
| Expression  | Example |
| ------------- | ------------- |
| CallExpression | lhs = f() |
| StringCallExpression | lhs = f"x" |
| BooleanLiteral | lhs = true |
| NumericLiteral | lhs = 123 |
| NilLiteral  | lhs = nil  |
| StringLiteral | lhs = "x" |
| VarargLiteral | lhs = ... |
| BinaryExpression | lhs = x + y |
| FunctionDeclaration | lhs = function() end |
| Identifier | lhs = b |
| IndexExpression | lhs = t[i] |
| LogicalExpression | lhs = x and y |
| MemberExpression | lhs = t.x |
| TableConstructorExpression | lhs = {} |
| UnaryExpression | lhs = -x |

Array tables indicated by one or more TableValue nodes.
| Table Field | Example |
| ------------- | ------------- |
| TableKey | { a = 1, b = 2 } |
| TableKeyValue | { [a] = 5, [foo()] = 6 } |
| TableValue | { foo(), x } |
