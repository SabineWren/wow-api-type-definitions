import { existsSync, readdirSync, readFileSync } from "node:fs"
import * as Path from "node:path"

export const StripComments = (source: string): string => source
	.split("\n")
	.filter(line => !(line.startsWith("-- ") || line === "--"))
	.join("\n")
