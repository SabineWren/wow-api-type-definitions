import type * as N from "./Tree/AST.type.ts"
import type * as Type from "./Tree/Type.type.ts"
import { Generalize } from "./Generalize.pure.ts"
import * as Infer from "./Infer.pure.ts"
import { Empty } from "./MetaContext.pure.ts"
import { Zonk } from "./Zonk.pure.ts"
import { State } from "./Lib/State/pure.ts"
import { Array, Option, Pipe } from "purity-seal"

const id = <A>(a: A): A => a
const bracket = (a: string): string => "(" + a + ")"
const is_All_Caps = (name: string): boolean => /^[A-Z][A-Z_0-9]*$/.test(name)

/**
* - Read all files
* - Infer = Collect >> Solve >> Generalize >> Zonk
* - Write all annotations.
*/
export const AnnotateFiles = (files: Array<Array<N.Node>>): Option<string>[] => {
	const [globalsPerFile, ctx] = Pipe(
		State.Bind(
			State.TraverseArray(files, Infer.Collect_File),
			globals => State.Map(Infer.Solve_Constraints, () => globals),
		),
		a => State.Run(a, Empty),
	)
	return Pipe(
		globalsPerFile,
		Array.Map(Array.Map((g: Infer.GlobalVarUnsolved): Infer.GlobalVarSolved => ({
			Name: g.Name,
			Type: Zonk(g.Type, ctx, Generalize(g, ctx)),
		}))),
		Array.Map((globals): Option<string> => globals.length === 0
			? Option.None()
			: Option.Some("---@meta\n\n" + globals.map(annotateGlobal).join("\n\n") + "\n"),
		),
	)
}

const annotateGlobal = (g: Infer.GlobalVarSolved): string =>
	g.Type._tag === "function"
		? annotateFunction(g.Name, g.Type)
		: annotateAssignment(g.Name, g.Type)

const annotateFunction = (name: string, type: Type.Function<never>): string => {
	const params = type.Params.map(p => `---@param ${p.Name} ${annotateType(p.Type)}`)
	const returns = type.Returns.length === 0
		? "---@return nil"
		: Pipe(
			type.Returns.map(r => `---@return ${annotateType(r.Type)}${r.Name !== undefined ? ` ${r.Name}` : ""}`),
			xs => type.Returns.some(r => r.Type._tag !== "nil")
				? [...xs, "---@nodiscard"]
				: xs,
		)
	const header = Pipe(
		type.Params.map(p => p.Name),
		xs => type.HasVararg ? [...xs, "..."] : xs,
		xs => `function ${name}(${xs.join(", ")}) end`,
	)
	const generics = collectGenerics(type)
	const genericLine = generics.length > 0 ? [`---@generic ${generics.join(", ")}`] : []
	return [...genericLine, ...params, ...returns, header].join("\n")
}

/** We make some assumptions here:
* - All literals are SCREAMING_SNAKE_CASE
* - An empty table can never be a literal
* - Every non-empty table has a statically known type.
*/
const annotateAssignment = (
	name: string,
	type: Exclude<Type.Solved, Type.Function<never>>,
): string =>
	is_All_Caps(name) && (
		type._tag === "literal"
		|| type._tag === "table" && type.Fields.length > 0
	)
		? `${name} = ${literalValue(type)}`
		: [
			`---@type ${annotateType(type)}`,
			`${name} = ${assignmentValue(type)}`,
		].join("\n")

const literalValue = (type: Type.Literal | Type.Table<never>): string => {
	switch (type._tag) {
	case "literal": return type.Value
	case "table": return annotateTableValue(type)
	}
}

const is_valid_identifier = (a: string): boolean =>
	/^[A-Za-z_][A-Za-z_0-9]*$/.test(a)
	&& !["true", "false", "nil"].includes(a)
const annotateFieldKey = (name: string): string =>
	is_valid_identifier(name) ? name : `[${name}]`

const annotateTableValue = (t: Type.Table<never>): string => Pipe(
	t.Fields.map(f => {
		const value = f.Type._tag === "table" && f.Type.Fields.length > 0
			? annotateTableValue(f.Type)
			: assignmentValue(f.Type)
		return `${annotateFieldKey(f.Name)} = ${value}`
	}),
	fields => `{ ${fields.join(", ")} }`,
)

/** Relaxed version of {@link annotateWrapFuncUnion} */
const annotateWrapFunc = (t: Type.Solved): string => Pipe(
	annotateType(t),
	t._tag === "function" ? bracket : id,
)

/** Function types and unions need parentheses when included in a list
* @example number | string[]
* @example (number | string)[]
* @example fun(): number[]
* @example (fun(): number)[]
* @example { f: (fun(): number), a: string }
* @example { f: (fun(): number, string) }
*/
const annotateWrapFuncUnion = (t: Type.Solved): string => Pipe(
	annotateType(t),
	(
		(t._tag === "union" && annotateMembers(t.Members).length > 1)
		||
		t._tag === "function"
	) ? bracket : id,
)

const annotateTableType = (t: Type.Table<never>): string => {
	if (t.Fields.length === 0 && t.ArrayElement !== undefined)
		return `${annotateWrapFuncUnion(t.ArrayElement)}[]`
	else {
		const fields = t.Fields
			.map(f => `${annotateFieldKey(f.Name)}: ${annotateWrapFunc(f.Type)}`)

		// `[integer]` is LuaLS's equivalent to TypeScript's `[key: number]`
		if (t.ArrayElement !== undefined) {
			void fields.push(`[integer]: ${annotateWrapFuncUnion(t.ArrayElement)}`)
		}

		return `{ ${fields.join(", ")} }`
	}
}

const assignmentValue = (type: Type.Solved): string => {
	switch(type._tag) {
	case "literal":
		return type.Value
	case "table":
		return "{ }"
	default:
		return "nil"
	}
}

// TODO - WIP
type orderable = Exclude<Type.Solved, Type.Literal | { _tag: "union" }>
// Could probably use an indexing function to avoid explicit numbers.
const unionOrder: Record<orderable["_tag"], number> = {
	"nil": 10,
	"unknown": 12,
	"bound": 15,
	"boolean": 20,
	"number": 30,
	"string": 40,
	"function": 50,
	"class": 60,
	"table": 65,
}
// TODO - we don't store unions in sorted order.
// This slows interning, and means we perform a redundant sort here.
// We can probably make a sorted-union type instead.
// TODO - This is a very imperative lexicographic sort.
// Should define an order using base type,
// with normalized literal values to break ties.
const cmpUnionMembers = (a: Type.SolvedSingle, b: Type.SolvedSingle) => {
	if (
		a._tag === "literal" && b._tag === "literal"
		&& a.BaseType == b.BaseType
	)
		return a.Value.localeCompare(b.Value, "en-us")
	else {
		const ta = a._tag === "literal" ? a.BaseType : a._tag
		const tb = b._tag === "literal" ? b.BaseType : b._tag
		return unionOrder[ta] - unionOrder[tb]
	}
}

const annotateMembers = (members: ReadonlySet<Type.SolvedSingle>): string[] => Pipe(
	[...members.values()].sort(cmpUnionMembers),
	xs => xs.map(annotateWrapFuncUnion),
	// Different literals can share a base type.
	xs => [...new Set(xs)],
)

const annotateType = (t: Type.Solved): string => {
	switch (t._tag) {
	// ************ Branch ************
	// TODO - Perhaps we should sort union members?
	case "union": return annotateMembers(t.Members).join(" | ")
	// ************ Leaf ************
	case "boolean": return "boolean"
	case "bound": return nameGeneric(t.Index)
	case "class": return t.Name
	case "function": {
		const params = Pipe(
			t.Params.map(p => `${p.Name}: ${annotateWrapFunc(p.Type)}`),
			xs => t.HasVararg ? [...xs, "..."] : xs,
		)
		const returns = Pipe(
			t.Returns.map(r => annotateWrapFunc(r.Type)),
			xs => xs.length > 0 ? `: ${xs.join(", ")}` : ""
		)
		return `fun(${params.join(", ")})${returns}`
	}
	case "literal": return t.BaseType
	case "nil": return "nil"
	case "number": return "number"
	case "string": return "string"
	case "table": return annotateTableType(t)
	case "unknown": return "unknown"
	}
}

const collectGenerics = (type: Type.Function<never>): string[] => {
	const seen = new globalThis.Set<number>()
	const order: number[] = []
	const walk = (t: Type.Solved): void => {
		switch (t._tag) {
		case "bound":
			if (!seen.has(t.Index)) {
				void seen.add(t.Index)
				void order.push(t.Index)
			}
			break
		case "union":
			t.Members.forEach(walk)
			break
		case "function":
			t.Params.forEach(p => walk(p.Type))
			t.Returns.forEach(r => walk(r.Type))
			break
		case "table":
			t.Fields.forEach(f => walk(f.Type))
			if (t.ArrayElement !== undefined) walk(t.ArrayElement)
			break
		default:
			break
		}
	}
	type.Params.forEach(p => walk(p.Type))
	type.Returns.forEach(r => walk(r.Type))
	return order.map(nameGeneric)
}

// Hack to map int to lower case ascii.
// This will break if index > 25.
// A better solution would be to make the alphabetic a numeric base 26.
const nameGeneric = (index: number): string =>
	// (mode === "lower" ? 97 : 65)
	String.fromCharCode(65 + index)
