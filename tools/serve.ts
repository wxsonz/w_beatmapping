// dist/ on 127.0.0.1, for working on the page. Not part of the app: a static
// host serves the same files. Closed to other pages (TS-11).
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";

const PORT = 8137;
/* by a file's ending: any file the build makes, also one made later */
const TYPES: Readonly<Record<string, string>> =
{
	".html": "text/html; charset=utf-8", ".css": "text/css",
	".js": "text/javascript", ".map": "application/json",
};

export function serve_port(server: Server): number
{
	return (server.address() as AddressInfo).port;
}

/* serves the files right in `dir` with an ending in TYPES, nothing else */
export function serve_start(dir: string, port: number): Promise<Server>
{
	/* 1. only our own name, only GET, only files of the build */
	const server = createServer((req, res) =>
	{
		const own = [`127.0.0.1:${serve_port(server)}`,
			`localhost:${serve_port(server)}`];
		const path = (req.url ?? "/").split("?")[0];
		const name = path === "/" ? "index.html" : path.slice(1);

		if (!own.includes(req.headers.host ?? "") || req.method !== "GET")
			res.writeHead(403).end();
		else if (!Object.hasOwn(TYPES, extname(name))
			|| !readdirSync(dir).includes(name))
			res.writeHead(name === "favicon.ico" ? 204 : 404).end();
		else
			res.writeHead(200, {
				"content-type": TYPES[extname(name)],
				"cache-control": "no-store",
			}).end(readFileSync(join(dir, name)));
	});

	/* 2. on this machine only */
	return new Promise((resolve, reject) =>
	{
		server.on("error", reject);
		server.listen(port, "127.0.0.1", () => resolve(server));
	});
}

if (import.meta.main)
{
	await serve_start(join(import.meta.dirname, "..", "dist"), PORT);
	console.log(`http://127.0.0.1:${PORT}/`);
}
