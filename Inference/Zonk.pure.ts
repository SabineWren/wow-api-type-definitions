import * as Type from "./Tree/Type.type.ts"
import { Lookup, type MetaContext } from "./MetaContext.pure.ts"

/** Replaces solved metavariables with their solutions, and keeps the unsolved ones. */
export const ApplySolutions = (t: Type.Unsolved, ctx: MetaContext): Type.Unsolved =>
	Type.Bind(t, mv => {
		const [entry, _s] = Lookup(mv.Id)(ctx)
		return entry.Solved ? ApplySolutions(entry.Type, ctx) : mv
	})

/** Final zonking pass. If still unsolved, the type is unknown. */
export const Zonk = (
	t: Type.Unsolved,
	ctx: MetaContext,
	substitutions: globalThis.ReadonlyMap<Type.MvId, Type.BoundVariable>,
): Type.Solved =>
	Type.Bind<Type.MetaVariable, never>(
		ApplySolutions(t, ctx),
		mv => substitutions.get(mv.Id) ?? Type.Unknown,
	)
