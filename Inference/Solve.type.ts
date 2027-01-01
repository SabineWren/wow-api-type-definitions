import type { Call, Collected, Constraint, SourceCodeMetaVariable, Origin } from "./Collect.type.ts"
import * as Type from "./Tree/Type.type.ts"
import { type Array, Set, State } from "./Lib/pure.ts"
import { Option } from "purity-seal"

/** A metavariable, and what Solve has learned about it.
* `Origin` and `Level` pass through from Collect because otherwise
* we would encounter a correlated union/record problem:
* an Id found in one map also exists in the other. */
export type Solution = SourceCodeMetaVariable & Readonly<{
	/** Lower bound - Union of every type assigned to this. */
	Holds: Set<Type.UnsolvedSingle>
	/** Upper bound - Intersection of what its uses require. */
	Needs: Option<Type.Unsolved>
	/** An inner metavariable can't leave its scope, but may be assigned
	* to an outer variable. We track this to widen the types of outer variables. */
	FlowsInto: Set<Type.MetaVariable>
	/** TODO - Use a brand - Position in `Solving.Instances`. 0 is the source code. */
	InstanceId: number
}>

/** TODO - Use a brand - Keyed by metavariable Id. */
export type Solutions = globalThis.ReadonlyMap<number, Solution>

export type Func = Type.Function<Type.MetaVariable>

export type Signature = Readonly<{
	Params: Array<Type.MetaVariable>
	Returns: Array<Type.MetaVariable>
}>

/**
* Ideally we would solve each function, then instantiate the solved type each call.
* However, we don't know what order files load in, and all variables are mutable.
* That means a later assignment can change what function gets called.
* Therefore, we copy the constraints instead, and solve them per call. */
export type Instance = Readonly<{
	Constraints: Array<Constraint>
	/** Every function that these constraints are inside a call to.
	* Calling one of them again is recursion, which reuses its signature. */
	Enclosing: globalThis.ReadonlyMap<Func, Signature>
}>

/** Working state of Solve. Later stages only need the Solutions. */
export type Solving = Readonly<{
	Instances: Array<Instance>
	Solutions: Solutions
	Solved: globalThis.ReadonlyMap<Call, Set<Func | Type.Unknown>>
}>

const unsolved = (v: SourceCodeMetaVariable, instanceId: number): Solution => ({
	Origin: v.Origin,
	Level: v.Level,
	Holds: Set.Empty,
	Needs: Option.None(),
	FlowsInto: Set.Empty,
	InstanceId: instanceId,
})

export const Init = (c: Collected): Solving => ({
	Instances: [{ Constraints: c.Constraints, Enclosing: new globalThis.Map() }],
	// TODO - Dict.MapValues
	Solutions: new globalThis.Map(
		c.Variables.entries().map(([id, v]) => [id, unsolved(v, 0)])
	),
	Solved: new globalThis.Map(),
})

// Signpost - Duplicate code between Collect and Solve
/** Instances of generic functions need metavariables that aren't in the source. */
export const FreshMeta = (
	origin: Origin,
	level: number,
	instanceId: number,
): State<Solutions, Type.MetaVariable> => ctx => {
	// Solutions are never removed, so the size is always an unused Id.
	const id = ctx.size
	const soln: Solution = unsolved({ Origin: origin, Level: level }, instanceId)
	const next = new globalThis.Map(ctx).set(id, soln)// TODO Dict.Set
	return [Type.MkMeta(id), next]
}

export const Update = (id: number, change: Partial<Solution>): State<Solutions, void> =>
	State.Bind(
		Lookup(id),
		soln => State.Modify(ctx => {
			const a: Solution = { ...soln, ...change }
			return new globalThis.Map([...ctx, [id, a]])// TODO Dict.Set
		}),
	)

export const Lookup = (id: number): State<Solutions, Solution> => ctx => {
	const solution = ctx.get(id)
	if (solution === undefined)
		throw new Error(`Unknown metavariable ?${id}`)
	else
		return [solution, ctx]
}

export const GetSolved = (call: Call, ctx: Solving): Set<Func | Type.Unknown> =>
	ctx.Solved.get(call) ?? Set.Empty

export const AddSolved = (
	call: Call,
	callees: Set<Func | Type.Unknown>,
): State<Solving, void> => State.Modify(ctx => {
	const solved = GetSolved(call, ctx).union(callees)
	return {
		Instances: ctx.Instances,
		Solutions: ctx.Solutions,
		Solved: new globalThis.Map([...ctx.Solved, [call, solved]]),// TODO Dict.Set
	}
})

/** A metavariable, and every other one it can hold, directly or through others. */
export const Reachable = (mv: Type.MetaVariable, ctx: Solutions): Set<Type.MetaVariable> => {
	// Mutated while looping over it. Using a set to break circular references.
	const found = Set.Singleton(mv)
	for (const x of found) {
		const [solution, _] = Lookup(x.Id)(ctx)
		for (const held of solution.Holds) {
			if (held._tag === "meta") void found.add(held)
		}
	}
	return found
}
