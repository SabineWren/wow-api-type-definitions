import * as Type from "./Tree/Type.type.ts"
import { type Array, State } from "./Lib/pure.ts"

// ************ Constraints ************
// TODO - move constraints to submodule

/** Subtype flows into Supertype. `<:` means "subtype of"
* @example
// local x = 5 -- 5 <: x      -- x is Sup: add 5 to Holds      (Widen)
// x + 1       -- x <: number -- x is Sub: add number to Needs (Narrow)
// Subtyping is transitive, so every element in Holds <: Needs
// Holds <: x <: Needs
//    5  <: x <: number
*/
export type Subtype = Readonly<{
	_tag: "subtype"
	Sub: Type.Unsolved
	Sup: Type.Unsolved
}>
/** ex. `f(1)`. Result is what the call returns. */
export type Call = Readonly<{
	_tag: "call"
	Callee: Type.Unsolved
	Args: Array<Type.Unsolved>
	Result: Type.MetaVariable
}>
type logical = Readonly<{
	Left: Type.Unsolved
	Right: Type.Unsolved
	Result: Type.MetaVariable
}>
export type And = logical & { readonly _tag: "and" }
export type Or = logical & { readonly _tag: "or" }
export type Constraint = And | Call | Or | Subtype

const addConstraint = (constraint: Constraint): State<Collected, void> =>
	State.Modify(ctx => ({
		Constraints: seqAppend(ctx.Constraints, constraint),
		Globals: ctx.Globals,
		Variables: ctx.Variables,
	}))
const logical = (tag: "and" | "or") => (left: Type.Unsolved, right: Type.Unsolved, mv: Type.MetaVariable): State<Collected, void> =>
	addConstraint({ _tag: tag, Left: left, Right: right, Result: mv })
const And = logical("and")
const Call = (callee: Type.Unsolved, argTypes: Array<Type.Unsolved>, mv: Type.MetaVariable): State<Collected, void> =>
	addConstraint({ _tag: "call", Callee: callee, Args: argTypes, Result: mv })
const Or = logical("or")
const Subtype = (sub: Type.Unsolved, sup: Type.Unsolved): State<Collected, void> =>
	addConstraint({ _tag: "subtype", Sub: sub, Sup: sup })

export const Constraint = { And, Call, Or, Subtype }

// ************ Variables ************
export type Origin = "call" | "global" | "local" | "parameter"

/** In contrast to metavariables not found in source code. */
export type SourceCodeMetaVariable = Readonly<{
	Origin: Origin
	/** Depth of function scope. */
	Level: number
}>

export type Collected = Readonly<{
	// Order shouldn't matter because union and intersection commute.
	// We don't intern these, so there isn't a clearly better collection type.
	Constraints: Array<Constraint>
	Globals: globalThis.ReadonlyMap<string, Type.MetaVariable>
	/** TODO - Use a brand - Keyed by metavariable Id. */
	Variables: globalThis.ReadonlyMap<number, SourceCodeMetaVariable>
}>
export const Empty: Collected = {
	Constraints: [],
	Globals: new globalThis.Map(),
	Variables: new globalThis.Map(),
}

// Signpost - Duplicate code between Collect and Solve
export const FreshMeta = (
	origin: Origin,
	level: number,
): State<Collected, Type.MetaVariable> => ctx => {
	const entry: SourceCodeMetaVariable = { Origin: origin, Level: level }
	// Variables are never removed, so size is always a unique ID.
	const id = ctx.Variables.size
	const next: Collected = {
		Constraints: ctx.Constraints,
		Globals: ctx.Globals,
		// TODO Dict.Set
		Variables: new globalThis.Map([...ctx.Variables, [id, entry]]),
	}
	return [Type.MkMeta(id), next]
}

const declareGlobal = (ctx: Collected, name: string, mv: Type.MetaVariable): Collected => ({
	Constraints: ctx.Constraints,
	Globals: new globalThis.Map([...ctx.Globals, [name, mv]]),// TODO Dict.Set
	Variables: ctx.Variables,
})

/** Get or Init a global's metavariable. */
export const Global = (name: string): State<Collected, Type.MetaVariable> => ctx0 => {
	const found = ctx0.Globals.get(name)
	if (found !== undefined)
		return [found, ctx0]
	else {
		const [mv, ctx1] = FreshMeta("global", 0)(ctx0)
		return [mv, declareGlobal(ctx1, name, mv)]
	}
}

// TODO - Put a better append in Lib and use it instead.
const seqAppend = <A>(as: Iterable<A>, a: A): Array.NonEmpty<A> =>
	[...as, a] as A[] as unknown as Array.NonEmpty<A>
