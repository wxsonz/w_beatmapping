// The built page: its parts are asked for by what is in them, so a browser that
// kept an old one never mixes it with a new page.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { build_page } from "../../tools/build.ts";

test("the page names one version of all its parts", async () =>
{
	const dir = mkdtempSync(join(tmpdir(), "w-oditor-build-"));
	const seen: string[][] = [];

	try
	{
		for (let i = 0; i < 2; i++)
		{
			await build_page(dir);
			const page = readFileSync(join(dir, "index.html"), "utf8");

			seen.push([...page.matchAll(/"(?:theme\.css|main\.js)([^"]*)"/g)]
				.map((m) => m[1]));
		}
	}
	finally
	{
		rmSync(dir, { recursive: true, force: true });
	}
	assert.equal(seen[0].length, 2);
	assert.match(seen[0][0], /^\?v=[0-9a-f]{12}$/);
	assert.equal(seen[0][0], seen[0][1]);
	assert.deepEqual(seen[0], seen[1]);
});
