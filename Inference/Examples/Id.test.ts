import { type GlobalVarUnsolved } from "../Infer.pure.ts"
import * as Infer from "../Infer.pure.ts"
import { type Call, Constraint } from "../Collect.type.ts"
import * as Collect from "../Collect.type.ts"
import * as Solve from "../Solve.type.ts"
import * as AST from "../Tree/AST.nodejs.ts"
import { describe, it } from "node:test"
import { expect } from "expect"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { Array, Flow, Option, Pipe, Result } from "purity-seal"
import { AnnotateFiles } from "../Annotate.pure.ts"

const toFilepath = (filename: string) => new URL(filename, import.meta.url)
const read = (filename: string) => readFileSync(toFilepath(filename), "utf-8")

// ************ Collect ************
// function F(a)// F: ?0, a: ?1
// 	local get = function() return a end// get: ?2
// 	// assign: ?2 can hold () -> ?1, enclosing [?1]
// 	local id = function(b) return b end// id: ?3, b: ?4
// 	// assign: ?3 can hold (?4) -> ?4, enclosing []
// 	local x = get()// x: ?5
// 	// call: ?2(), result ?6
// 	// assign: ?5 can hold ?6
// 	local y = id(x)// y: ?7
// 	// call: ?3(?5), result ?8
// 	// assign: ?7 can hold ?8
// 	return y
// end
// // assign: ?0 can hold (?1) -> ?7, enclosing []

// ************ Solve ************
// assign: ?2 can hold () -> ?1
// assign: ?3 can hold (?4) -> ?4
// call: ?2(), result ?6
//    Instantiate () -> ?1: ?1 is enclosing, so nothing is copied
//    assign: ?6 can hold ?1
// assign: ?5 can hold ?6
// call: ?3(?5), result ?8
//    Instantiate (?4) -> ?4: ?4 isn't enclosing, so it's copied: (?9) -> ?9
//    assign: ?9 can hold ?5
//    assign: ?8 can hold ?9
// assign: ?7 can hold ?8
// assign: ?0 can hold (?1) -> ?7

// Dict<MetaVariable, Solution>
// Solved = {
// 	["?0"] = "(?1) -> ?7",
// 	["?1"] = "Unsolved",
// 	["?2"] = "() -> ?1",
// 	["?3"] = "(?4) -> ?4",
// 	["?4"] = "Unsolved",
// 	["?5"] = "?6",
// 	["?6"] = "?1",
// 	["?7"] = "?8",
// 	["?8"] = "?9",
// 	["?9"] = "?5",
// }

// ************ Generalize ************
// F
//    Apply solutions: (?1) -> ?1
//    Create mapping:  { ?1: A }

// ************ Zonk ************
// F
//    Apply solutions: (?1) -> ?1
//    Apply mapping:   (A) -> A
