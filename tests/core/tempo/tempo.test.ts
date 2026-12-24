import assert from "node:assert/strict";
import { test } from "node:test";
import { tempo_detect } from "../../../core/tempo/index.ts";
import { bar_song } from "../../bar_song.ts";
import { click_song } from "../../click_song.ts";
import { hat_song } from "../../hat_song.ts";

const SONGS = [
	{ bpm: 120, first_s: 0.5, rate: 44100, secs: 40 },
	{ bpm: 174, first_s: 2.787, rate: 44100, secs: 40 },
	{ bpm: 98.5, first_s: 1.25, rate: 48000, secs: 40 },
	{ bpm: 152.37, first_s: 0.31, rate: 22050, secs: 40 },
];

for (const song of SONGS)
{
	test(`B1 B2 B3 ${song.bpm} BPM from ${song.first_s} s`, () =>
	{
		const mono = click_song(song);
		const r = tempo_detect({ mono, rate: song.rate });

		assert.ok(r.ok);
		assert.ok(Math.abs(r.timing.bpm / song.bpm - 1) < 0.0004,
			`read ${r.timing.bpm}`);
		const off_ms = (r.timing.offset / song.rate - song.first_s) * 1000;

		assert.ok(Math.abs(off_ms) < 12, `first beat ${off_ms} ms off`);
	});
}

test("B6 loud hats between the beats are not the beat", () =>
{
	const song = { bpm: 145, first_s: 0.115, rate: 48000, secs: 40 };
	const r = tempo_detect({ mono: hat_song(song), rate: song.rate });

	assert.ok(r.ok);
	assert.equal(r.timing.bpm, 145);
	const off_ms = (r.timing.offset / song.rate - song.first_s) * 1000;

	assert.ok(Math.abs(off_ms) < 15, `first beat ${off_ms} ms off`);
	assert.ok(r.sure.beat > 0.9);
});

for (const [pickup, early] of [[0, 0], [2, 0], [1, 0], [3, 0.5], [2, 0.5]])
{
	test(`B8 bar 1 after ${pickup} beats, chords ${early} early`, () =>
	{
		const song = { bpm: 125, first_s: 0.7, rate: 44100, secs: 50, pickup,
			early };
		const r = tempo_detect({ mono: bar_song(song), rate: song.rate });

		assert.ok(r.ok);
		assert.equal(r.timing.bpm, 125);
		const beats = (r.timing.offset / song.rate - song.first_s) * 125 / 60;

		assert.ok(Math.abs(beats - pickup) < 0.1, `${beats} beats after`);
	});
}

test("B7 a tempo that changes is not sure", () =>
{
	const song = { bpm: 140, first_s: 0.5, rate: 44100, secs: 34 };
	const slow = click_song({ ...song, bpm: 137 });
	const mono = new Float32Array(3 * slow.length);

	[click_song(song), slow, click_song({ ...song, bpm: 142 })].forEach(
		(part, i) => mono.set(part, i * slow.length));
	const r = tempo_detect({ mono, rate: 44100 });

	assert.ok(r.ok && r.sure.bpm < 0.7 && r.sure.doubt === "changes",
		JSON.stringify(r));
});

test("B3 a faint noise before the song is still silence", () =>
{
	const song = { bpm: 136, first_s: 1.035, rate: 44100, secs: 40 };
	const mono = click_song(song);

	/* what a 16-bit file's dither leaves: about -84 dB */
	for (let i = 0; i < song.first_s * song.rate; i++)
		mono[i] = (((i * 48271) % 1009) / 1009 - 0.5) * 0.0002;
	const r = tempo_detect({ mono, rate: song.rate });

	assert.ok(r.ok);
	const off_ms = (r.timing.offset / song.rate - song.first_s) * 1000;

	assert.ok(Math.abs(off_ms) < 15, `first beat ${off_ms} ms off`);
});

test("B4 no sound, no tempo", () =>
{
	for (const n of [0, 100, 44100 * 3, 44100 * 20])
		assert.deepEqual(
			tempo_detect({ mono: new Float32Array(n), rate: 44100 }),
			{ ok: false, code: "tempo-no-beat" });
});

test("B5 twice the same", () =>
{
	const song = { mono: click_song(SONGS[1]), rate: 44100 };

	assert.deepEqual(tempo_detect(song), tempo_detect(song));
});
