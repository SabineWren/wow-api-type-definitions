import * as Type from "./Tree/Type.type.ts"
import { type GlobalVarUnsolved } from "./Infer.pure.ts"
import type { MetaContext } from "./MetaContext.pure.ts"
import { ApplySolutions } from "./Zonk.pure.ts"
import { Array, Pipe } from "purity-seal"
import { Set } from "./Lib/pure.ts"

const empty: globalThis.ReadonlyMap<never, never> =
	new globalThis.Map<never, never>()

/** Globals can share metavariables, but each annotation declares its own variables.
* @example
local id = function(a) return a end
F = id
G = id
*/
export const Generalize = (
	global: GlobalVarUnsolved,
	ctx: MetaContext,
): globalThis.ReadonlyMap<Type.MvId, Type.BoundVariable> => {
	const t = ApplySolutions(global.Type, ctx, Set.Empty)
	if (t._tag === "function")
		return Pipe(
			Type.GetMetaVariables(t),
			Array.Map((mv, i) => [mv.Id, Type.MkBound(i)] as const),
			xs => new globalThis.Map(xs),
		)
	else
		return empty
}
