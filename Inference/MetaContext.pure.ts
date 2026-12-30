import * as Type from "./Tree/Type.type.ts"
import { type Array, State } from "./Lib/pure.ts"
import { Pipe } from "purity-seal"

export type Constraint = Readonly<
	/** ex. `x + 1` needs `x` to be a number. */
	| { _tag: "require", Type: Type.Unsolved, Requirement: Type.Unsolved }
	/** ex. `f(1)`. Result is what the call returns. */
	| { _tag: "call", Callee: Type.Unsolved, Args: Array<Type.Unsolved>, Result: Type.MetaVariable }
>
export type MetaEntry = Readonly<
	| { Solved: false }
	| { Solved: true, Type: Type.Unsolved }
>

export type MetaContext = Readonly<{
	// TODO - Does order matter? Should this be a set?
	/** In source order. */
	Constraints: Array<Constraint>
	Entries: globalThis.ReadonlyMap<number, MetaEntry>
	NextId: number
}>

export const Empty: MetaContext =
	{ Constraints: [], Entries: new globalThis.Map(), NextId: 0 }

export const FreshMeta: State<MetaContext, Type.MetaVariable> = ctx => {
	const id = ctx.NextId
	return Pipe(
		// TODO - Array.Append
		[...ctx.Entries, [id, { Solved: false }]] as const,
		xs => new globalThis.Map(xs),
		(entries): MetaContext => ({
			Constraints: ctx.Constraints,
			Entries: entries,
			NextId: id + 1
		}),
		next => [Type.MkMeta(id), next]
	)
}

export const AddConstraint = (constraint: Constraint): State<MetaContext, void> => ctx => {
	const next: MetaContext = {
		// TODO - Array.Append
		Constraints: [...ctx.Constraints, constraint],
		Entries: ctx.Entries,
		NextId: ctx.NextId,
	}
	return [undefined, next]
}

// perf - should probably make a mutable version of this
export const Solve = (id: number, type: Type.Unsolved): State<MetaContext, void> => ctx => {
	const entry = ctx.Entries.get(id)
	if (entry === undefined)
		throw new Error(`Unknown metavariable ${id}`)
	else if (entry.Solved)
		throw new Error(`Metavariable ${id} already solved`)
	else
		return Pipe(
			// TODO - Array.Append
			[...ctx.Entries, [id, { Solved: true, Type: type }]] as const,
			xs => new globalThis.Map(xs),
			(entries): MetaContext => ({
				Constraints: ctx.Constraints,
				Entries: entries,
				NextId: ctx.NextId
			}),
			next => [undefined, next],
		)
}

// Overwrite a metavariable's solution. Unlike Solve, this does not throw when
// the entry is already solved; used to narrow a solution to a more specific type.
export const Refine = (id: number, type: Type.Unsolved): State<MetaContext, void> => ctx => {
	if (!ctx.Entries.has(id))
		throw new Error(`Unknown metavariable ${id}`)

	return Pipe(
		// TODO - Array.Append
		[...ctx.Entries, [id, { Solved: true, Type: type }]] as const,
		xs => new globalThis.Map(xs),
		(entries): MetaContext => ({
			Constraints: ctx.Constraints,
			Entries: entries,
			NextId: ctx.NextId
		}),
		next => [undefined, next],
	)
}

export const Lookup = (id: number): State<MetaContext, MetaEntry> => ctx => {
	const entry = ctx.Entries.get(id)
	if (entry === undefined)
		throw new Error(`Unknown metavariable ?${id}`)
	else
		return [entry, ctx]
}

// export const IsSolved = (id: number): State<MetaContext, boolean> =>
// 	State.Map(Lookup(id), entry => entry.Solved)
