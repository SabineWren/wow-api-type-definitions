import { Pipe } from "purity-seal"
import { Intern } from "./Intern.pure.ts"
import { Array, Set } from "../Lib/pure.ts"

declare const boundVariableSymbol: unique symbol
export type BvIndex = number & { readonly [boundVariableSymbol]: true }

declare const metaVariableSymbol: unique symbol
export type MvId = number & { readonly [metaVariableSymbol]: true }

/** This represents a parametric generic, aka universal quantifier over a type.
 * The index represents how many times the type signature is instantiated.
 * @example
 * for all 'A. 'A -> 'A
 * let Id = fn a => a
*/
export type BoundVariable = Readonly<{ _tag: "bound", Index: BvIndex }>

// We may encounter variables without knowing all relevant constraints, so
// create placeholder meta-variable types, and zonk them after unification.
// This represents an existential "there exists a type" that we can solve for.
// If we cannot solve it, then it must be 'unknown'.
// https://youtu.be/-TJGhGa04F8
export type MetaVariable = Readonly<{ _tag: "meta", Id: MvId }>

export type TableField<MV> = Readonly<{ Name: string, Type: TypeTerm<MV> }>

export type FuncParam<MV> = Readonly<{ Name: string, Type: TypeTerm<MV> }>
export type FuncReturn<MV> = Readonly<{ Name?: string | undefined, Type: TypeTerm<MV> }>

export type Nil = Readonly<{ _tag: "nil" }>
export type True = Readonly<{ _tag: "true" }>
export type False = Readonly<{ _tag: "false" }>
export type Unknown = Readonly<{ _tag: "unknown" }>
export type ClassType = Readonly<{ _tag: "class", Name: string }>

export type Number = Readonly<{ _tag: "number" }>
export type String = Readonly<{ _tag: "string" }>
export type Literal = Readonly<{
	_tag: "literal"
	BaseType: Number["_tag"] | String["_tag"]
	Value: string
}>

/** LuaLS resolves all function unions to `function` (of any type).
  * We can do better, although it's not clear how to intersect conflicting param names.
  * Functions are contravariant in their params, so an 'any' function is just `(...never) => any`
  * varargs in Lua already accept whatever, so we don't even need the 'never' part.
*/
export type Function<MV> = Readonly<{
	_tag: "function"
	HasVararg: boolean
	Params: Array<FuncParam<MV>>
	Returns: Array<FuncReturn<MV>>
}>

// This allows tables that mix key-value pairs and auto-indexed array elements.
export type Table<MV> = Readonly<{
	_tag: "table"
	/** Keep these sorted for deterministic serialization. */
	Fields: Array<TableField<MV>>
	ArrayElement?: TypeTerm<MV>
}>

/** Serializable types. */
type flat<MV> =
	| BoundVariable
	| ClassType
	| False
	| Literal
	| MV
	| Nil
	| Number
	| String
	| True
	| Unknown
/** Can be the contents of a union. Recursively serializable. */
type single<MV> =
	| flat<MV>
	| Function<MV>
	| Table<MV>

type union<MV> = Readonly<{
	_tag: "union"
	Members: ReadonlySet<single<MV>>
}>

export type UnsolvedFlat = flat<MetaVariable>
export type UnsolvedSingle = single<MetaVariable>
export type UnsolvedUnion = union<MetaVariable>

export type TypeTerm<MV> = single<MV> | union<MV>
export type Unsolved = TypeTerm<MetaVariable>
export type SolvedSingle = single<never>
export type Solved = TypeTerm<never>

// ************ Constructors ************
export const MkBound = (index: number): BoundVariable =>
	Intern({ _tag: "bound", Index: index as BvIndex })

export const MkMeta = (id: number): MetaVariable =>
	Intern({ _tag: "meta", Id: id as MvId })

export const Nil: Nil = Intern({ _tag: "nil" })
export const True: True = Intern({ _tag: "true" })
export const False: False = Intern({ _tag: "false" })
export const Number: Number = Intern({ _tag: "number" })
export const String: String = Intern({ _tag: "string" })
export const Unknown: Unknown = Intern({ _tag: "unknown" })

export const MkLiteral = (
	baseType: typeof Number._tag | typeof String._tag,
	value: string,
): Literal =>
	Intern({ _tag: "literal", BaseType: baseType, Value: value })

export const MkTable = <MV extends never | MetaVariable>(
	fields: Array<TableField<MV>>,
	arrayElement?: TypeTerm<MV>,
): TypeTerm<MV> =>
	Intern(
		arrayElement !== undefined
			? { _tag: "table", Fields: fields, ArrayElement: arrayElement }
			: { _tag: "table", Fields: fields }
	)

export const MkFunc = <MV extends never | MetaVariable>(
	params: Array<FuncParam<MV>>,
	returns: Array<FuncReturn<MV>>,
	hasVararg: boolean,
): Function<MV> =>
	Intern({ _tag: "function", HasVararg: hasVararg, Params: params, Returns: returns })

export const MkClass = (name: string): Unsolved =>
	Intern({ _tag: "class", Name: name })

export const MkUnion = <MV extends never | MetaVariable>(...types: Array<TypeTerm<MV>>): TypeTerm<MV> => {
	// Reference equality is okay because members are interned
	const union = Set.Empty_Mut<single<MV>>()
	for (const t of types) {
		if (t._tag === "union")
			for (const m of t.Members)
				union.add(m)
		else
			union.add(t)
	}

	if (union.size === 0)
		throw new Error("Empty union invalid")

	if (union.has(Unknown))
		return Unknown
	else if (union.size === 1)
		return union.values().next().value!
	else
		return Intern({ _tag: "union", Members: union })
}
export const Boolean: Solved = MkUnion<never>(True, False)

// ************ Functor ************
export const Map = <
	A extends never | MetaVariable,
	B extends never | MetaVariable,
>(t: TypeTerm<A>, f: (a: A) => B): TypeTerm<B> =>
	// This is a bit surprising, but valid for current constraints.
	// It's not unique - `map = bind` for Identity and Proxy in Haskell.
	Bind(t, f)

// ************ Monad ************
export const Bind = <
	A extends never | MetaVariable,
	B extends never | MetaVariable,
>(t: TypeTerm<A>, f: (a: A) => TypeTerm<B>): TypeTerm<B> => {
	switch (t._tag) {
	case "meta":
		return f(t)
	case "table":
		return MkTable(
			t.Fields.map(x => ({ Name: x.Name, Type: Bind(x.Type, f) })),
			t.ArrayElement === undefined ? undefined : Bind(t.ArrayElement, f),
		)
	case "function":
		return MkFunc(
			t.Params.map(p => ({ Name: p.Name, Type: Bind(p.Type, f) })),
			t.Returns.map(r => ({ Name: r.Name, Type: Bind(r.Type, f) })),
			t.HasVararg,
		)
	case "union":
		return MkUnion(...t.Members.values().map(m => Bind(m, f)))
	default:
		return t
	}
}

/** Every distinct metavariable in a type, in the order they appear. */
export const GetMetaVariables = (t: Unsolved): Array<MetaVariable> =>
	Array.Distinct(to_array_rec(t))

const to_array_rec = (t: Unsolved): Array<MetaVariable> => {
	switch (t._tag) {
	case "meta":
		return [t]
	case "table":
		return [
			...t.Fields.flatMap(f => to_array_rec(f.Type)),
			...(t.ArrayElement !== undefined ? to_array_rec(t.ArrayElement) : []),
		]
	case "function":
		return [...t.Params, ...t.Returns].flatMap(x => to_array_rec(x.Type))
	case "union":
		return [...t.Members].flatMap(to_array_rec)
	default:
		return []
	}
}
