import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { zip_crc, zip_read, zip_write } from "../../../core/zip/index.ts";

const text = (s: string): Uint8Array => new TextEncoder().encode(s);
const FILES = [{ name: "a.osu", bytes: text("hello ".repeat(50)) },
	{ name: "歌/曲.ogg", bytes: new Uint8Array([1, 2, 3]) },
	{ name: "none", bytes: new Uint8Array() }];

test("B1 B2 what goes in comes out", async () =>
{
	assert.equal(zip_crc(text("123456789")), 0xcbf43926);
	const zip = zip_write(FILES);

	assert.deepEqual((await zip_read(zip))!.map((f) =>
		[f.name, [...f.bytes]]), FILES.map((f) => [f.name, [...f.bytes]]));
	assert.deepEqual(zip_write(FILES), zip);
});

test("B2 a packed one", async () =>
{
	/* one file, written plain, then its bytes swapped for packed ones */
	const packed = deflateRawSync(FILES[0].bytes);
	const zip = zip_write([{ name: "a.osu", bytes: packed }]);
	const v = new DataView(zip.buffer);

	v.setUint16(8, 8, true);
	v.setUint16(30 + 5 + packed.length + 10, 8, true);
	assert.deepEqual([...(await zip_read(zip))![0].bytes],
		[...FILES[0].bytes]);
});

test("B3 broken ones", async () =>
{
	assert.equal(await zip_read(text("no archive at all, but long enough")),
		null);
	assert.equal(await zip_read(new Uint8Array(3)), null);
	const cut = zip_write(FILES);

	new DataView(cut.buffer).setUint32(cut.length - 6, 9e6, true);
	assert.equal(await zip_read(cut), null);
});
