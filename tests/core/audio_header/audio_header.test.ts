import assert from "node:assert/strict";
import { test } from "node:test";
import { audio_header_rate } from "../../../core/audio_header/index.ts";

function bytes(...parts: (string | number[])[]): Uint8Array
{
	return Uint8Array.from(parts.flatMap((p) =>
		typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p));
}

const HZ_44100 = [0x44, 0xac, 0, 0];
const VORBIS = bytes("OggS", new Array(22).fill(0), [1, 30], [1], "vorbis",
	[0, 0, 0, 0, 2], HZ_44100);
const WAV = bytes("RIFF", [0, 0, 0, 0], "WAVE", "LIST", [2, 0, 0, 0, 9, 9],
	"fmt ", [16, 0, 0, 0, 1, 0, 2, 0], HZ_44100);
const FLAC = bytes("fLaC", new Array(14).fill(0), [0x0b, 0xb8, 0x02, 0xf0]);
const MP3 = bytes([0xff, 0xfb, 0x90, 0x00, 0, 0]);
/* a tag whose picture holds the bytes of a 48000 Hz frame */
const TAGGED = bytes("ID3", [4, 0, 0, 0, 0, 0, 4], [0xff, 0xfb, 0x94, 0],
	[...MP3]);

test("B1 the rate in the header", () =>
{
	assert.equal(audio_header_rate(VORBIS), 44100);
	assert.equal(audio_header_rate(WAV), 44100);
	assert.equal(audio_header_rate(FLAC), 48000);
	assert.equal(audio_header_rate(MP3), 44100);
	assert.equal(audio_header_rate(bytes([0xff, 0xf3, 0x94, 0])), 24000);
});

test("B2 an ID3 tag is skipped", () =>
{
	assert.equal(audio_header_rate(TAGGED), 44100);
});

test("B3 anything else is 0, and nothing throws", () =>
{
	assert.equal(audio_header_rate(new Uint8Array(0)), 0);
	assert.equal(audio_header_rate(bytes("hello, not audio")), 0);
	for (const file of [VORBIS, WAV, FLAC, MP3, TAGGED])
	{
		for (let n = 0; n < file.length; n++)
		{
			assert.ok(audio_header_rate(file.slice(0, n)) >= 0);
			assert.ok(audio_header_rate(file.with(n, 0xff)) >= 0);
		}
	}
});
