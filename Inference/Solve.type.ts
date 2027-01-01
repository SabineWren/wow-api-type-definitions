import type { Collected, SourceCodeMetaVariable, Origin } from "./Collect.type.ts"
import * as Type from "./Tree/Type.type.ts"
import { Set, State } from "./Lib/pure.ts"
import { Option, Pipe } from "purity-seal"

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
}>

/** TODO - Use a brand - Keyed by metavariable Id. */
export type Solutions = globalThis.ReadonlyMap<number, Solution>

const unsolved = (v: SourceCodeMetaVariable): Solution => ({
	Origin: v.Origin,
	Level: v.Level,
	Holds: Set.Empty,
	Needs: Option.None(),
	FlowsInto: Set.Empty,
})

export const Init = (c: Collected): Solutions => Pipe(
	// TODO - Dict.MapValues
	c.Variables.entries().map(([id, v]) => [id, unsolved(v)] as const),
	xs => new globalThis.Map(xs),
)

// Signpost - Duplicate code between Collect and Solve
/** Instances of generic functions need metavariables that aren't in the source. */
export const FreshMeta = (
	origin: Origin,
	level: number,
): State<Solutions, Type.MetaVariable> => ctx => {
	// Solutions are never removed, so the size is always an unused Id.
	const id = ctx.size
	const soln: Solution = unsolved({ Origin: origin, Level: level })
	const next = new globalThis.Map([...ctx, [id, soln]])// TODO Dict.Set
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
