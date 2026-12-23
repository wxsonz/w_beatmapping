// The pixels of a stamp put on a sheet by hand: in its place, one over the
// other, and see-through where it is.
import assert from "node:assert/strict";
import { test } from "node:test";
import { note_stamp, note_stamp_on } from "../../../ui/note/note_stamps.ts";

/* 0xaabbggrr: solid red and blue, half a green, nothing */
const R = 0xff0000ff, B = 0xffff0000, G = 0x8000ff00, _ = 0;

test("B5 what a stamp has goes on the sheet, what it has not stays", () =>
{
	const sheet = new Uint32Array(15).fill(B);
	const stamp = note_stamp(Uint32Array.of(_, R, _, R, R, R), 3);

	/* 1. on a sheet of 5 px a row, from the second px on */
	note_stamp_on(sheet, 5, 1, stamp);
	assert.deepEqual([...sheet], [B, B, R, B, B, B, R, R, R, B,
		B, B, B, B, B]);
});

test("B5 a soft px is mixed with the one under it, on both sides", () =>
{
	const sheet = Uint32Array.of(_, B, B, B, G);

	/* 1. soft, solid, soft; and soft over nothing stays as it is */
	note_stamp_on(sheet, 5, 0, note_stamp(Uint32Array.of(G, G, R, G, G), 5));
	assert.equal(sheet[0], G);
	assert.equal(sheet[1], 0xff7f8000);
	assert.equal(sheet[2], R);
	assert.equal(sheet[3], 0xff7f8000);
	/* 2. half of what is left of a half: three quarters */
	assert.equal(sheet[4], 0xc000ff00);
});

test("B5 a hole in the middle is one too", () =>
{
	const sheet = new Uint32Array(5).fill(B);

	note_stamp_on(sheet, 5, 0, note_stamp(Uint32Array.of(R, R, _, G, R), 5));
	assert.deepEqual([...sheet], [R, R, B, 0xff7f8000, R]);
});
