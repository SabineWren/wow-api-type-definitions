import { Option, Pipe } from "purity-seal"
import { Array } from "./Lib/pure.ts"
import * as N from "./Tree/AST.type.ts"
import * as Type from "./Tree/Type.type.ts"
import * as Collect from "./Collect.type.ts"
import { type Call, Constraint } from "./Collect.type.ts"
import * as Solve from "./Solve.type.ts"
import { Constrain, MergeParamOrReturnNames } from "./Unify.pure.ts"
import { Set, State } from "./Lib/pure.ts"
import { Instantiate } from "./Instantiate.pure.ts"

const pairSwap = <A, B>([a, b]: Readonly<[A, B]>): [B, A] => [b, a]// TODO move to Lib

// ************ Types ************
type env = Readonly<{
	/** Function scope depth. 0 is global. */
	Level: number
	Vars: globalThis.ReadonlyMap<string, Type.MetaVariable>
}>
const emptyEnv: env = { Level: 0, Vars: new globalThis.Map() }

const declareVar = (env: env, name: string, mv: Type.MetaVariable): env => ({
	Level: env.Level,
	Vars: new globalThis.Map([...env.Vars, [name, mv]]),// TODO Dict.Set
})
const findVar = (env: env, name: string): State<Collect.Collected, Type.MetaVariable> => {
	const local = env.Vars.get(name)
	return local !== undefined ? State.Pure(local) : Collect.Global(name)
}

type returns = Array<Type.FuncReturn<Type.MetaVariable>>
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
): State<Collect.Collected, Type.Unsolved> => ctx0 => {
	const [callee, ctx1] = collect_Expression(base, env)(ctx0)
	// Constrain literals as narrowly as possible, and let the annotator widen.
	const [argTypes, ctx2] = State.TraverseArray(args, arg => collect_Expression(arg, env))(ctx1)
	const [result, ctx3] = Collect.FreshMeta("call", env.Level)(ctx2)
	const [_, ctx4] = Constraint.Call(callee, argTypes, result)(ctx3)
	return [result, ctx4]
}

// This used to narrow the type to `boolean` or `number` because we can.
// That's a bit inconvenient now that boolean is a union of atomics.
// We could special-case booleans if we ever want a narrower return type.
const collect_Unary = (node: N.UnaryExpression, env: env): State<Collect.Collected, Type.Unsolved> =>
	State.Bind(
		collect_Expression(node.argument, env),
		(arg): State<Collect.Collected, Type.Unsolved> => {
			switch (node.operator) {
			// Any expression is "not-able" in Lua, so we can't refine the argument.
			// However, we know the output is a boolean.
			case "not":
				return State.Pure(Type.Boolean)
			case "-":
			case "+":
			case "++":
			case "--":
				const a = Constraint.Subtype(arg, Type.Number)
				return State.Map(a, () => Type.Number)
			}
		}
	)

// TODO DRY violation - AST types file BinaryOperator should depend on this.
// Arithmetic: operands must be numeric
// Comparison: output is boolean
// string union (..) implicit conversion with type signature:
// (number | string) -> (number | string) -> string
const arithmeticOps: ReadonlySet<N.BinaryOperator> = Set.OfIterable(["+", "-", "*", "/"])
const comparisonOps: ReadonlySet<N.BinaryOperator> = Set.OfIterable(["<", "<=", "==", "~=", ">=", ">"])
const stringUnionOperand: Type.Unsolved = Type.MkUnion(Type.String, Type.Number)

const collect_Binary = (node: N.BinaryExpression, env: env): State<Collect.Collected, Type.Unsolved> =>
	State.Bind(
		collect_Expression(node.left, env),
		left => State.Bind(
			collect_Expression(node.right, env),
			(right): State<Collect.Collected, Type.Unsolved> => {
				if (comparisonOps.has(node.operator))
					return State.Pure(Type.Boolean)
				else if (node.operator === "..") {
					const l = Constraint.Subtype(left, stringUnionOperand)
					const r = Constraint.Subtype(right, stringUnionOperand)
					return State.Bind(l, () => State.Map(r, () => Type.String))
				}
				else if (arithmeticOps.has(node.operator)) {
					const l = Constraint.Subtype(left, Type.Number)
					const r = Constraint.Subtype(right, Type.Number)
					return State.Bind(l, () => State.Map(r, () => Type.Number))
				}
				else
					return State.Pure(Type.Unknown)
			},
		)
	)

const collect_Logical = (
	node: N.LogicalExpression,
	env: env,
): State<Collect.Collected, Type.Unsolved> => ctx0 => {
	const [left, ctx1] = collect_Expression(node.left, env)(ctx0)
	const [right, ctx2] = collect_Expression(node.right, env)(ctx1)
	const [result, ctx3] = Collect.FreshMeta("local", env.Level)(ctx2)
	const constrain = node.operator === "or" ? Constraint.Or : Constraint.And
	const [_, ctx4] = constrain(left, right, result)(ctx3)
	return [result, ctx4]
}

const collect_Table_Constructor = (
	node: N.TableConstructorExpression,
	env: env,
): State<Collect.Collected, Type.Unsolved> => (ctx): [Type.Unsolved, Collect.Collected] => {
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

const literalToType = (node: N.Literal): Type.UnsolvedFlat => {
	switch (node.type) {
	case "BooleanLiteral": {
		switch (node.value) {
		case true: return Type.True
		case false: return Type.False
		}
	}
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
const collect_Expression = (node: N.Node, env: env): State<Collect.Collected, Type.Unsolved> => {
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
		return findVar(env, node.name)
	case "IndexExpression":// lhs = t[i]
		throw new Error("TODO IndexExpression")
	case "LogicalExpression":// x and y
		return collect_Logical(node, env)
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
): State<Collect.Collected, Type.Function<Type.MetaVariable>> => ctx0 => {
	const params: Type.FuncParam<Type.MetaVariable>[] = []
	let scope: env = { Level: env.Level + 1, Vars: env.Vars }
	let hasVararg = false
	let ctx_mut = ctx0

	for (const p of node.parameters) {
		if (p.type === "VarargLiteral") {
			hasVararg = true
			continue
		}

		// Parameters are mutable, so their type can widen beyond the argument type.
		// Lua passes by value, so a parameter is a local that starts as a copy.
		const [passed, ctx1] = Collect.FreshMeta("parameter", scope.Level)(ctx_mut)
		void params.push({ Name: p.name, Type: passed })
		const [mv, ctx2] = Collect.FreshMeta("local", scope.Level)(ctx1)
		scope = declareVar(scope, p.name, mv)
		ctx_mut = State.Exec(Constraint.Subtype(passed, mv), ctx2)
	}

	const [returned, ctx3] = collect_Func_Body(node.body, scope)(ctx_mut)
	// Returning a value assigns it to the function's result.
	const [returns, ctx4] = State.TraverseArray(returned, r => State.Bind(
		Collect.FreshMeta("local", scope.Level),
		mv => State.Map(
			Constraint.Subtype(r.Type, mv),
			() => ({ Name: r.Name, Type: mv }),
		),
	))(ctx3)
	return [Type.MkFunc(params, returns, hasVararg), ctx4]
}

const collect_Func_Body = (
	body: Array<N.Node>,
	env: env,
): State<Collect.Collected, returns> => State.Map(
	collect_Block_rec(body, env),
	explicit_returns => {
		// A no-return function implicitly returns Unit.
		const as = has_explicit_return_rec(body)
			? explicit_returns
			// TODO Array.Append
			: [...explicit_returns, [{ Type: Type.Nil }]]

		// We need to collapse all return statements into a single union.
		// There's probably a more elegant way to do this.
		// I tried a rank 1 reduction, but it allocates more unions.
		//
		// Minimum of `1` allows for an empty `return` statement.
		const len = Math.max(1, ...as.map(row => row.length))
		return globalThis.Array.from({ length: len }, (_, ci) => ({
			Name: as
				.map(row => row[ci]?.Name)
				// Reducer only allocates if both values are named.
				.reduce((a, b) => MergeParamOrReturnNames(a, b)),
			Type: Type.MkUnion(
				...as.map(row => row[ci]?.Type ?? Type.Nil)
			),
		}))
	},
)

/** Lua allows multiple return statements, which may return different types. */
const collect_Block_rec = (
	body: Array<N.Node>,
	env: env,
): State<Collect.Collected, Array<returns>> => ctx => {
	let scope = env
	const all: returns[] = []

	for (const stmt of body) {
		if (stmt.type === "LocalStatement") {
			// Edge case: reassignment - `local x = x` reads the outer `x`.
			const outer = scope
			for (let i = 0; i < stmt.variables.length; i++) {
				const variable = stmt.variables[i]!
				const init = stmt.init[i]
				if (variable.type !== "Identifier") continue

				const [mv, next] = Collect.FreshMeta("local", scope.Level)(ctx)
				scope = declareVar(scope, variable.name, mv)
				// `local x` assigns nothing and defaults to nil.
				ctx = init === undefined
					? next
					: State.Exec(collect_Assignment(mv, init, outer), next)
			}
		}
		else if (stmt.type === "AssignmentStatement") {
			for (let i = 0; i < stmt.variables.length; i++) {
				const variable = stmt.variables[i]!
				if (variable.type !== "Identifier") continue

				// TODO - this is over-complicated. Just make one assignment collector.
				ctx = State.Exec(collect_Reassignment(variable.name, stmt.init[i], scope), ctx)
				// const [mv, next] = findVar(scope, variable.name)(ctx)
				// ctx = State.Exec(collect_Assignment(mv, stmt.init[i], scope), next)
			}
		}
		else if (stmt.type === "FunctionDeclaration" && stmt.identifier !== null) {
			if (stmt.isLocal) {
				const [mv, next] = Collect.FreshMeta("local", scope.Level)(ctx)
				ctx = next
				scope = declareVar(scope, stmt.identifier.name, mv)
			}
			// TODO - this is over-complicated. Just make one assignment collector.
			ctx = State.Exec(collect_Reassignment(stmt.identifier.name, stmt, scope), ctx)
			// const [mv, next] = findVar(scope, stmt.identifier.name)(ctx)
			// ctx = State.Exec(collect_Assignment(mv, stmt, scope), next)
		}
		else if (stmt.type === "IfStatement") {
			for (const clause of stmt.clauses) {
				if (clause.type !== "ElseClause")
					ctx = State.Exec(collect_Expression(clause.condition, scope), ctx)
				const [nested, next] = collect_Block_rec(clause.body, scope)(ctx)
				ctx = next
				void all.push(...nested)
			}
		}
		else if (stmt.type === "CallStatement") {
			ctx = State.Exec(collect_Expression(stmt.expression, scope), ctx)
		}
		else if (stmt.type === "ReturnStatement") {
			const rs: Type.FuncReturn<Type.MetaVariable>[] = []
			for (const arg of stmt.arguments) {
				const [type, next] = collect_Expression(arg, scope)(ctx)
				ctx = next
				rs.push(arg.type === "Identifier" ? { Type: type, Name: arg.name } : { Type: type })
			}
			void all.push(rs)
		}
		else {
			console.error("UNHANDLED FUNCTION BODY STATEMENT: " + stmt.type)
		}
	}

	return [all, ctx]
}

/** @param right Multi-assignment implicitly assigns nil when missing value. */
const collect_Assignment = (
	left: Type.MetaVariable,
	right: N.Node | undefined,
	env: env,
): State<Collect.Collected, void> => State.Bind(
	right !== undefined
		? collect_Expression(right, env)
		: State.Pure<Collect.Collected, Type.Unsolved>(Type.Nil),
	type => Constraint.Subtype(type, left),
)

// TODO - Can we delete this, and just use one assignment?
// We shouldn't have to special-case things like undeclared globals.
const collect_Reassignment = (
	name: string,
	right: N.Node | undefined,
	env: env,
): State<Collect.Collected, void> => State.Bind(
	findVar(env, name),
	left => {
		const isGlobal = !env.Vars.has(name)
		// Edge case - A global function defined inside another function
		// might not exist yet when something calls it.
		return env.Level > 0 && isGlobal && right?.type === "FunctionDeclaration"
			? State.Bind(
				collect_Expression(right, env),
				() => Constraint.Subtype(Type.Unknown, left),
			)
			: collect_Assignment(left, right, env)
	},
)

/** Whether every path explicitly returns. */
const has_explicit_return_rec = (body: Array<N.Node>): boolean => body.some(stmt => {
	switch (stmt.type) {
	case "ReturnStatement":
		return true
	case "IfStatement":
		return stmt.clauses.some(x => x.type === "ElseClause")
			&& stmt.clauses.every(x => has_explicit_return_rec(x.body))
	default:
		return false
	}
})

export const Collect_File = (
	nodes: Array<N.Node>,
): State<Collect.Collected, Array<GlobalVarUnsolved>> => ctx0 => {
	const ctx1 = State.Exec(collect_Block_rec(nodes, emptyEnv), ctx0)
	const globalNames = Pipe(
		// This is safe because global names are unique.
		ctx1.Globals.entries().map(pairSwap),
		xs => new globalThis.Map(xs),
	)

	const assigned = Set.OfIterable(
		ctx1.Constraints.values()
			.drop(ctx0.Constraints.length)// Skip earlier files.
			.flatMap(c => c._tag === "subtype" && c.Sup._tag === "meta" ? [c.Sup] : [])
	)

	const globals: GlobalVarUnsolved[] = Array.Choose(
		assigned.values().toArray(),// TODO should work with any iterable
		(mv): Option<GlobalVarUnsolved> => Pipe(
			Option.OfNullable(globalNames.get(mv)),// TODO Dict.Get
			Option.Map(name => ({ Name: name, Type: mv })),
		),
	)

	return [globals, ctx1]
}

/** Looks for variables that are never assigned.
* @example
// local a-- Soundly known to be `nil`
// A-- Maybe it's nil, or maybe external code sets it.
*/
const assignMissing = (c: Collect.Collected): Collect.Collected => {
	const assigned = Set.OfIterable(c.Constraints.values().flatMap(x => {
		switch (x._tag) {
		case "and":
		case "or": return [x.Result]
		case "call": return []
		case "subtype": return x.Sup._tag === "meta" ? [x.Sup] : []
		}
	}))
	const missing = c.Variables.entries()
		.map(([id, x]) => ({ Left: Type.MkMeta(id), Origin: x.Origin }))
		.filter(x => x.Origin === "global" || x.Origin === "local")
		.filter(x => !assigned.has(x.Left))
		.map((x): Constraint => ({
			_tag: "subtype",
			Sub: x.Origin === "local" ? Type.Nil : Type.Unknown,
			Sup: x.Left,
		}))
	return {
		Constraints: [...c.Constraints, ...missing],
		Globals: c.Globals,
		Variables: c.Variables,
	}
}

// ************ Solve ************
// TODO perf - Assignments and subtypes only need solving once.
const solveConstraint = (c: Constraint, instance: Solve.Instance): State<Solve.Solving, void> => {
	switch (c._tag) {
	case "and": return solveLogical(c, keepFalsy)
	case "call": return solveFunctionCall(c, instance)
	case "or": return solveLogical(c, keepTruthy)
	case "subtype": return onSolutions(Constrain(c.Sub, c.Sup))
	}
}

const keepTruthy = (t: Type.UnsolvedSingle): Array<Type.UnsolvedSingle> =>
	t === Type.Nil || t === Type.False ? [] : [t]

const keepFalsy = (t: Type.UnsolvedSingle): Array<Type.UnsolvedSingle> => {
	switch (t._tag) {
	case "false":
	case "nil": return [t]
	// Could be any type, so it could be either falsy value.
	case "meta":
	case "unknown": return [Type.Nil, Type.False]
	default: return []
	}
}

// TODO - This should probably use options instead of arrays.
// The blocker is implementing a Seq.Choose function to use it.
// flatMap is probably fine for now because it's all iterators.
const solveLogical = (
	c: Collect.And | Collect.Or,
	keep: (left: Type.UnsolvedSingle) => Array<Type.UnsolvedSingle>,
): State<Solve.Solving, void> => State.Bind(
	State.Get<Solve.Solving>(),
	ctx => {
		const left = typesIn(c.Left, ctx.Solutions).flatMap(keep)
		return onSolutions(State.TraverseArray(
			[...left, c.Right],
			t => Constrain(t, c.Result),
		))
	},
)

// TODO - Haskell's lens library calls this `zoom`
const onSolutions = (step: State<Solve.Solutions, unknown>): State<Solve.Solving, void> =>
	State.Modify(ctx => ({
		Instances: ctx.Instances,
		Solutions: State.Exec(step, ctx.Solutions),
		Solved: ctx.Solved,
	}))

// Solving one constraint can change what another reads.
// We repeatedly solve until the solution stops changing.
// TODO - This re-solves constraints that are already solved. Each subtype only
// needs solving once, and the others only when a variable they read changes.
const solveConstraints_rec = (ctx: Solve.Solving): Solve.Solving => {
	const step = State.TraverseArray(
		ctx.Instances,
		instance => State.TraverseArray(
			instance.Constraints,
			c => solveConstraint(c, instance),
		),
	)
	const next = State.Exec(step, ctx)
	return next.Solutions === ctx.Solutions
		? next
		: solveConstraints_rec(next)
}

/** Solves a call once for each function that its callee can hold. */
const solveFunctionCall = (
	call: Call,
	caller: Solve.Instance,
): State<Solve.Solving, void> => ctx => {
	const callees = Pipe(
		functionsIn(call.Callee, ctx.Solutions),
		xs => xs.difference(Solve.GetSolved(call, ctx)),
	)
	const step = State.TraverseArray(
		callees.values().toArray(),
		(fn): State<Solve.Solving, void> => fn._tag === "unknown"
			? onSolutions(Constrain(Type.Unknown, call.Result))
			: State.Bind(
				findSignature(fn, call, caller),
				signature => onSolutions(solveSignature(signature, call)),
			),
	)
	return callees.size === 0
		? [undefined, ctx]
		: State.Bind(step, () => Solve.AddSolved(call, callees))(ctx)
}

const functionsIn1 = (
	callee: Type.Unsolved,
	solutions: Solve.Solutions,
): Set<Solve.Func | Type.Unknown> => {
	const held = (x: Type.UnsolvedSingle): Iterable<Type.UnsolvedSingle> => x._tag === "meta"
		? Solve.Reachable(x, solutions).values()
			.flatMap(mv => Solve.Lookup(mv.Id)(solutions)[0].Holds)
		: [x]
	// ex. `(f or g)()`
	const members = callee._tag === "union" ? callee.Members : Set.Singleton(callee)
	return Set.OfIterable(
		members.values()
		.flatMap(held)
		.filter(x => x._tag === "function" || x._tag === "unknown")
	)
}

const functionsIn = (
	callee: Type.Unsolved,
	solutions: Solve.Solutions,
): Set<Solve.Func | Type.Unknown> => Set.OfIterable(
	typesIn(callee, solutions)
	// TODO - infer a function type for a parameter that gets called.
	.map(x => x._tag === "meta" ? Type.Unknown : x)
	.filter(x => x._tag === "function" || x._tag === "unknown")
)
/** Every type that `t` can be, following variables to what they hold. */
const typesIn = (
	t: Type.Unsolved,
	solutions: Solve.Solutions,
): IteratorObject<Type.UnsolvedSingle> => {
	// ex. `(f or g)()`
	const members = t._tag === "union" ? t.Members : Set.Singleton(t)
	return members.values().flatMap(x =>
		x._tag === "meta"
			? Solve.Reachable(x, solutions).values()
				.flatMap(mv => heldBy(mv, solutions))
			: [x]
	)
}
const heldBy = (
	mv: Type.MetaVariable,
	solutions: Solve.Solutions,
): Iterable<Type.UnsolvedSingle> => {
	const [{ Holds, Origin }, _] = Solve.Lookup(mv.Id)(solutions)
	// An empty parameter could be any type, so it holds itself.
	// ex. function And(a) return a and 1 end
	return Origin === "parameter" && Holds.size === 0
		? [mv]
		: Holds.values().filter(x => x._tag !== "meta")
}

/** Passes arguments to the params, and the results to the call. */
const solveSignature = (signature: Solve.Signature, call: Call): State<Solve.Solutions, void> =>
	State.Bind(
		State.TraverseArray(
			signature.Params,
			// Arguments may be optional, in which case Lua defaults them to 'nil'.
			(param, i) => Constrain(call.Args[i] ?? Type.Nil, param),
		),
		() => Constrain(Type.MkUnion(...signature.Returns), call.Result),
	)

/** A recursive call reuses the signature of the call that it's inside. */
const findSignature = (
	fn: Solve.Func,
	call: Call,
	caller: Solve.Instance,
): State<Solve.Solving, Solve.Signature> => Option.Match_(
	Option.OfNullable(caller.Enclosing.get(fn)),
	{
		onSome: signature =>
			State.Pure<Solve.Solving, Solve.Signature>(signature),
		onNone: () =>
			State.Map(Instantiate(fn, call, caller), x => x.Signature),
	},
)

export const Solve_Collected = (collected: Collect.Collected): Solve.Solutions => Pipe(
	assignMissing(collected),
	Solve.Init,
	solveConstraints_rec,
	ctx => ctx.Solutions,
)
