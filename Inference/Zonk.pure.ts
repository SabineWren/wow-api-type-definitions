import * as Type from "./Tree/Type.type.ts"
import { Option } from "purity-seal"
import { Set } from "./Lib/pure.ts"
import * as Solve from "./Solve.type.ts"

/** Final zonking pass. If still unsolved, the type is unknown. */
export const Zonk = (
	t: Type.Unsolved,
	ctx: Solve.Solutions,
	substitutions: globalThis.ReadonlyMap<Type.MvId, Type.BoundVariable>,
): Type.Solved =>
	Type.Bind<Type.MetaVariable, never>(
		ApplySolutions(t, ctx, Set.Empty),
		mv => substitutions.get(mv.Id) ?? Type.Unknown,
	)

/** Replaces solved metavariables with their solutions, and keeps the unsolved ones. */
export const ApplySolutions = (
	t: Type.Unsolved, ctx: Solve.Solutions, seen: Set<Type.Unsolved>,
): Type.Unsolved =>
	Type.Bind(t, mv => {
		const types = Solve.Reachable(mv, ctx).values()
			.flatMap(x => solutionsOf(x, ctx))
			.toArray()
		// Edge case - a type contains itself
		// ex. `function F() return F end`
		if (types.length === 0 || types.some(x => seen.has(x)))
			return Type.Unknown
		else
			return Type.MkUnion(...types.map(x => x._tag === "meta"
				? x
				: ApplySolutions(x, ctx, Set.Append(seen, x))
			))
	})

/** What a variable holds, other than more variables. */
const solutionsOf = (mv: Type.MetaVariable, ctx: Solve.Solutions): Iterable<Type.Unsolved> => {
	const [entry] = Solve.Lookup(mv.Id)(ctx)
	if (entry.Holds.size > 0)
		return entry.Holds.values().filter(x => x._tag !== "meta")
	else
		switch (entry.Origin) {
		case "parameter": return [Option.Default(entry.Needs, mv)]
		case "local": return [Type.Nil]
		case "call":
		case "global": return [Type.Unknown]
		}
}
