import { branches_show } from "../../../core/branches/index.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	FORMATS, NO_META, files_is_chart, files_lost, files_read,
} from "../../../core/files/index.ts";
import type { t_sheet } from "../../../core/files/index.ts";
import { games_note } from "../../../core/games/index.ts";
import { BEAT_TICKS as B } from "../../../shared/index.ts";
import type
{
	t_chart, t_effect, t_game, t_note, t_timing,
} from "../../../shared/index.ts";

const RATE = 48000;
const TIMING: t_timing = { offset: -4800, bpm: 150,
	tempos: [{ tick: 9 * B, bpm: 200 }], meters: [{ bar: 1, num: 3, den: 4 },
		{ bar: 3, num: 7, den: 8 }] };
const FLAT: t_timing = { offset: 96000, bpm: 150,
	tempos: [{ tick: 9 * B, bpm: 200 }] };
const EFFECTS: t_effect[] = [{ tick: 2 * B, speed: 1.5, is_hot: true },
	{ tick: 10 * B, speed: 1, is_hot: false }];
const slide = (shape: string, by: Partial<t_note> = {}): t_note =>
	games_note({ kind: "slide", at: 0, to: 2 * B, lane: 0, shape, ...by });
const at = (x: number, tick: number): t_note["path"][number] =>
	({ x, y: 0, tick });

const DRUM = [games_note({ kind: "don", at: 0, marks: 1 }),
	games_note({ kind: "ka", at: B / 3 }),
	games_note({ kind: "roll", at: B, to: 2 * B, marks: 1 }),
	games_note({ kind: "balloon", at: 5 * B, to: 6 * B, hits: 7 }),
	games_note({ kind: "don", at: 15.5 * B })];
const NOTES: Record<string, t_note[]> = {
	tja: DRUM,
	memon: [games_note({ kind: "tap", at: 0, lane: 15 }),
		games_note({ kind: "tap", at: B / 3, lane: 2 }),
		games_note({ kind: "hold", at: B, to: 3 * B, lane: 5, shape: "4" })],
	simai: [slide("-5"), slide("pp4V35", { to: 3 * B }),
		games_note({ kind: "tap", at: 0, lane: 3, marks: 3 }),
		slide("^3", { at: B, to: B + B / 2, lane: 1 }),
		games_note({ kind: "hold", at: 2 * B, to: 2.5 * B, lane: 7 }),
		games_note({ kind: "touch", at: 2 * B, lane: 16, marks: 4 }),
		games_note({ kind: "touch_hold", at: 3 * B, to: 4 * B, lane: 32 }),
		/* over the change of tempo, and one that waits half a beat */
		games_note({ kind: "hold", at: 8 * B, to: 10 * B, lane: 0 }),
		slide("w5", { at: 11 * B, to: 13 * B, path: [at(0, B / 2)] })],
	ksh: [games_note({ kind: "tap", at: 0, lane: 0 }),
		games_note({ kind: "laser", at: 0, to: 3 * B, lane: 6, marks: 1,
			path: [at(0, 0), at(50, B), at(10, B), at(25, 3 * B)] }),
		games_note({ kind: "hold", at: B / 2, to: 2 * B, lane: 4 }),
		games_note({ kind: "tap", at: B / 3, lane: 5 }),
		games_note({ kind: "laser", at: 5 * B, to: 5 * B, lane: 7,
			path: [at(50, 0), at(0, 0)] }),
		games_note({ kind: "hold", at: 12 * B, to: 16 * B, lane: 3 })],
};

function sheet_of(id: string, game: t_game): t_sheet
{
	const { has } = FORMATS.find((f) => f.id === id)!;
	const notes = [...NOTES[id]].sort((a, b) => a.at - b.at || a.lane - b.lane);

	return { rate: RATE, length: 9e6, audio: "song.ogg", sha: "",
		meta: { ...NO_META, title: "歌", artist: "Some, body" },
		timing: has.meter ? TIMING : FLAT,
		charts: [{ id: "1", game, name: "EXPERT", level: 12, keys: 4,
			rules: {}, notes, effects: has.speed ? EFFECTS.map((e) =>
				({ ...e, is_hot: has.hot && e.is_hot })) : [] }] };
}

for (const [id, game] of [["tja", "tja"], ["memon", "jubeat"],
	["simai", "maimai"], ["ksh", "sdvx"]] as const)
	test(`B1 ${id}: what is written is read again`, () =>
	{
		const sheet = sheet_of(id, game), [chart] = sheet.charts;
		const files = FORMATS.find((f) => f.id === id)!.write(sheet);
		const read = files_read(files, RATE)!;

		assert.ok(files.every((f) => files_is_chart(f.name)));
		assert.deepEqual(read.timing.tempos, sheet.timing.tempos);
		assert.deepEqual(read.timing.meters ?? [], sheet.timing.meters ?? []);
		assert.equal(read.timing.offset, sheet.timing.offset);
		assert.equal(read.meta.title, "歌");
		assert.equal(read.charts[0].level, 12);
		assert.deepEqual(read.charts[0].notes, chart.notes);
		assert.deepEqual(read.charts[0].effects, chart.effects);
		assert.deepEqual(read.lost, []);
	});

test("B2 lines as the communities write them", () =>
{
	/* 1. simai: each, a pair in two digits, a star's two ways, seconds */
	const simai = files_read([{ name: "maidata.txt", text: `&title=x
&first=1.5
&lv_5=13+
&inote_5=(120){4}15,1b-4[8:1]*-6[8:1],{8}2/C1f,,3h[#1],E1/A8,,,
{1}7<5[160#8:3],E
` }], 1000)!;

	assert.deepEqual(simai.charts[0].notes.map((n) =>
		[n.kind, n.at / B, n.lane, n.shape]), [["tap", 0, 0, ""],
		["tap", 0, 4, ""], ["slide", 1, 0, "-4"], ["slide", 1, 0, "-6"],
		["tap", 2, 1, ""], ["touch", 2, 16, ""], ["hold", 3, 2, ""],
		["touch", 3.5, 25, ""], ["touch", 3.5, 40, ""],
		["slide", 5, 6, "<5"]]);
	assert.equal(simai.charts[0].notes[6].to, 5 * B);
	assert.equal(simai.charts[0].level, 13.7);
	assert.equal(simai.timing.offset, 1500);
	/* 2. ksh: FX signs are the other way round */
	const ksh = files_read([{ name: "a.ksh", text: ["title=x", "t=120",
		"o=0", "--", "beat=4/4", "1000|20|0-", "0200|01|:-", "0000|00|o-",
		"0000|00|--", "--"].join("\r\n") }], 1000)!;

	assert.deepEqual(ksh.charts[0].notes.map((n) =>
		[n.kind, n.at / B, n.to / B, n.lane]), [["tap", 0, 0, 0],
		["tap", 0, 0, 4], ["laser", 0, 2, 6], ["hold", 1, 2, 1],
		["hold", 1, 2, 5]]);
});

test("B3 what is no chart is null, and what is lost is said", () =>
{
	for (const name of ["a.osu", "a.tja", "a.memon", "maidata.txt", "a.ksh"])
		assert.equal(files_read([{ name, text: "hello\n--\n{}" }], RATE),
			null, name);
	const memon = FORMATS.find((f) => f.id === "memon")!;
	const sheet = { ...sheet_of("memon", "jubeat"), timing: TIMING };

	assert.deepEqual(files_lost(memon, sheet),
		["meters (the notes keep their time)"]);
	assert.deepEqual(files_lost(memon, { ...sheet, timing: FLAT }), []);
});

test("B4 notes before bar 1 move it back by whole bars", () =>
{
	const read = files_read([{ name: "a.osu", text: `osu file format v14
[General]
Mode: 3
[Difficulty]
CircleSize:4
[TimingPoints]
5000,500,4,2,0,60,1,0
[HitObjects]
64,192,2500,1,0,0:0:0:0:
` }], 1000)!;

	assert.equal(read.timing.offset, 1000);
	assert.deepEqual(read.charts[0].notes.map((n) => n.at), [3 * B]);
});

test("B1 tja: odd grids and late tempos stay where they are", () =>
{
	/* 100 digits in a bar, 7 in the next, a tempo in between */
	const digits = Array.from({ length: 100 }, (_, i) =>
		(i % 9 === 0 ? "1" : "0"));
	const lines = [digits.slice(0, 33).join(""), "#BPMCHANGE 171.3",
		`${digits.slice(33).join("")},`, "1020201,", "1,"];
	const text = `BPM:97\nOFFSET:0\nCOURSE:Oni\n#START\n${
		lines.join("\n")}\n#END\n`;
	const read = files_read([{ name: "a.tja", text }], RATE)!;
	const sheet = { ...sheet_of("tja", "tja"), timing: read.timing,
		charts: [{ ...read.charts[0], id: "1" }] };
	const [out] = FORMATS.find((f) => f.id === "tja")!.write(sheet);

	assert.ok(out.text.includes(lines[2]), out.text);
	assert.ok(out.text.includes(lines[3]));
	assert.deepEqual(files_read([out], RATE)!.charts[0].notes,
		read.charts[0].notes);
});

test("B1 osu!: a slider over a change of tempo ends where it ends", () =>
{
	/* 1. one beat at 150, one at 200: 1.75 beats of 150 */
	const roll = games_note({ kind: "roll", at: 8 * B, to: 10 * B });
	const sheet: t_sheet = { ...sheet_of("tja", "tja"), charts: [{
		...sheet_of("tja", "tja").charts[0], notes: [roll], effects: [] }] };
	const [out] = FORMATS.find((f) => f.id === "osz")!.write(sheet);
	const px = Number(out.text.trim().split("\n").at(-1)!.split(",")[7]);

	assert.ok(Math.abs(px - 1.4 * 100 * 1.75) < 0.01, String(px));
	/* 2. and it is read so; one that starts at 200 goes by that */
	const late = games_note({ kind: "roll", at: 11 * B, to: 12 * B });
	const two: t_sheet = { ...sheet, charts: [{ ...sheet.charts[0],
		notes: [roll, late] }] };
	const [again] = FORMATS.find((f) => f.id === "osz")!.write(two);
	const late_px = again.text.trim().split("\n").at(-1)!.split(",")[7];

	assert.equal(Number(late_px), 1.4 * 100);
	assert.deepEqual(files_read([again], RATE)!.charts[0].notes, [roll, late]);
});

/* a course with a branch in its bars 2 and 3, and one straight after it */
const BRANCHED = ["1111,", "#SECTION", "#BRANCHSTART p,70,90",
	"#N", "#SCROLL 0.5", "1,", "7008,", "#E", "11,", "7008,",
	/* the comma before the next branch is forgotten, as in real files */
	"#M", "1111,", "7008,", "0", "#BRANCHSTART r,1,5",
	"#N", "0,", "#E", "2,", "#M", "2222,", "#BRANCHEND", "7008,"];
const WAY_COUNTS = { n: 7, e: 9, m: 14 };

function read_branched(text: string): Omit<t_chart, "id">
{
	return files_read([{ name: "a.tja", text }], RATE)!.charts[0];
}

test("B1 tja: all three ways of a branch, there and back", () =>
{
	/* 1. each way's own notes, balloons and speed */
	const read = read_branched(`BPM:120\nCOURSE:Oni\nBALLOON:1,2,3,4\n#START\n${
		BRANCHED.join("\n")}\n#END\n`);
	const hits = { n: [1, 4], e: [2, 4], m: [3, 4] };

	assert.deepEqual(read.branches!.map((b) => [b.at, b.to, b.rule, b.section]),
		[[4 * B, 12 * B, "p,70,90", 4 * B], [12 * B, 16 * B, "r,1,5", -1]]);
	const sheet = { ...sheet_of("tja", "tja"),
		timing: { offset: 0, bpm: 120 }, charts: [{ ...read, id: "1" }] };
	const [out] = FORMATS.find((f) => f.id === "tja")!.write(sheet);

	for (const chart of [read, read_branched(out.text)])
		for (const way of ["n", "e", "m"] as const)
		{
			const one = branches_show(chart, way);

			assert.equal(one.notes.length, WAY_COUNTS[way], way);
			assert.deepEqual(one.notes.filter((n) => n.kind === "balloon")
				.map((n) => n.hits), hits[way], way);
			/* 2. the normal way's speed is not the others' */
			assert.equal(one.effects.findLast((e) => e.tick <= 5 * B)?.speed
				?? 1, way === "n" ? 0.5 : 1, way);
			assert.equal(one.effects.findLast((e) => e.tick <= 16 * B)?.speed
				?? 1, 1, way);
		}
	/* 3. the others say that they have only one way */
	const osz = FORMATS.find((f) => f.id === "osz")!;

	assert.ok(files_lost(osz, { ...sheet, charts: [{ ...sheet.charts[0],
		game: "taiko" }] }).some((what) => what.includes("ways")));
});

test("B1 simai: lengths go by the tempo where their note starts", () =>
{
	/* 1. the tempo doubles after one beat: in the wait, and in the hold */
	const read = files_read([{ name: "maidata.txt", text: `&title=x
&first=0
&lv_5=1
&inote_5=(120){4}1-5[4:2]/3h[4:2],(240),,,,,E` }], RATE)!;

	assert.deepEqual(read.charts[0].notes.map((n) => [n.kind, n.to]),
		[["slide", 5 * B], ["hold", 3 * B]]);
	/* 2. written, they end where they did */
	const sheet = { ...sheet_of("simai", "maimai"), timing: read.timing,
		charts: [{ ...read.charts[0], id: "1" }] };
	const [out] = FORMATS.find((f) => f.id === "simai")!.write(sheet);

	assert.match(out.text, /1-5\[0\.5##1\]/);
	assert.match(out.text, /3h\[#1\]/);
	assert.deepEqual(files_read([out], RATE)!.charts[0].notes,
		read.charts[0].notes);
});
