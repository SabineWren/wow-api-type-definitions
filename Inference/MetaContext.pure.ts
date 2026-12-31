import * as Type from "./Tree/Type.type.ts"
import { type Array, State } from "./Lib/pure.ts"
import { Pipe } from "purity-seal"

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

export type MetaEntry = Readonly<
	| { Solved: false }
	| { Solved: true, Type: Type.Unsolved }
>

export type MetaContext = Readonly<{
	// Order shouldn't matter because intersection commutes.
	// We don't intern these, so there isn't a clearly better collection type.
	Constraints: Array<Constraint>
	Entries: globalThis.ReadonlyMap<number, MetaEntry>
	NextId: number
}>

export const Empty: MetaContext =
	{ Constraints: [], Entries: new globalThis.Map(), NextId: 0 }

export const FreshMeta: State<MetaContext, Type.MetaVariable> = ctx => {
	const id = ctx.NextId
	return Pipe(
		seqAppend(ctx.Entries.entries(), [id, { Solved: false }]),
		xs => new globalThis.Map(xs),
		(entries): MetaContext => ({
			Constraints: ctx.Constraints,
			Entries: entries,
			NextId: id + 1
		}),
		next => [Type.MkMeta(id), next]
	)
}

const setSolution = (ctx: MetaContext, id: number, type: Type.Unsolved): MetaContext => ({
	Constraints: ctx.Constraints,
	Entries: Pipe(
		seqAppend(ctx.Entries, [id, { Solved: true, Type: type }]),
		xs => new globalThis.Map(xs),
	),
	NextId: ctx.NextId,
})

export const Solve = (id: number, type: Type.Unsolved): State<MetaContext, void> =>
	State.Modify(ctx => {
		const entry = ctx.Entries.get(id)
		if (entry === undefined)
			throw new Error(`Unknown metavariable ${id}`)
		else if (entry.Solved)
			throw new Error(`Metavariable ${id} already solved`)
		else
			return setSolution(ctx, id, type)
	})

// Overwrite a metavariable's solution. Unlike Solve, this does not throw when
// the entry is already solved; used to narrow a solution to a more specific type.
export const Refine = (id: number, type: Type.Unsolved): State<MetaContext, void> =>
	State.Modify(ctx => {
		if (!ctx.Entries.has(id))
			throw new Error(`Unknown metavariable ${id}`)
		else
			return setSolution(ctx, id, type)
	})

export const Lookup = (id: number): State<MetaContext, MetaEntry> => ctx => {
	const entry = ctx.Entries.get(id)
	if (entry === undefined)
		throw new Error(`Unknown metavariable ?${id}`)
	else
		return [entry, ctx]
}

// export const IsSolved = (id: number): State<MetaContext, boolean> =>
// 	State.Map(Lookup(id), entry => entry.Solved)

// TODO - Put a better append in Lib and use it instead.
const seqAppend = <A>(as: Iterable<A>, a: A): Array.NonEmpty<A> =>
	[...as, a] as A[] as unknown as Array.NonEmpty<A>
