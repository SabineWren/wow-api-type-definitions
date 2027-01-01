import * as Type from "./Tree/Type.type.ts"
import * as Solve from "./Solve.type.ts"
import { ApplySolutions } from "./Zonk.pure.ts"
import { Set, State } from "./Lib/pure.ts"

/** Copies a type for a single call site, so that solving
* the copy can't narrow the original. Each unsolved metavariable
* maps to one fresh metavariable, which preserves sharing.
*
* @example
* (?0) -> ?0 becomes (?1) -> ?1
*/
export const Instantiate = (
	t: Type.Unsolved,
	level: number,
): State<Solve.Solutions, Type.Unsolved> => ctx => {
	const solved = ApplySolutions(t, ctx, Set.Empty)
	const mvs = Type.GetMetaVariables(solved)
	const [pairs, next] = State.TraverseArray(
		mvs,
		mv => State.Map(
			Solve.FreshMeta("parameter", level),
			fresh => [mv, fresh] as const,
		),
	)(ctx)
	const copies = new globalThis.Map(pairs)
	const s = Type.Map(solved, mv => copies.get(mv) ?? mv)
	return [s, next]
}
