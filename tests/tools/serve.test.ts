import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { serve_port, serve_start } from "../../tools/serve.ts";

type t_ask = { path: string; host?: string; method?: string };

function status_of(port: number, ask: t_ask): Promise<number>
{
	return new Promise((resolve, reject) =>
	{
		const host = ask.host ?? `127.0.0.1:${port}`;

		request({
			port, host: "127.0.0.1", path: ask.path, method: ask.method,
			headers: { host },
		}, (res) =>
		{
			res.resume();
			resolve(res.statusCode ?? 0);
		}).on("error", reject).end();
	});
}

test("TS-11 only our own name, only GET, only the page's files", async (t) =>
{
	const dir = mkdtempSync(join(tmpdir(), "w-oditor-serve-"));

	writeFileSync(join(dir, "index.html"), "hi");
	const server = await serve_start(dir, 0);
	const port = serve_port(server);

	t.after(() =>
	{
		server.close();
		rmSync(dir, { recursive: true });
	});
	assert.equal(await status_of(port, { path: "/" }), 200);
	assert.equal(await status_of(port, { path: "/", host: "evil.test" }), 403);
	assert.equal(await status_of(port, { path: "/", method: "POST" }), 403);
	assert.equal(await status_of(port, { path: "/../package.json" }), 404);
	/* a file the build made after the server started */
	assert.equal(await status_of(port, { path: "/new_worker.js" }), 404);
	writeFileSync(join(dir, "new_worker.js"), "");
	assert.equal(await status_of(port, { path: "/new_worker.js" }), 200);
});
