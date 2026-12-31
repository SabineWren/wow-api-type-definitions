import * as Type from "./Tree/Type.type.ts"
import { Lookup, type MetaContext } from "./MetaContext.pure.ts"
import { Option } from "purity-seal"
import { Set } from "./Lib/pure.ts"

/** Final zonking pass. If still unsolved, the type is unknown. */
export const Zonk = (
	t: Type.Unsolved,
	ctx: MetaContext,
	substitutions: globalThis.ReadonlyMap<Type.MvId, Type.BoundVariable>,
): Type.Solved =>
	Type.Bind<Type.MetaVariable, never>(
		ApplySolutions(t, ctx, Set.Empty),
		mv => substitutions.get(mv.Id) ?? Type.Unknown,
	)

/** Replaces solved metavariables with their solutions, and keeps the unsolved ones. */
export const ApplySolutions = (
	t: Type.Unsolved, ctx: MetaContext, seen: Set<Type.MetaVariable>,
): Type.Unsolved =>
	Type.Bind(t, mv => {
		const types = flatten_solutions_rec(mv, ctx, seen)
		return types.length === 0 ? Type.Unknown : Type.MkUnion(...types)
	})

/** Every type a variable can hold, including through other variables. */
const flatten_solutions_rec = (
	mv: Type.MetaVariable, ctx: MetaContext, seen: Set<Type.MetaVariable>,
): Array<Type.Unsolved> => {
	const [entry] = Lookup(mv.Id)(ctx)
	const next = new globalThis.Set([...seen, mv])

	// Edge case - a variable holds itself
	// ex. `function F() return F end`
	if (seen.has(mv))
		return []
	else if (entry.Holds.size > 0)
		return entry.Holds.values().flatMap(
			x => x._tag === "meta"
				? flatten_solutions_rec(x, ctx, next)
				: [ApplySolutions(x, ctx, next)]
		).toArray()
	else
		switch (entry.Origin) {
		case "parameter": return [Option.Default(entry.Needs, mv)]
		case "local": return [Type.Nil]
		case "call":
		case "global": return [Type.Unknown]
		}
}
