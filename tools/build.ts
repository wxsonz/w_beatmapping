// The page into dist/: two bundles, the look (its fonts inside) and index.html.
// dist/ is all a static host needs, and every path in it is relative, so it
// works in any folder.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";

const ROOT = join(import.meta.dirname, "..");

export async function build_page(out_dir: string): Promise<void>
{
	/* 1. an empty folder, then the bundles and the page */
	rmSync(out_dir, { recursive: true, force: true });
	mkdirSync(out_dir, { recursive: true });
	await build({
		absWorkingDir: ROOT,
		entryPoints: {
			main: "ui/main.ts",
			song_worker: "ui/song_worker/worker_entry.ts",
			theme: "ui/theme.css",
		},
		loader: { ".woff2": "dataurl", ".svg": "dataurl" },
		outdir: out_dir, bundle: true, format: "iife", target: "es2022",
		minify: true, sourcemap: true, logLevel: "warning",
	});
	/* 2. hosts let a browser keep each file for a while: a page asks for its
	 * parts by what is in them, so an old one is never mixed with it */
	const hash = createHash("sha256");

	for (const name of ["main.js", "song_worker.js", "theme.css"])
		hash.update(readFileSync(join(out_dir, name)));
	const version = hash.digest("hex").slice(0, 12);

	writeFileSync(join(out_dir, "index.html"),
		readFileSync(join(ROOT, "ui/index.html"), "utf8")
			.replace(/"(theme\.css|main\.js)"/g, `"$1?v=${version}"`));
}

if (import.meta.main)
{
	await build_page(join(ROOT, "dist"));
	console.log("== build: dist/");
}
