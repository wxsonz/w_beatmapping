// Import rules (SHAPE-3): folders meet only through their index.ts, and the
// layers stay apart (pure core, browser, tools).
import { existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { ROOT, folder_of, read_text } from "./check_core.ts";
import type { t_finding } from "./check_core.ts";

/* the page's wiring file has no index.ts: only its own test may import it */
const WIRING_TESTS: Record<string, string> =
{
	"ui/main": "ui/main.ts",
};
const IMPORT_RE = /(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g;

/* every relative or node: import of a file, with its line number */
function imports_of(code: string): { spec: string; line: number }[]
{
	const out: { spec: string; line: number }[] = [];

	code.split("\n").forEach((text, i) =>
	{
		if (/^\s*(\/\/|\*|\/\*)/.test(text))
			return;
		const found = text.matchAll(IMPORT_RE);

		for (const m of found)
			out.push({ spec: m[1], line: i + 1 });
	});
	return out;
}

/* the folder dir of a path: core/tempo, ui/track, shared, tests */
function top_of(path: string): string
{
	const p = path.split("/");

	if (p[0] === "tests")
		return "tests";
	if (["core", "ui"].includes(p[0]))
		return p.length <= 2 ? p[0] : `${p[0]}/${p[1]}`;
	return p[0];
}

function is_pure(folder: string): boolean
{
	return folder.startsWith("core") || folder === "shared";
}

function layer_problem(own: string, there: string): string
{
	if (own.startsWith("ui") && there === "tools")
		return "ui imports tools";
	if (is_pure(own) && !is_pure(there))
		return `${own} (pure) imports ${there}`;
	if (own === "shared" && there !== "shared")
		return "shared imports another folder";
	return "";
}

export function cross_check(file: string, code = read_text(file)): t_finding[]
{
	const out: t_finding[] = [];
	const own = top_of(file);
	const in_tests = file.startsWith("tests/");
	const add = (line: number, text: string): void =>
	{
		out.push({ rule: "SHAPE-3 no_cross", file, line, text });
	};

	for (const { spec, line } of imports_of(code))
	{
		/* 1. packages and node: modules stay out of the page and the core */
		if (!spec.startsWith("."))
		{
			if (own.startsWith("ui") || is_pure(own))
				add(line, `${spec} in a browser or pure folder`);
			continue;
		}
		/* 2. relative imports */
		const joined = normalize(join(dirname(file), spec));
		const target = joined.split("\\").join("/");
		const there = top_of(target);
		const tested = folder_of(file).split("/").slice(0, 2).join("/");

		if (there === own || !existsSync(join(ROOT, target)))
			continue;
		if (in_tests && (there === tested || there === "tools"))
			continue;
		if (WIRING_TESTS[tested] === target)
			continue;
		if (!target.endsWith("/index.ts"))
			add(line, `imports ${target}: only a folder's index.ts is public`);
		const problem = in_tests ? "" : layer_problem(own, there);

		if (problem)
			add(line, problem);
	}
	return out;
}
