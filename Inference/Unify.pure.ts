import { Array, Option } from "purity-seal"
import * as Type from "./Tree/Type.type.ts"
import { Set, State } from "./Lib/pure.ts"
import * as Solve from "./Solve.type.ts"

// This shouldn't fail in a well-typed program.
const narrowUnion = (u: Type.UnsolvedUnion, x: Exclude<Type.Unsolved, Type.UnsolvedUnion>): Type.UnsolvedSingle => {
	if (u.Members.has(x)) return x
	else if (x._tag === "literal" && u.Members.values().some(m => m._tag === x.BaseType)) return x
	else throw new Error("TODO narrow (Node) - implement a 'never' type")
}

export const MergeParamOrReturnNames = (a: string | undefined, b: string | undefined) =>
	a === b
		? a
	: a === undefined
		? b
	: b === undefined
		? a
		// ¯\_(ツ)_/¯
		// Params require a name in Lua.
		// LuaLS solves this by inferring all function unions as type 'Function'.
		: `${a}_or_${b}`

const intersectParamOrReturn = <
	T extends Type.FuncParam<Type.MetaVariable> | Type.FuncReturn<Type.MetaVariable>
>(a: T | null, b: T | null): T | null => {
	// TODO - Ignoring the nil arg is wrong. Lua has optional arguments.
	if (a === null)
		return b
	else if (b === null)
		return a
	else
		return {
			Name: MergeParamOrReturnNames(a.Name, b.Name),
			Type: intersectTypes(a.Type, b.Type),
		} as T
}
// TODO - array lib zip this-that-these
const intersectParamsOrReturns = <
	T extends Type.FuncParam<Type.MetaVariable> | Type.FuncReturn<Type.MetaVariable>
>(as: Array<T>, bs: Array<T>): T[] => {
	const out: T[] = []
	for (let i=0; true; i++) {
		const pa = i >= as.length ? null : as[i]!
		const pb = i >= bs.length ? null : bs[i]!
		const p = intersectParamOrReturn(pa, pb)
		if (p === null) break
		else void out.push(p)
	}
	return out
}

/** Narrows 2 overlapping type definitions into a single definition. */
const intersectTypes = (a: Type.Unsolved, b: Type.Unsolved): Type.Unsolved => {
	// Reference equality here assumes types are interned.
	if (a === b)
		return a
	// At least one is a union
	else if (a._tag === "union" && b._tag !== "union")
		return narrowUnion(a, b)
	else if (a._tag !== "union" && b._tag === "union")
		return narrowUnion(b, a)
	else if (a._tag === "union" && b._tag === "union") {
		const inter = a.Members.intersection(b.Members)
		if (inter.size === 0) throw new Error("TODO narrow (intersection) - implement a 'never' type")
		else return Type.MkUnion(...inter)
	}
	// TODO - if only one is a function, return 'never'
	else if (a._tag === "function" && b._tag === "function") {
		const params = intersectParamsOrReturns(a.Params, b.Params)
		const returns = intersectParamsOrReturns(a.Returns, b.Returns)
		return Type.MkFunc(params, returns, a.HasVararg || b.HasVararg)
	}
	else
		// TODO tables - intersect fields. What about field order?
		throw new Error("TODO disjoint concrete types. Implement a 'never' type.")
}

const sequence = (...steps: State<Solve.Solutions, void>[]): State<Solve.Solutions, void> =>
	State.Map(State.TraverseArray(steps, x => x), () => undefined)

/** Makes `sub <: sup` true. */
export const Constrain = (sub: Type.Unsolved, sup: Type.Unsolved): State<Solve.Solutions, void> =>
	sup._tag === "meta" ? widen(sup, sub) : narrow(sub, sup)

/** `left` can also hold `right`. */
const widen = (left: Type.MetaVariable, right: Type.Unsolved): State<Solve.Solutions, void> => {
	if (right._tag === "union")
		return sequence(...right.Members.values().map(x => widen(left, x)))
	else if (right._tag === "meta")
		return State.Bind(
			Solve.Lookup(left.Id),
			l => State.Bind(
				Solve.Lookup(right.Id),
				r => r.Level > l.Level ? flow(right, left) : hold(left, right)
			)
		)
	else
		return hold(left, right)
}

/** `type` and everything it holds must be `needs`. */
const narrow = (type: Type.Unsolved, needs: Type.Unsolved): State<Solve.Solutions, void> => {
	if (needs._tag === "meta")
		throw new Error("Unexpected metavariable constraint")
	else if (type._tag === "union")
		return sequence(...type.Members.values().map(x => narrow(x, needs)))
	else if (type._tag === "meta")
		return State.Bind(Solve.Lookup(type.Id), x => {
			const old = Option.Default(x.Needs, null)
			const narrowed = old === null ? needs : intersectTypes(old, needs)
			return narrowed === old
				? sequence()
				: sequence(
					Solve.Update(type.Id, { Needs: Option.Some(narrowed) }),
					...x.Holds.values().map(held => narrow(held, narrowed)),
				)
		})
	else {
		const error = typecheck(type, needs)
		if (Option.IsSome(error)) console.error("Type error", error.value)
		return sequence()
	}
}

const hold = (left: Type.MetaVariable, right: Type.UnsolvedSingle): State<Solve.Solutions, void> =>
	State.Bind(
		Solve.Lookup(left.Id),
		l => left === right || l.Holds.has(right)
			? sequence()
			: sequence(
				Solve.Update(left.Id, { Holds: Set.Append(l.Holds, right) }),
				...l.FlowsInto.values().map(outer => widen(outer, right)),
				Option.Match(l.Needs, {
					onNone: () => sequence(),
					onSome: needs => narrow(right, needs),
				}),
			),
	)

const flow = (inner: Type.MetaVariable, outer: Type.MetaVariable): State<Solve.Solutions, void> =>
	State.Bind(Solve.Lookup(inner.Id), x => x.FlowsInto.has(outer)
		? sequence()
		: sequence(
			Solve.Update(inner.Id, { FlowsInto: Set.Append(x.FlowsInto, outer) }),
			...x.Holds.values().map(held => widen(outer, held)),
		))

// TODO - DELETE THIS FUNCTION.
// A superior approach is to introduce a never/void type.
// for all A: never = Union(A, never)
//
// ex. Unify(5, Number) is okay, but
// Unify(String, Number) is clearly a type error.
const typecheck = (a: Exclude<Type.Unsolved, Type.MetaVariable>, b: Exclude<Type.Unsolved, Type.MetaVariable>): Option<string> => {
	if (a._tag === "literal" && b._tag === "literal")
		return a.Value === b.Value ? Option.None() : Option.Some(`${a.Value} <> ${b.Value}`)
	else if (a._tag !== "literal" && b._tag !== "literal")
		// Probably lots more we could check here, ex. union intersection.
		return Option.None()
	else {
		const [lit, other] = a._tag === "literal" ? [a, b] : [b as Type.Literal, a]
		if (other._tag === "union") {
			const okay = other.Members.values()
				// I don't know what edge case would result in Unify(literal, Union(...metavars))
				.filter(x => x._tag !== "meta")
				.map(other => typecheck(lit, other))
				.find(Option.IsNone)
			return okay ?? Option.Some(`${lit.Value}: ${lit.BaseType} Not in [${[...other.Members.values().map(x => x._tag)].join(", ")}]`)
		}
		else
			return lit.BaseType === other._tag ? Option.None() : Option.Some(`${lit.Value}: ${lit.BaseType} <> ${other._tag}`)
	}
}
