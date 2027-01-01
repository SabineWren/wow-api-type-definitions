import type { Call, Constraint } from "./Collect.type.ts"
import * as Type from "./Tree/Type.type.ts"
import * as Solve from "./Solve.type.ts"
import { type Array, Set, State } from "./Lib/pure.ts"

/** Copies a function for a single call site, along with every constraint on
* its variables. Each of the function's own variables maps to one fresh
* metavariable, which preserves sharing. Variables outside it are shared.
*
* @example
* `local get = function() return a end`
* get holds () -> ?4
* ?4 can hold ?2
*
* A call to `get` copies ?4, which is its result. It shares ?2, which is `a`:
* () -> ?14
* ?14 can hold ?2
*/
export const Instantiate = (
	fn: Solve.Func,
	call: Call,
	caller: Solve.Instance,
): State<Solve.Solving, { Instance: Solve.Instance, Signature: Solve.Signature }> => ctx => {
	const lookup = (mv: Type.MetaVariable) => Solve.Lookup(mv.Id)(ctx.Solutions)[0]

	const { Creator, BodyLevel } = findCreator_throws(fn, ctx)

	const own = ownVariables_rec(
		Set.OfIterable(Type.GetMetaVariables(fn)),
		Creator.Constraints,
		mv => lookup(mv).Level >= BodyLevel,
	)

	const id = ctx.Instances.length
	const callLevel = lookup(call.Result).Level
	const [pairs, solutions] = State.TraverseArray(own.values().toArray(), mv => {
		const { Origin, Level } = lookup(mv)
		return State.Map(
			Solve.FreshMeta(Origin, callLevel + Level - BodyLevel, id),
			fresh => [mv, fresh] as const,
		)
	})(ctx.Solutions)
	const copies = new globalThis.Map(pairs)
	const rename = (mv: Type.MetaVariable) => copies.get(mv) ?? mv

	const signature: Solve.Signature = {
		Params: fn.Params.flatMap(p => Type.GetMetaVariables(p.Type)).map(rename),
		Returns: fn.Returns.flatMap(r => Type.GetMetaVariables(r.Type)).map(rename),
	}
	const instance: Solve.Instance = {
		Constraints: Creator.Constraints
			.filter(c => isConnected(c, own))
			.map(c => renameConstraint(c, rename)),
		// A closure can outlive the call that created it, so it's inside both.
		Enclosing: new globalThis.Map([
			...Creator.Enclosing,
			...caller.Enclosing,
			[fn, signature],
		]),
	}
	return [{ Instance: instance, Signature: signature }, {
		Instances: [...ctx.Instances, instance],
		Solutions: solutions,
		Solved: ctx.Solved,
	}]
}

const findCreator_throws = (fn: Solve.Func, ctx: Solve.Solving) => {
	const [first, _] = Type.GetMetaVariables(fn)
	if (first === undefined) throw new Error("Function missing return/result")

	const body = ctx.Solutions.get(first.Id)
	if (body === undefined) throw new Error("Function missing solution")

	const creator = ctx.Instances[body.InstanceId]
	if (creator === undefined) throw new Error("Function missing instance")

	return { Creator: creator, BodyLevel: body.Level }
}

/** Follows constraints from a function's params and results
* to find every other variable that calling it creates. */
const ownVariables_rec = (
	found: Set<Type.MetaVariable>,
	constraints: Array<Constraint>,
	isOwn: (mv: Type.MetaVariable) => boolean,
): Set<Type.MetaVariable> => {
	const next = found.union(Set.OfIterable(
		constraints.values()
			.filter(c => isConnected(c, found))
			.flatMap(typesOf)
			.flatMap(Type.GetMetaVariables)
			.filter(isOwn)
	))
	return next.size === found.size ? found : ownVariables_rec(next, constraints, isOwn)
}

const isConnected = (c: Constraint, variables: Set<Type.MetaVariable>): boolean =>
	typesOf(c).some(t => mentions_rec(t, variables))

/** Whether a type mentions any of the variables. A function type's variables
* belong to that function, so they don't connect it to whatever holds it. */
const mentions_rec = (t: Type.Unsolved, variables: Set<Type.MetaVariable>): boolean => {
	switch (t._tag) {
	case "meta":
		return variables.has(t)
	case "table":
		return t.Fields.some(f => mentions_rec(f.Type, variables))
			|| t.ArrayElement !== undefined && mentions_rec(t.ArrayElement, variables)
	case "union":
		return t.Members.values().some(x => mentions_rec(x, variables))
	default:
		return false
	}
}

const typesOf = (c: Constraint): Array<Type.Unsolved> => {
	switch (c._tag) {
	case "and":
	case "or": return [c.Left, c.Right, c.Result]
	case "call": return [c.Callee, ...c.Args, c.Result]
	case "subtype": return [c.Sub, c.Sup]
	}
}

type rename = (mv: Type.MetaVariable) => Type.MetaVariable

const renameConstraint = (c: Constraint, f: rename): Constraint => {
	switch (c._tag) {
	case "and":
	case "or": return {
		_tag: c._tag,
		Left: Type.Map(c.Left, f),
		Right: Type.Map(c.Right, f),
		Result: f(c.Result),
	}
	case "call": return {
		_tag: "call",
		Callee: Type.Map(c.Callee, f),
		Args: c.Args.map(t => Type.Map(t, f)),
		Result: f(c.Result),
	}
	case "subtype": return {
		_tag: "subtype",
		Sub: Type.Map(c.Sub, f),
		Sup: Type.Map(c.Sup, f),
	}
	}
}
