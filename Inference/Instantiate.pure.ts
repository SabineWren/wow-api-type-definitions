import * as Type from "./Tree/Type.type.ts"
import { FreshMeta, type MetaContext } from "./MetaContext.pure.ts"
import { ApplySolutions } from "./Zonk.pure.ts"
import { type State } from "./Lib/State/pure.ts"

/** Copies a type for a single call site, so that solving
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
export const Instantiate = (t: Type.Unsolved): State<MetaContext, Type.Unsolved> => ctx => {
	const solved = ApplySolutions(t, ctx)

	const copies = new globalThis.Map<Type.MetaVariable, Type.MetaVariable>()
	let next = ctx
	for (const mv of Type.GetMetaVariables(solved)) {
		const [fresh, n] = FreshMeta(next)
		next = n
		void copies.set(mv, fresh)
	}

	return [Type.Map(solved, mv => copies.get(mv) ?? mv), next]
}
