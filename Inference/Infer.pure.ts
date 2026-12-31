import { Option, Pipe } from "purity-seal"
import { Array } from "./Lib/pure.ts"
import * as N from "./Tree/AST.type.ts"
import * as Type from "./Tree/Type.type.ts"
import { type Call, Constraint, FreshMeta, type MetaContext } from "./MetaContext.pure.ts"
import { Constrain, MergeParamOrReturnNames } from "./Unify.pure.ts"
import { State } from "./Lib/State/pure.ts"
import { Instantiate } from "./Instantiate.pure.ts"

// ************ Types ************
type env = ReadonlyMap<string, Type.Unsolved>
const emptyEnv: env = new Map()

type globalVar<MV> = Readonly<{
	Name: string
	Type: Type.TypeTerm<MV>
}>
export type GlobalVarUnsolved = globalVar<Type.MetaVariable>
export type GlobalVarSolved = globalVar<never>

// ************ Collect - Find every variable in AST. Attach to scope with constraints. ************

/** Bind call-site arguments to function parameters, and record the call as a new metavariable. */
const collect_function_call = (
	base: N.FunctionCallBase,
	args: Array<N.Rhs>,
	env: env,
): State<MetaContext, Type.Unsolved> => ctx0 => {
	const [callee, ctx1] = collect_Expression(base, env)(ctx0)
	// Constrain literals as narrowly as possible, and let the annotator widen.
	const [argTypes, ctx2] = State.TraverseArray(args, arg => collect_Expression(arg, env))(ctx1)
	const [result, ctx3] = FreshMeta(ctx2)
	const [_, ctx4] = Constraint.Call(callee, argTypes, result)(ctx3)
	return [result, ctx4]
}

const collect_Unary = (node: N.UnaryExpression, env: env): State<MetaContext, Type.Boolean | Type.Number> =>
	State.Bind(
		collect_Expression(node.argument, env),
		(arg): State<MetaContext, Type.Boolean | Type.Number> => {
			switch (node.operator) {
			// Any expression is "not-able" in Lua, so we can't refine the argument.
			// However, we know the output is a boolean.
			case "not":
				return State.Pure(Type.Boolean)
			case "-":
			case "+":
			case "++":
			case "--":
				const a = Constraint.Require(arg, Type.Number)
				return State.Map(a, () => Type.Number)
			}
		}
	)

// TODO DRY violation - AST types file BinaryOperator should depend on this.
// Arithmetic: operands must be numeric
// Comparison: output is boolean
// string union (..) implicit conversion with type signature:
// (string | number) -> (string | number) -> string
const arithmeticOps: ReadonlySet<N.BinaryOperator> = new Set(["+", "-", "*", "/"])
const comparisonOps: ReadonlySet<N.BinaryOperator> = new Set(["<", "<=", "==", "~=", ">=", ">"])
const stringUnionOperand: Type.Unsolved = Type.MkUnion(Type.String, Type.Number)

const collect_Binary = (node: N.BinaryExpression, env: env): State<MetaContext, Type.Unsolved> =>
	State.Bind(
		collect_Expression(node.left, env),
		left => State.Bind(
			collect_Expression(node.right, env),
			(right): State<MetaContext, Type.Unsolved> => {
				if (comparisonOps.has(node.operator))
					return State.Pure(Type.Boolean)
				else if (node.operator === "..") {
					const l = Constraint.Require(left, stringUnionOperand)
					const r = Constraint.Require(right, stringUnionOperand)
					return State.Bind(l, () => State.Map(r, () => Type.String))
				}
				else if (arithmeticOps.has(node.operator)) {
					const l = Constraint.Require(left, Type.Number)
					const r = Constraint.Require(right, Type.Number)
					return State.Bind(l, () => State.Map(r, () => Type.Number))
				}
				else
					return State.Pure(Type.Unknown)
			},
		)
	)

const collect_Table_Constructor = (
	node: N.TableConstructorExpression,
	env: env,
): State<MetaContext, Type.Unsolved> => (ctx): [Type.Unsolved, MetaContext] => {
	// LuaLS infers `{ [foo()] = 5 }` as `Table` which is `{  }`
	// There's probably a better way, but it means skipping TableKey fields is ok.
	// LuaLS keeps literals like `{ [true] = 5 }`
	const fields = Array.Choose(node.fields, (x): Option<Type.TableField<Type.MetaVariable>> => {
		switch (x.type) {
			case "TableKey": {
				if (x.key.type === "UnaryExpression") {
					const [type, next] = collect_Unary(x.key, env)(ctx)
					ctx = next
					// We don't know the field name, only the type of name.
					return Option.None()
				} else {
					const name = ((): string => {
						switch (x.key.type) {
						case "BooleanLiteral": return x.key.value ? "true" : "false"
						case "NilLiteral": return "nil"
						case "NumericLiteral": return x.key.raw
						case "StringLiteral": return x.key.raw
						// {  [...] = 123 } is not valid Lua
						case "VarargLiteral": throw new Error("Unexpected VarArg in table key")
						}
					})()
					const [type, next] = collect_Expression(x.value, env)(ctx)
					ctx = next
					return Option.Some({ Name: name, Type: type })
				}
			}
			case "TableKeyString": {
				const [type, next] = collect_Expression(x.value, env)(ctx)
				ctx = next
				return Option.Some({ Name: x.key.name, Type: type })
			}
			case "TableValue":// Array field
				return Option.None()
		}
	})

	const arrayFields = node.fields
		.filter(x => x.type === "TableValue")
		// MkUnion
		.map(x => {
			const [type, next] = collect_Expression(x.value, env)(ctx)
			ctx = next
			return type
		})
	const arrayField = arrayFields.length === 0
		? undefined
		: Type.MkUnion(...arrayFields)

	return [Type.MkTable(fields, arrayField), ctx]
}

const literalToType = (node: N.Literal): Type.Literal | Type.Nil => {
	switch (node.type) {
	case "BooleanLiteral": return Type.MkLiteral("boolean", node.value ? "true" : "false")
	case "NilLiteral": return Type.Nil
	case "NumericLiteral": return Type.MkLiteral("number", node.raw)
	case "StringLiteral": return Type.MkLiteral("string", node.raw)
	// TODO should we handle varargs somehow?
	case "VarargLiteral": return Type.MkLiteral("string", "...")
	}
}

// TODO - should all the 'collect' functions be collapsed into one recursive function?
// This already handles state, which statements should update.
/** Expressions return a value, so can form the RHS of assignments. */
const collect_Expression = (node: N.Node, env: env): State<MetaContext, Type.Unsolved> => {
	switch (node.type) {
	// ************ Function Call ************
	case "CallExpression":// lhs1, lhs2 = f(), (function() end)()
		return collect_function_call(node.base, node.arguments, env)
	case "StringCallExpression":// lhs = f"x"
		return collect_function_call(node.base, [node.argument], env)
	// ************ Literal ************
	// lhs1, lhs2 = true, 123, nil, "x", ...
	case "BooleanLiteral":
	case "NilLiteral":
	case "NumericLiteral":
	case "StringLiteral":
	case "VarargLiteral":
		return State.Pure(literalToType(node))
	// ************ Other ************
	case "BinaryExpression":// lhs = x + y
		return collect_Binary(node, env)
	case "FunctionDeclaration":// lhs = function() end
		return collect_Func_Declaration(node, env)
	case "Identifier":// lhs = b
		return State.Pure(env.get(node.name) ?? Type.Unknown)
	case "IndexExpression":// lhs = t[i]
		throw new Error("TODO IndexExpression")
	case "LogicalExpression":// lhs = x and y
		throw new Error("TODO LogicalExpression")
	case "MemberExpression":// lhs = t.x
		throw new Error("TODO MemberExpression")
	case "TableConstructorExpression":// lhs = {}
		return collect_Table_Constructor(node, env)
	case "UnaryExpression":// lhs = -x
		return collect_Unary(node, env)
	// These fields should only appear inside tables, not RHS
	// We still need to handle them somewhere, but they can't contribute
	// to inferred values, only metavariable type information.
	case "TableKey":
		throw new Error("^.^ TableKey")
	case "TableKeyString":
		throw new Error("^.^ TableKeyString")
	case "TableValue":
		throw new Error("^.^ TableValue")
	// Statements:
	case "AssignmentStatement":// lhs = A = 5
		throw new Error("^.^ AssignmentStatement")
	case "LocalStatement":// lhs = local a = 5
		throw new Error("^.^ LocalStatement")
	case "BreakStatement":
		throw new Error("^.^ BreakStatement")
	case "CallStatement":
		throw new Error("^.^ CallStatement")
	case "ForGenericStatement":
		throw new Error("^.^ ForGenericStatement")
	case "ForNumericStatement":
		throw new Error("^.^ ForNumericStatement")
	case "IfStatement":
		throw new Error("^.^ IfStatement")
	case "RepeatStatement":
		throw new Error("^.^ RepeatStatement")
	case "ReturnStatement":
		throw new Error("^.^ ReturnStatement")
	case "WhileStatement":
		throw new Error("^.^ WhileStatement")
	// default: return State.Pure(Type.Unknown)
	}
}

const collect_Func_Declaration = (
	node: N.FunctionDeclaration,
	env: env,
): State<MetaContext, Type.Function<Type.MetaVariable>> => ctx => {
	const params: Type.FuncParam<Type.MetaVariable>[] = []
	let scope: env = env
	let hasVararg = false

	for (const p of node.parameters) {
		if (p.type === "VarargLiteral") { hasVararg = true; continue }
		// Each parameter starts as a fresh metavariable; body usage solves it.
		const [meta, next] = FreshMeta(ctx)
		ctx = next
		scope = new Map([...scope, [p.name, meta]])
		params.push({ Name: p.name, Type: meta })
	}

	const [returns, next] = collect_Func_Body(node.body, scope)(ctx)
	return [Type.MkFunc(params, returns, hasVararg), next]
}

const collect_Func_Body = (
	body: Array<N.Node>,
	env: env,
): State<MetaContext, Array<Type.FuncReturn<Type.MetaVariable>>> => ctx => {
	let scope = env
	let returns = Option.None<Array<Type.FuncReturn<Type.MetaVariable>>>()

	for (const stmt of body) {
		if (stmt.type === "LocalStatement") {
			for (let i = 0; i < stmt.variables.length; i++) {
				const variable = stmt.variables[i]!
				const init = stmt.init[i]
				if (variable.type !== "Identifier") continue

				const [type, next] = Pipe(
					init !== undefined ? collect_Expression(init, scope) : State.Pure<MetaContext, Type.Unsolved>(Type.Nil),
					f => f(ctx),
				)
				ctx = next
				scope = new Map([...scope, [variable.name, type]])
			}
		} else if (stmt.type === "ReturnStatement") {
			const rs: Type.FuncReturn<Type.MetaVariable>[] = []
			for (const arg of stmt.arguments) {
				const [type, next] = collect_Expression(arg, scope)(ctx)
				ctx = next
				rs.push(arg.type === "Identifier" ? { Type: type, Name: arg.name } : { Type: type })
			}
			Option.Match(returns, {
				onNone: () => {
					returns = Option.Some(rs)
				},
				onSome: as => {
					const len = Math.max(as.length, rs.length)
					const merged: Type.FuncReturn<Type.MetaVariable>[] = []
					for (let i=0; i < len; i++) {
						const a: Type.FuncReturn<Type.MetaVariable> =
							i >= as.length ? { Type: Type.Nil } : as[i]!
						const b: Type.FuncReturn<Type.MetaVariable> =
							i >= rs.length ? { Type: Type.Nil } : rs[i]!
						const ct = Type.MkUnion(a.Type, b.Type)
						const cn = MergeParamOrReturnNames(a.Name, b.Name)
						const c: Type.FuncReturn<Type.MetaVariable> = { Name: cn, Type: ct }
						void merged.push(c)
					}
					returns = Option.Some(merged)
				}
			})
		} else {
			console.error("UNHANDLED FUNCTION BODY STATEMENT: " + stmt.type)
			// TODO - why are no other statements handled? You can declare globals inside
			// a function body (even if that's horrible), but the above only handles
			// local assignments. We should probably just handle every expression.
		}
	}

	// A no-return function implicitly returns Unit.
	const retn = Option.DefaultLazy(
		returns,
		(): Array<Type.FuncReturn<Type.MetaVariable>> => [{ Type: Type.Nil }],
	)
	return [retn, ctx]
}

export const Collect_File = (nodes: Array<N.Node>): State<MetaContext, Array<GlobalVarUnsolved>> => ctx => {
	const globals: GlobalVarUnsolved[] = []
	// Local scope needed for type constraints involving local functions/values
	let scope: env = emptyEnv

	for (const node of nodes) {
		switch (node.type) {
		case "LocalStatement":
			for (let i = 0; i < node.variables.length; i++) {
				const variable = node.variables[i]!
				const init = node.init[i]
				if (variable.type !== "Identifier") continue

				const [type, next] = Pipe(
					init !== undefined
						? collect_Expression(init, scope)
						: State.Pure<MetaContext, Type.Unsolved>(Type.Nil),
					f => f(ctx),
				)
				ctx = next
				scope = new Map([...scope, [variable.name, type]])
			}
			break
		case "AssignmentStatement":
			for (let i = 0; i < node.variables.length; i++) {
				const variable = node.variables[i]!
				const init = node.init[i]
				if (variable.type !== "Identifier") continue

				const [type, next] = Pipe(
					init !== undefined
						? collect_Expression(init, scope)
						: State.Pure<MetaContext, Type.Unsolved>(Type.Nil),
					f => f(ctx),
				)
				ctx = next
				globals.push({ Name: variable.name, Type: type })
			}
			break
		case "FunctionDeclaration": {
			if (node.isLocal || node.identifier === null) break
			const [type, next] = collect_Func_Declaration(node, scope)(ctx)
			ctx = next
			scope = new Map([...scope, [node.identifier.name, type]])
			globals.push({ Name: node.identifier.name, Type: type })
			break
		}
		}
	}

	return [globals, ctx]
}

// ************ Solve ************
const solveFunctionCall_throws = (call: Call): State<MetaContext, void> => ctx0 => {
	const [fn, ctx1] = Instantiate(call.Callee)(ctx0)
	if (fn._tag !== "function")
		throw new Error("Callee isn't a function: " + fn._tag)

	// Apply constraints to parameters.
	// Arguments may be optional, in which case Lua defaults them to 'nil'.
	const [_, ctx2] = State.TraverseArray(
		fn.Params,
		(p, i) => Constrain(p.Type, call.Args[i] ?? Type.Nil),
	)(ctx1)
	return Constrain(call.Result, Type.MkUnion(...fn.Returns.map(x => x.Type)))(ctx2)
}

const solveConstraint = (c: Constraint): State<MetaContext, void> => {
	switch (c._tag) {
	case "assign": throw new Error("TODO assignment should widen union")
	case "call": return solveFunctionCall_throws(c)
	case "require": return Constrain(c.Type, c.Requirement)
	}
}

export const Solve_Constraints: State<MetaContext, void> = ctx => Pipe(
	State.TraverseArray(ctx.Constraints, solveConstraint),
	a => State.Map(a, () => undefined)(ctx),
)
