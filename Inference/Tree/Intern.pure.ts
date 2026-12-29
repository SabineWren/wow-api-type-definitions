import type * as Type from "./Type.type.ts"

const sep = ":" as const
const pool = new Map<string, Type.Unsolved>()

/** @precondition Create records with consistent property order. */
const makeKey_rec = (a: Type.Unsolved): string => {
	switch (a._tag) {
	case "function": {
		const params = a.Params
			.map(a => a.Name + sep + makeKey_rec(a.Type))
			.join(",")
		const returns = a.Returns
			.map(a => (a.Name ?? "") + sep + makeKey_rec(a.Type))
			.join(",")
		return `function(${params}${a.HasVararg ? "..." : ""})->(${returns})`
	}
	case "table": {
		const fields = a.Fields
			.map(a => a.Name + sep + makeKey_rec(a.Type))
			.join(",")
		const element = a.ArrayElement !== undefined
			? makeKey_rec(a.ArrayElement)
			: ""
		return `table{${fields}}[${element}]`
	}
	case "union":
		return "union:" + (
			a.Members.values()
			.map(makeKey_rec)
			.toArray()
			// We do not store unions in a deterministic order.
			// Therefore, interning requires sorting the key components.
			.sort()
			.join("|")
		)
	default:
		return JSON.stringify(a satisfies Type.UnsolvedFlat)
	}
}

// Could use any JS comparable type, but we only need strings.
export const Intern = <A extends Type.Unsolved>(a: A): A => {
	const key = makeKey_rec(a)
	const value = pool.get(key) ?? a
	pool.set(key, value)
	return value as A
}
