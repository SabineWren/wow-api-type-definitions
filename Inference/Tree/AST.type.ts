import { Array, S } from "../Lib/pure.ts"

export const BinaryOperator = S.Literal(
	"..",
	"<", "<=", "==", "~=", ">=", ">",
	"+", "-", "*", "/",
)
export const UnaryOperator = S.Literal("not", "-", "+", "++", "--")

export type BinaryOperator = typeof BinaryOperator.Type
export type UnaryOperator = typeof UnaryOperator.Type

// ************ Simple ************
export const BreakStatement = S.Struct({
	type: S.Literal("BreakStatement"),
})

// ************ Literals ************
export const BooleanLiteral = S.Struct({
	type: S.Literal("BooleanLiteral"),
	value: S.Boolean,
})

export const NilLiteral = S.Struct({
	type: S.Literal("NilLiteral")
})

export const NumericLiteral = S.Struct({
	type: S.Literal("NumericLiteral"),
	/** Stringified numeric value */
	raw: S.String,
	value: S.Number,
})

export const StringLiteral = S.Struct({
	type: S.Literal("StringLiteral"),
	value: S.NullOr(S.String),
	raw: S.String,
})

export const VarargLiteral = S.Struct({
	type: S.Literal("VarargLiteral"),
	value: S.Literal("..."),
	raw: S.Literal("..."),
})

export const Literal = S.Union(BooleanLiteral, NilLiteral, NumericLiteral, StringLiteral, VarargLiteral)
export type Literal = typeof Literal.Type
export type LiteralE = typeof Literal.Encoded

/** Variable reference */
const Identifier = S.Struct({
	type: S.Literal("Identifier"),
	name: S.String,
})

// ************ Branches ************

const _node = S.Suspend((): S.Schema<Node, NodeE> => Node)
const _fcb = S.Suspend((): S.Schema<FunctionCallBase, FunctionCallBaseE> => FunctionCallBase)
const _rhs = S.Suspend((): S.Schema<Rhs, RhsE> => Rhs)
const _tableField = S.Suspend((): S.Schema<TableField, TableFieldE> => TableField)

export const BinaryExpression = S.Struct({
	type: S.Literal("BinaryExpression"),
	operator: BinaryOperator,
	left: _node,
	right: _node,
})
export type BinaryExpression = { type: "BinaryExpression", operator: BinaryOperator, left: Node, right: Node }
type BinaryExpressionE = { type: "BinaryExpression", operator: BinaryOperator, left: NodeE, right: NodeE }

export const ForGenericStatement = S.Struct({
	type: S.Literal("ForGenericStatement"),
	variables: S.Array(Identifier),
	iterators: S.Array(_node),
	body: S.Array(_node),
})
export type ForGenericStatement = { type: "ForGenericStatement", variables: Array<typeof Identifier.Type>, iterators: Array<Node>, body: Array<Node> }
type ForGenericStatementE = { type: "ForGenericStatement", variables: Array<typeof Identifier.Encoded>, iterators: Array<NodeE>, body: Array<NodeE> }

export const ForNumericStatement = S.Struct({
	type: S.Literal("ForNumericStatement"),
	variable: Identifier,
	start: _node,
	end: _node,
	step: S.NullOr(_node),
	body: S.Array(_node),
})
export type ForNumericStatement = { type: "ForNumericStatement", variable: typeof Identifier.Type, start: Node, end: Node, step: Node | null, body: Array<Node> }
type ForNumericStatementE = { type: "ForNumericStatement", variable: typeof Identifier.Encoded, start: NodeE, end: NodeE, step: NodeE | null, body: Array<NodeE> }

// ************ Clauses ************
const IfClause = S.Struct({
	type: S.Literal("IfClause"),
	condition: _rhs,
	body: S.Array(_node),
})
// type IfClause = { type: "IfClause", condition: rhs, body: Array<Node> }
// type IfClauseE = { type: "IfClause", condition: rhsE, body: Array<NodeE> }

const ElseifClause = S.Struct({
	type: S.Literal("ElseifClause"),
	condition: _rhs,
	body: S.Array(_node),
})

const ElseClause = S.Struct({
	type: S.Literal("ElseClause"),
	body: S.Array(_node),
})

const clauses = S.Union(IfClause, ElseifClause, ElseClause)

// ************ Not clauses ************

export const CallExpression = S.Struct({
	type: S.Literal("CallExpression"),
	base: _fcb,
	arguments: S.Array(_rhs),
})
export type CallExpression = { type: "CallExpression", base: FunctionCallBase, arguments: Array<Rhs> }
export type CallExpressionE = { type: "CallExpression", base: FunctionCallBaseE, arguments: Array<RhsE> }

export const CallStatement = S.Struct({
	type: S.Literal("CallStatement"),
	expression: CallExpression,
})
export type CallStatement = { type: "CallStatement", expression: CallExpression }
export type CallStatementE = { type: "CallStatement", expression: CallExpressionE }

export const StringCallExpression = S.Struct({
	type: S.Literal("StringCallExpression"),
	base: _fcb,
	argument: StringLiteral,
})
export type StringCallExpression = { type: "StringCallExpression", base: FunctionCallBase, argument: typeof StringLiteral.Type }
export type StringCallExpressionE = { type: "StringCallExpression", base: FunctionCallBaseE, argument: typeof StringLiteral.Encoded }

export const FunctionDeclaration = S.Struct({
	type: S.Literal("FunctionDeclaration"),
	body: S.Array(_node),
	/** null if anonymous function */
	identifier: S.NullOr(Identifier),
	isLocal: S.Boolean,
	parameters: S.Array(S.Union(Identifier, VarargLiteral)),// Node[]??
})
export type FunctionDeclaration = { type: "FunctionDeclaration", body: Array<Node>, identifier: null | typeof Identifier.Type, isLocal: boolean, parameters: Array<typeof Identifier.Type | typeof VarargLiteral.Type> }
export type FunctionDeclarationE = { type: "FunctionDeclaration", body: Array<NodeE>, identifier: null | typeof Identifier.Encoded, isLocal: boolean, parameters: Array<typeof Identifier.Encoded | typeof VarargLiteral.Encoded> }

export const IfStatement = S.Struct({
	type: S.Literal("IfStatement"),
	clauses: S.Array(clauses),
})
export type IfStatement = { type:"IfStatement", clauses: Array<typeof clauses.Type> }
export type IfStatementE = { type:"IfStatement", clauses: Array<typeof clauses.Encoded> }

export const LogicalExpression = S.Struct({
	type: S.Literal("LogicalExpression"),
	operator: S.Literal("and", "or"),
	left: _node,
	right: _node,
})
export type LogicalExpression = { type: "LogicalExpression", operator: "and" | "or", left: Node, right: Node }
export type LogicalExpressionE = { type: "LogicalExpression", operator: "and" | "or", left: NodeE, right: NodeE }

/** ex. this.Foo, Bar:Baz */
export const MemberExpression = S.Struct({
	type: S.Literal("MemberExpression"),
	indexer: S.Literal(".", ":"),
	base: _rhs,
	identifier: Identifier,
})
export type MemberExpression = { type: "MemberExpression", indexer: "."|":", base: Rhs, identifier: typeof Identifier.Type }
export type MemberExpressionE = { type: "MemberExpression", indexer: "."|":", base: RhsE, identifier: typeof Identifier.Encoded }

export const IndexExpression = S.Struct({
	type: S.Literal("IndexExpression"),
	base: _rhs,// Seen: Identifier, IndexExpression, MemberExpression
	index: _node,
})
export type IndexExpression = { type: "IndexExpression", index: Node, base: Rhs }
export type IndexExpressionE = { type: "IndexExpression", index: NodeE, base: RhsE }

const _assignment = S.Struct({
	init: S.Array(_rhs),// Initializers for the variables
	// Identifier: a = 1
	// MemberExpression: this.a = 1
	// IndexExpression: Foo["Bar"] = 1
	variables: S.NonEmptyArray(S.Union(Identifier, IndexExpression, MemberExpression)),
})
type _assignment = { init: Array.Array<Rhs>, variables: Array.NonEmpty<typeof Identifier.Type | IndexExpression | MemberExpression> }
type _assignmentE = { init: Array.Array<RhsE>, variables: Array.NonEmpty<typeof Identifier.Encoded | IndexExpressionE | MemberExpressionE> }

export const Assignment_Global = S.Struct({
	..._assignment.fields,
	type: S.Literal("AssignmentStatement"),
})
export type Assignment_Global = { type: "AssignmentStatement" } & _assignment
export type Assignment_GlobalE = { type: "AssignmentStatement" } & _assignmentE

export const Assignment_Local = S.Struct({
	..._assignment.fields,
	type: S.Literal("LocalStatement"),
})
export type Assignment_Local = { type: "LocalStatement" } & _assignment
export type Assignment_LocalE = { type: "LocalStatement" } & _assignmentE

const RepeatStatement = S.Struct({
	type: S.Literal("RepeatStatement"),
	condition: _rhs,
	body: S.Array(_node),
})
export type RepeatStatement = { type: "RepeatStatement", condition: Rhs, body: Array<Node> }
export type RepeatStatementE = { type: "RepeatStatement", condition: RhsE, body: Array<NodeE> }

export const WhileStatement = S.Struct({
	type: S.Literal("WhileStatement"),
	condition: _rhs,
	body: S.Array(_node),
})
export type WhileStatement = { type: "WhileStatement", condition: Rhs, body: Array<Node> }
export type WhileStatementE = { type: "WhileStatement", condition: RhsE, body: Array<NodeE> }

export const UnaryExpression = S.Struct({
	type: S.Literal("UnaryExpression"),
	operator: UnaryOperator,
	argument: _rhs,
})
export type UnaryExpression = { type: "UnaryExpression", operator: typeof UnaryOperator.Type, argument: Rhs }
export type UnaryExpressionE = { type: "UnaryExpression", operator: typeof UnaryOperator.Encoded, argument: RhsE }

export const ReturnStatement = S.Struct({
	type: S.Literal("ReturnStatement"),
	arguments: S.Array(_rhs),
})
export type ReturnStatement = { type: "ReturnStatement", arguments: Array<Rhs> }
export type ReturnStatementE = { type: "ReturnStatement", arguments: Array<RhsE> }

export const TableConstructorExpression = S.Struct({
	type: S.Literal("TableConstructorExpression"),
	fields: S.Array(_tableField),
})
export type TableConstructorExpression = { type: "TableConstructorExpression", fields: Array<TableField> }
export type TableConstructorExpressionE = { type: "TableConstructorExpression", fields: Array<TableFieldE> }

export const TableValue = S.Struct({
	type: S.Literal("TableValue"),
	value: _node,
})
export type TableValue = { type: "TableValue", value: Node }
export type TableValueE = { type: "TableValue", value: NodeE }

export const TableKey = S.Struct({
	type: S.Literal("TableKey"),
	key: S.Union(Literal, UnaryExpression),
	value: S.Union(TableConstructorExpression, TableValue),
})
export type TableKey = { type: "TableKey", key: Literal | UnaryExpression, value: TableConstructorExpression | TableValue }
export type TableKeyE = { type: "TableKey", key: LiteralE | UnaryExpressionE, value: TableConstructorExpressionE | TableValueE }

export const TableKeyString = S.Struct({
	type: S.Literal("TableKeyString"),
	key: Identifier,
	value: _rhs,
})
export type TableKeyString = { type: "TableKeyString", key: typeof Identifier.Type, value: Rhs }
export type TableKeyStringE = { type: "TableKeyString", key: typeof Identifier.Encoded, value: RhsE }

export const FunctionCallBase = S.Union(
	CallExpression,// factory()()
	FunctionDeclaration,// (function() end)()
	Identifier,// f()
	IndexExpression,// obj["method"]()
	LogicalExpression,// (f or g)()
	MemberExpression,// obj.method()
	StringCallExpression,// f"hello"()
)
export type FunctionCallBase =
	| CallExpression
	| FunctionDeclaration
	| typeof Identifier.Type
	| IndexExpression
	| LogicalExpression
	| MemberExpression
	| StringCallExpression
export type FunctionCallBaseE =
	| CallExpressionE
	| FunctionDeclarationE
	| typeof Identifier.Encoded
	| IndexExpressionE
	| LogicalExpressionE
	| MemberExpressionE
	| StringCallExpressionE

export const Rhs = S.Union(
	// Function Calls
	...FunctionCallBase.members,
	// Literals
	BooleanLiteral, NilLiteral, NumericLiteral, StringLiteral, VarargLiteral,
	// Misc
	BinaryExpression,
	LogicalExpression,
	TableConstructorExpression,
	UnaryExpression,
)
export type Rhs =
	| FunctionCallBase
	| typeof BooleanLiteral.Type
	| typeof NilLiteral.Type
	| typeof NumericLiteral.Type
	| typeof StringLiteral.Type
	| typeof VarargLiteral.Type
	| BinaryExpression
	| LogicalExpression
	| TableConstructorExpression
	| UnaryExpression
export type RhsE =
	| FunctionCallBaseE
	| typeof BooleanLiteral.Encoded
	| typeof NilLiteral.Encoded
	| typeof NumericLiteral.Encoded
	| typeof StringLiteral.Encoded
	| typeof VarargLiteral.Encoded
	| BinaryExpressionE
	| LogicalExpressionE
	| TableConstructorExpressionE
	| UnaryExpressionE

const TableField = S.Union(TableKey, TableKeyString, TableValue)
type TableField =
	| TableKey
	| TableKeyString
	| TableValue
type TableFieldE =
	| TableKeyE
	| TableKeyStringE
	| TableValueE

// ************ Tree ************
export const Node = S.Union(
	// Leaves
	BinaryExpression,
	BooleanLiteral,
	BreakStatement,
	ForGenericStatement,
	ForNumericStatement,
	NilLiteral,
	NumericLiteral,
	StringLiteral,
	Identifier,
	VarargLiteral,
	// Branches
	Assignment_Global,
	Assignment_Local,
	CallStatement,
	CallExpression,
	StringCallExpression,
	FunctionDeclaration,
	IfStatement,
	IndexExpression,
	LogicalExpression,
	MemberExpression,
	RepeatStatement,
	WhileStatement,
	UnaryExpression,
	ReturnStatement,
	TableConstructorExpression,
	TableKey,
	TableKeyString,
	TableValue,
)
export const AST = S.Array(Node)

// Leaves use `typeof`, while recursive branches require `S.Suspend`
export type Node =
	| Rhs
	| typeof BreakStatement.Type
	| Assignment_Global
	| Assignment_Local
	| CallStatement
	| ForGenericStatement
	| ForNumericStatement
	| IfStatement
	| RepeatStatement
	| WhileStatement
	| ReturnStatement
	| TableKey
	| TableKeyString
	| TableValue

type NodeE =
	| RhsE
	| typeof BreakStatement.Encoded
	| Assignment_GlobalE
	| Assignment_LocalE
	| CallStatement
	| ForGenericStatementE
	| ForNumericStatementE
	| IfStatementE
	| RepeatStatementE
	| WhileStatementE
	| ReturnStatementE
	| TableKeyE
	| TableKeyStringE
	| TableValueE
