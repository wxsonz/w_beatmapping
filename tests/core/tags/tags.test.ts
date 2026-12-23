import assert from "node:assert/strict";
import { test } from "node:test";
import { tags_read } from "../../../core/tags/index.ts";

const utf8 = (text: string): number[] => [...new TextEncoder().encode(text)];
const be = (n: number, long: number, bits = 8): number[] =>
	Array.from({ length: long }, (_, i) =>
		Math.floor(n / 2 ** (bits * (long - 1 - i))) % 2 ** bits);
const le = (n: number): number[] => be(n, 4).reverse();

function id3(version: 2 | 3 | 4, frames: readonly [string, number[]][])
	: Uint8Array
{
	const long = version === 2 ? 3 : 4, bits = version === 4 ? 7 : 8;
	const body = frames.flatMap(([id, data]) => [...utf8(id),
		...be(data.length, long, bits), ...version === 2 ? [] : [0, 0],
		...data]);

	return new Uint8Array([...utf8("ID3"), version, 0, 0,
		...be(body.length + 9, 4, 7), ...body, ...be(0, 9)]);
}

function comments(lines: readonly string[]): number[]
{
	return [...le(3), ...utf8("me!"), ...le(lines.length),
		...lines.flatMap((line) =>
			[...le(utf8(line).length), ...utf8(line)])];
}

/* pages of at most `most` bytes */
function ogg(data: readonly number[], most: number): Uint8Array
{
	const out: number[] = [];

	for (let i = 0; i < data.length; i += most)
	{
		const part = data.slice(i, i + most);

		out.push(...utf8("OggS"), ...be(0, 22), 1, part.length, ...part);
	}
	return new Uint8Array(out);
}

const LINES = ["ALBUM=x", "title=夢 = dream", "ARTIST=A", "Artist=B"];
const WANT = { title: "夢 = dream", artist: "A, B" };

test("B1 ID3 of every version and encoding", () =>
{
	const utf16 = [1, 0xff, 0xfe, 0x22, 0x59, 0, 0];

	assert.deepEqual(tags_read(id3(3, [["TALB", [0, 65]], ["TIT2", utf16],
		["TPE1", [0, 0xe9, 0]]])), { title: "夢", artist: "é" });
	assert.deepEqual(tags_read(id3(4, [["APIC", be(0, 300)],
		["TPE1", [3, ...utf8("é")]]])), { title: "", artist: "é" });
	assert.deepEqual(tags_read(id3(2, [["TT2", [0, 65]], ["TP1", [0, 66]]])),
		{ title: "A", artist: "B" });
});

test("B1 B2 the comments of FLAC, Vorbis and Opus", () =>
{
	const flac = [...utf8("fLaC"), 0, ...be(2, 3), 9, 9, 0x84,
		...be(comments(LINES).length, 3), ...comments(LINES)];

	assert.deepEqual(tags_read(new Uint8Array(flac)), WANT);
	assert.deepEqual(tags_read(ogg([...utf8("\x01vorbis"), 1, 2,
		...utf8("\x03vorbis"), ...comments(LINES)], 20)), WANT);
	assert.deepEqual(tags_read(ogg([...utf8("OpusHead"),
		...utf8("OpusTags"), ...comments(LINES)], 200)), WANT);
});

test("B3 cut anywhere, it is an answer and no error", () =>
{
	const all = [id3(3, [["TIT2", [0, 65]], ["TPE1", [0, 66]]]),
		ogg([...utf8("\x03vorbis"), ...comments(LINES)], 30),
		new Uint8Array([...utf8("fLaC"), 0x84, ...be(99, 3),
			...comments(LINES)])];

	for (const bytes of all)
		for (let i = 0; i <= bytes.length; i++)
			assert.equal(typeof tags_read(bytes.slice(0, i)).title, "string");
	assert.deepEqual(tags_read(new Uint8Array(0)), { title: "", artist: "" });
	/* a size that is a lie */
	assert.equal(tags_read(new Uint8Array([...utf8("fLaC"), 0x84,
		...be(20, 3), ...le(2 ** 31), ...le(2 ** 31)])).title, "");
});
