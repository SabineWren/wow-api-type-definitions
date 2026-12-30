import * as Type from "./Tree/Type.type.ts"
import { type GlobalVarUnsolved } from "./Infer.pure.ts"
import type { MetaContext } from "./MetaContext.pure.ts"
import { ResolveMetaVariable } from "./Unify.pure.ts"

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
	if (ResolveMetaVariable(global.Type, ctx)._tag === "function") {
		const out = new globalThis.Map<Type.MvId, Type.BoundVariable>()
		assign_bound_vars_mut(global.Type, ctx, { next: 0 }, out)
		return out
	}
	else
		return empty
}

const assign_bound_vars_mut = (
	t: Type.Unsolved,
	ctx: MetaContext,
	counter: { next: number },
	out: globalThis.Map<Type.MvId, Type.BoundVariable>,
): void => {
	switch (t._tag) {
	case "meta": {
		const r = ResolveMetaVariable(t, ctx)
		if (r._tag === "meta") {
			if (!out.has(r.Id)) {
				const idx = counter.next++ as Type.BvIndex
				void out.set(r.Id, Type.MkBound(idx))
			}
		}
		else
			assign_bound_vars_mut(r, ctx, counter, out)
		break
	}
	case "function":
		t.Params.forEach(p => assign_bound_vars_mut(p.Type, ctx, counter, out))
		t.Returns.forEach(r => assign_bound_vars_mut(r.Type, ctx, counter, out))
		break
	case "table":
		t.Fields.forEach(f => assign_bound_vars_mut(f.Type, ctx, counter, out))
		if (t.ArrayElement !== undefined)
			assign_bound_vars_mut(t.ArrayElement, ctx, counter, out)
		break
	case "union":
		t.Members.forEach(m => assign_bound_vars_mut(m, ctx, counter, out))
		break
	case "boolean":
	case "number":
	case "string":
	case "nil":
	case "unknown":
	case "literal":
	case "class":
	case "bound":
		break
	default:
		t satisfies never
	}
}
