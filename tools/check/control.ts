// The checks' own check (PROOF-12): each one must fail on a planted case, and
// must have files to look at, or its "pass" on the real tree means nothing.
import { cross_check } from "./arch_cross.ts";
import { static_check, world_check } from "./arch_world.ts";
import { list_files } from "./check_core.ts";
import type { t_finding } from "./check_core.ts";
import { sizes_check } from "./sizes.ts";
import { style_check } from "./style.ts";

/* fewer code files than this: the walk is looking in the wrong place */
const FILES_FLOOR = 25;
const INNER = `import { x } from "../tempo/tempo_detect.ts";\n`;
const PLANTED: readonly (readonly [string, () => t_finding[]])[] = [
	["style", () => style_check("core/x.ts", [], "if (a) {\n}\n")],
	["world", () => world_check("core/x/x.ts", "const t = Date.now();\n")],
	["static", () => static_check("core/x/x.ts", "const seen = new Map();\n")],
	["cross", () => cross_check("core/peaks/x.ts", INNER)],
	["sizes", () => sizes_check("core/x.ts", "\n".repeat(900)).fails],
];

/* 1. every planted case is caught */
const blind = PLANTED.filter(([, run]) => run().length === 0);
const files = list_files(null).length;

for (const [name] of blind)
	console.log(`   ${name}: did not see its planted case`);
/* 2. there is something to check */
if (files < FILES_FLOOR)
	console.log(`   ${files} files found, at least ${FILES_FLOOR} expected`);
console.log(`== control: ${PLANTED.length} planted, ${files} files`);
process.exit(blind.length || files < FILES_FLOOR ? 1 : 0);
