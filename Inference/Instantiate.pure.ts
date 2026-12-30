import * as Type from "./Tree/Type.type.ts"
import { FreshMeta, type MetaContext } from "./MetaContext.pure.ts"
import { ResolveMetaVariable } from "./Unify.pure.ts"
import { type State } from "./Lib/State/pure.ts"
import { Pipe } from "purity-seal"

/** Copies a function type for a single call site, so that solving
* the copy can't narrow the original. Each unsolved metavariable
* maps to one fresh metavariable, which preserves sharing.
*
* TODO - Copying every unsolved metavariable is only correct
* while function bodies can't access outer scopes. Once they can,
* metavariables owned by an enclosing function must not be copied.
*
* @example
* (?0) -> ?0 becomes (?1) -> ?1
*/
export const Instantiate = (
	fn: Type.Function<Type.MetaVariable>,
): State<MetaContext, Type.Function<Type.MetaVariable>> => ctx => {
	const copies = new globalThis.Map<Type.MvId, Type.Unsolved>()

	const copy_function_mut = (f: Type.Function<Type.MetaVariable>): Type.Function<Type.MetaVariable> =>
		Type.MkFunc(
			f.Params.map(p => ({ Name: p.Name, Type: copy_term_mut(p.Type) })),
			f.Returns.map(r => r.Name !== undefined
				? { Type: copy_term_mut(r.Type), Name: r.Name }
				: { Type: copy_term_mut(r.Type) }),
			f.HasVararg,
		)

	const copy_term_mut = (t: Type.Unsolved): Type.Unsolved => {
		switch (t._tag) {
		// The only important case. Others walk the AST recursively.
		case "meta": {
			const r = ResolveMetaVariable(t, ctx)
			if (r._tag === "meta") {
				const existing = copies.get(r.Id)
				if (existing !== undefined)
					return existing
				else {
					const [fresh, next] = FreshMeta(ctx)
					ctx = next
					void copies.set(r.Id, fresh)
					return fresh
				}
			}
			else
				return copy_term_mut(r)
		}
		case "boolean":
		case "bound":
		case "class":
		case "literal":
		case "nil":
		case "number":
		case "string":
		case "unknown":
			return t
		case "table":
			return Type.MkTable(
				t.Fields.map(f => ({
					Name: f.Name,
					Type: copy_term_mut(f.Type),
				})),
				t.ArrayElement !== undefined
					? copy_term_mut(t.ArrayElement)
					: undefined,
			)
		case "function":
			return copy_function_mut(t)
		case "union":
			return Pipe(
				t.Members.values().map(copy_term_mut),
				xs => Type.MkUnion(...xs),
			)
		}
	}

	const out = copy_function_mut(fn)
	return [out, ctx]
}
