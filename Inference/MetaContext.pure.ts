import * as Type from "./Tree/Type.type.ts"
import { type Array, Set, State } from "./Lib/pure.ts"
import { Option } from "purity-seal"

// TODO - move constraints to submodule

export type Assign = Readonly<{
	_tag: "assign"
	Left: Type.MetaVariable
	Right: Type.Unsolved
}>

/** ex. `x + 1` needs `x` to be a number. */
export type Require = Readonly<{
	_tag: "require"
	Type: Type.Unsolved
	Requirement: Type.Unsolved
}>
/** ex. `f(1)`. Result is what the call returns. */
export type Call = Readonly<{
	_tag: "call"
	Callee: Type.Unsolved
	Args: Array<Type.Unsolved>
	Result: Type.MetaVariable
}>
export type Constraint = Assign | Require | Call

const addConstraint = (constraint: Constraint): State<MetaContext, void> =>
	State.Modify(ctx => ({
		Constraints: seqAppend(ctx.Constraints, constraint),
		Entries: ctx.Entries,
		NextId: ctx.NextId,
	}))
const Require = (type: Type.Unsolved, requirement: Type.Unsolved): State<MetaContext, void> =>
	addConstraint({ _tag: "require", Type: type, Requirement: requirement })
const Call = (callee: Type.Unsolved, argTypes: Array<Type.Unsolved>, mv: Type.MetaVariable): State<MetaContext, void> =>
	addConstraint({ _tag: "call", Callee: callee, Args: argTypes, Result: mv })
export const Constraint = { Require, Call }

export type Origin = "call" | "global" | "local" | "parameter"
export type MetaEntry = Readonly<{
	Origin: Origin
	/** Depth of function scope. */
	Level: number
	/** Lower bound - Union of every type assigned to this. */
	Holds: Set<Type.UnsolvedSingle>
	/** Upper bound - Intersection of what its uses require. */
	Needs: Option<Type.Unsolved>
	/** An inner metavariable can't leave its scope, but may be assigned
	* to an outer variable. We track this to widen the types of outer variables. */
	FlowsInto: Set<Type.MetaVariable>
}>

/** Signpost - {@link MetaContext} and {@link Update}
* TODO - Solving a metavariable should change the entry type,
* similar to how Zonk updates to AST. */
export type MetaContext = Readonly<{
	// Order shouldn't matter because intersection commutes.
	// We don't intern these, so there isn't a clearly better collection type.
	Constraints: Array<Constraint>
	Entries: globalThis.ReadonlyMap<number, MetaEntry>
	NextId: number
}>

export const Empty: MetaContext =
	{ Constraints: [], Entries: new globalThis.Map(), NextId: 0 }

export const FreshMeta = (
	origin: Origin,
	level: number,
): State<MetaContext, Type.MetaVariable> => ctx => {
	const entry: MetaEntry = {
		Origin: origin,
		Level: level,
		Holds: Set.Empty,
		Needs: Option.None(),
		FlowsInto: Set.Empty,
	}
	const next: MetaContext = {
		Constraints: ctx.Constraints,
		Entries: new globalThis.Map([...ctx.Entries, [ctx.NextId, entry]]),
		NextId: ctx.NextId + 1,
	}
	return [Type.MkMeta(ctx.NextId), next]
}

/** Signpost - {@link MetaContext} and {@link Update}
* TODO - Solving a metavariable should change the entry type,
* similar to how Zonk updates to AST. */
export const Update = (id: number, change: Partial<MetaEntry>): State<MetaContext, void> =>
	State.Bind(Lookup(id), entry => State.Modify(ctx => ({
		Constraints: ctx.Constraints,
		// TODO Dict.Set
		Entries: new globalThis.Map([...ctx.Entries, [id, { ...entry, ...change }]]),
		NextId: ctx.NextId,
	})))

export const Lookup = (id: number): State<MetaContext, MetaEntry> => ctx => {
	const entry = ctx.Entries.get(id)
	if (entry === undefined)
		throw new Error(`Unknown metavariable ?${id}`)
	else
		return [entry, ctx]
}

// TODO - Put a better append in Lib and use it instead.
const seqAppend = <A>(as: Iterable<A>, a: A): Array.NonEmpty<A> =>
	[...as, a] as A[] as unknown as Array.NonEmpty<A>
