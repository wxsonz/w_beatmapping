// In a real browser: the tools' cursors, and notes written on both pictures.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cdp_call, cdp_drag, cdp_eval, cdp_wait } from "../cdp.ts";
import type { t_page } from "../cdp.ts";
import
{
	load_again, open_song, still, use_browser,
} from "./song_page.ts";

use_browser();

type t_at = [number, number];

function press(page: t_page, what: string): Promise<unknown>
{
	return cdp_eval(page, `document.querySelector('${what}').click()`);
}

function type_key(page: t_page, code: string, ctrl = false): Promise<unknown>
{
	return cdp_eval(page, `["keydown", "keyup"].forEach((type) =>
		document.body.dispatchEvent(new KeyboardEvent(
			type, { code: "${code}", ctrlKey: ${ctrl}, bubbles: true })))`);
}

function notes(page: t_page): Promise<number>
{
	return cdp_eval(page,
		`Number(document.getElementById("note_count").value)`);
}

/* the picture file the pointer is over an element */
function cursor(page: t_page, id: string): Promise<string>
{
	return cdp_eval(page,
		`getComputedStyle(document.getElementById("${id}")).cursor`);
}

/* the song of a lane game on the notes page, 13 bars in 8 and 5 */
async function open_notes(): Promise<t_page>
{
	const page = await open_song();

	await press(page, "#next");
	await press(page, "[data-game=taiko]");
	await press(page, "#next");
	await still(page);
	return page;
}

function box(page: t_page, id: string): Promise<number[]>
{
	return cdp_eval(page, `(() => { const r =
		document.getElementById("${id}").getBoundingClientRect();
		return [r.left, r.top, r.width, r.height]; })()`);
}

/* where a beat is on the first row of the board */
async function on_board(page: t_page)
	: Promise<(beat: number, row?: number) => t_at>
{
	const [left, top, width] = await box(page, "board");
	/* the room before the first note: ui/board/board_layout.ts */
	const lead = 8 + Math.round((width - 2 * 14 - 72) / 8 * 0.075);
	const head = 72 + Math.min(lead, 37);
	const beat_px = (width - 2 * 14 - head) / 32;

	/* a row is 84 px high and 8 px from the next */
	return (beat, row = 0) => [Math.round(left + 14 + head + beat * beat_px),
		Math.round(top + 14 + 40 + row * 92)];
}

/* where a beat is on the lane, the playhead on beat 0 */
async function on_lane(page: t_page): Promise<(beat: number) => t_at>
{
	const [left, top, width, height] = await box(page, "stage");
	const k = width / 1920;

	return (beat) => [Math.round(left + (413 + 250 * beat) * k),
		Math.round(top + height / 2)];
}

test("the length of 8 past the question, and a chart for each game",
	async () =>
{
	/* 1. past the question without an answer: 8 bars each */
	const page = await open_song();

	await press(page, "#next");
	await press(page, "[data-game=tja]");
	await press(page, "#next");
	assert.deepEqual(await cdp_eval(page, `[document.body.dataset.page,
		document.getElementById("count").value,
		document.querySelector("#back b").textContent,
		document.querySelector("[aria-current=step]").textContent,
		document.querySelector("#next b").textContent]`),
	["notes", "2", "Sections", "Notes", "Export"]);
	/* 2. an empty chart changes its game, one with notes stays */
	const charts = `[...document.querySelectorAll("#charts option")]
		.map((one) => one.textContent)`;

	await press(page, "#game");
	await press(page, "[data-game=maimai]");
	assert.deepEqual(await cdp_eval(page, charts), ["maimai: EXPERT"]);
	await press(page, "#next");
	await type_key(page, "Digit3");
	await press(page, "#game");
	await press(page, "[data-game=osu]");
	assert.deepEqual(await cdp_eval(page, charts),
		["maimai: EXPERT", "osu!: Insane"]);
	assert.deepEqual(page.errors, []);
});

test("every tool has its own pointer, on its key too", async () =>
{
	const page = await open_song();

	await press(page, "#next");
	await press(page, "[data-game=taiko]");
	await press(page, "#keep");
	const seen = new Set<string>();

	for (const tool of ["listen", "cut", "join"])
	{
		await press(page, `#cut_tools [value=${tool}]`);
		assert.equal(await cursor(page, "board"), await cursor(page, "track"));
		seen.add(await cursor(page, "board"));
	}
	await press(page, "#next");
	for (const tool of ["pick", "don", "ka", "roll", "balloon", "erase"])
	{
		await press(page, `#pen_tools [value=${tool}]`);
		assert.equal(await cursor(page, "board"), await cursor(page, "stage"));
		const at = await cursor(page, "stage");
		const icon = await cdp_eval<string>(page, `getComputedStyle(
			document.querySelector("#pen_tools [value=${tool}] i"))
			.backgroundImage`);

		assert.ok(at.startsWith(icon), tool);
		seen.add(at);
	}
	assert.equal(seen.size, 9);
	assert.ok([...seen].every((c) => c.startsWith(`url("data:image/svg`)));
});

test("notes on the board and on the lane, moved, erased, undone", async () =>
{
	/* 1. the board: a click writes, a drag moves; the lane writes the same */
	const page = await open_notes();
	const board = await on_board(page), lane = await on_lane(page);
	const click = (at: t_at): Promise<unknown> => cdp_drag(page, at, at);

	await type_key(page, "ArrowDown");
	await type_key(page, "ArrowUp");
	await click(board(1));
	await click(board(2));
	assert.equal(await notes(page), 2);
	/* the same note again: it goes */
	await click(lane(1));
	assert.equal(await notes(page), 1);
	await type_key(page, "KeyZ", true);
	await click(lane(3));
	assert.equal(await notes(page), 3);
	/* 2. a roll over two of them, then the eraser over all */
	await type_key(page, "KeyR");
	await cdp_drag(page, board(1.5), board(4));
	assert.equal(await notes(page), 2);
	await type_key(page, "KeyE");
	await click(board(1));
	await click(board(3.2));
	assert.equal(await notes(page), 0);
	/* 3. taken back one by one: the eraser twice, the roll, the notes */
	for (const left of [1, 2, 3, 2, 1, 0])
	{
		await press(page, "#undo");
		assert.equal(await notes(page), left);
	}
	assert.doesNotMatch(await cdp_eval(page,
		`document.getElementById("undo").dataset.tip`), /the notes/);
	assert.deepEqual(page.errors, []);
});

test("closer: what is under the pointer stays, and rests cost nothing",
	async () =>
{
	const page = await open_notes(), [x, y] = (await on_board(page))(5);
	const wheel = (deltaY: number, modifiers = 2): Promise<unknown> =>
		cdp_call(page.browser, "Input.dispatchMouseEvent",
			{ type: "mouseWheel", x, y, deltaX: 0, deltaY, modifiers },
			page.session);

	/* 1. written far out, and far in it is still under the pointer: gone */
	await cdp_drag(page, [x, y], [x, y]);
	const one = await notes(page);

	assert.equal(one, 1);
	for (let i = 0; i < 6; i++)
		await wheel(-600);
	await new Promise((r) => setTimeout(r, 200));
	await cdp_drag(page, [x, y], [x, y]);
	assert.equal(await notes(page), 0);
	for (let i = 0; i < 8; i++)
		await wheel(600);
	/* 2. nothing is drawn while nothing changes */
	await new Promise((r) => setTimeout(r, 200));
	assert.equal(await cdp_eval(page, `new Promise((r) => {
		const from = window.frames_run;
		setTimeout(() => r(window.frames_run - from), 300); })`), 0);
	/* 3. the tools fit in one row, on a small screen with all of it shown */
	await press(page, "[value=balloon]");
	await cdp_call(page.browser, "Emulation.setDeviceMetricsOverride",
		{ width: 1280, height: 760, deviceScaleFactor: 1, mobile: false },
		page.session);
	assert.ok(await cdp_eval(page, `(() => { const top = (id) =>
		document.getElementById(id).getBoundingClientRect().bottom;
		return Math.abs(top("pen_tools") - top("hits_field")) < 8; })()`));
	assert.deepEqual(page.errors, []);
});

/* a drag with a button of the mouse, over some places */
async function stroke(page: t_page, button: "left" | "right" | "middle",
	...way: t_at[]): Promise<void>
{
	const mouse = (type: string, [x, y]: t_at, on: string): Promise<unknown> =>
		cdp_call(page.browser, "Input.dispatchMouseEvent", { type, x, y,
			button: on, clickCount: 1 }, page.session);

	await mouse("mouseMoved", way[0], "none");
	await mouse("mousePressed", way[0], button);
	for (const at of way.slice(1))
		await mouse("mouseMoved", at, button);
	await mouse("mouseReleased", way[way.length - 1], button);
}

/* what the bar over the board says of the selection */
function selected(page: t_page): Promise<string>
{
	return cdp_eval(page, `document.getElementById("picked").textContent`);
}

test("a tool on each button, painted down over sections, and all at once",
	async () =>
{
	/* 1. left is don, right is ka, each takes only its own away */
	const page = await open_notes(), at = await on_board(page);

	await stroke(page, "left", at(1));
	await stroke(page, "right", at(2));
	assert.equal(await notes(page), 2);
	await stroke(page, "right", at(1));
	assert.equal(await notes(page), 2);
	await stroke(page, "right", at(1));
	await stroke(page, "right", at(2));
	assert.equal(await notes(page), 0);
	/* 2. one fast move: every step on the way, and with a shaky hand
	 * straight down one in each section */
	await stroke(page, "left", at(4), at(8));
	assert.equal(await notes(page), 17);
	const [x, y] = at(12), [, low] = at(12, 1);

	await stroke(page, "left", [x, y], [x + 1, y + 9], [x + 12, low]);
	assert.equal(await notes(page), 19);
	await press(page, "#undo");
	await press(page, "#undo");
	/* 3. a section's number: a note on every beat, and none again */
	const [left] = await box(page, "board");
	const head: t_at = [left + 40, at(0)[1]];

	await stroke(page, "left", head);
	assert.equal(await notes(page), 32);
	assert.equal(await cdp_eval(page,
		`document.getElementById("status").textContent`), "32 notes written");
	await stroke(page, "left", head);
	assert.equal(await notes(page), 0);
	/* 4. all of the song with one click: 13 bars */
	await press(page, "#fills [value=song]");
	await stroke(page, "right", at(1));
	assert.ok(await notes(page) >= 48);
	assert.deepEqual(page.errors, []);
});

test("Ctrl selects while it is held, the middle button plays", async () =>
{
	const page = await open_notes(), at = await on_board(page);
	const ctrl = (type: string): Promise<unknown> => cdp_eval(page,
		`document.body.dispatchEvent(new KeyboardEvent("${type}",
			{ key: "Control", bubbles: true }))`);
	const tool = `document.querySelector(
		"#pen_tools [aria-pressed=true]").value`;

	await stroke(page, "left", at(4), at(8));
	await ctrl("keydown");
	assert.equal(await cdp_eval(page, tool), "pick");
	const [x, y] = at(5);

	await stroke(page, "left", [x - 9, y - 20], [x + 20, y],
		[at(6.6)[0], y + 30]);
	await ctrl("keyup");
	assert.equal(await cdp_eval(page, tool), "don");
	assert.equal(await selected(page), ", 7 selected");
	assert.equal(await notes(page), 17);
	await stroke(page, "middle", at(9));
	assert.equal(await cdp_eval(page,
		`document.getElementById("play").ariaPressed`), "true");
	assert.deepEqual(page.errors, []);
});

test("typed like words: rim and skin, a chord, a long one, one back",
	async () =>
{
	const page = await open_notes();
	const key = (type: string, code: string): Promise<unknown> =>
		cdp_eval(page, `document.body.dispatchEvent(new KeyboardEvent(
			"${type}", { code: "${code}", bubbles: true }))`);
	const says = `document.getElementById("status").textContent`;

	/* 1. four keys, four notes, each a step on */
	await type_key(page, "Home");
	for (const code of ["KeyD", "KeyF", "KeyJ", "KeyK"])
		await type_key(page, code);
	assert.equal(await notes(page), 4);
	assert.equal(await cdp_eval(page, says),
		"ka written at bar 1, beat 1 and 3/4");
	/* 2. held while the playhead walks on: a roll */
	await key("keydown", "KeyF");
	await type_key(page, "ArrowRight");
	await type_key(page, "ArrowRight");
	await key("keyup", "KeyF");
	assert.equal(await cdp_eval(page, says), "roll written at bar 1, beat 2");
	assert.equal(await notes(page), 5);
	await type_key(page, "KeyF");
	assert.equal(await cdp_eval(page, says),
		"don written at bar 1, beat 2 and 1/2");
	/* 3. one step back takes the last one */
	await type_key(page, "Backspace");
	assert.equal(await notes(page), 5);
	assert.equal(await cdp_eval(page, says),
		"1 note deleted at bar 1, beat 2 and 1/2");
	/* 4. A twice, and one key fills the song */
	await type_key(page, "KeyA");
	await type_key(page, "KeyA");
	await type_key(page, "KeyF");
	assert.ok(await notes(page) >= 48);
	assert.deepEqual(page.errors, []);
});

test("held at the edge the board comes along, Alt and the wheel: the grid",
	async () =>
{
	const page = await open_notes(), at = await on_board(page), [x, y] = at(1);
	const mouse = (type: string, more: object): Promise<unknown> =>
		cdp_call(page.browser, "Input.dispatchMouseEvent",
			{ type, x, y, clickCount: 1, ...more }, page.session);
	const wheel = (deltaY: number, modifiers: number): Promise<unknown> =>
		mouse("mouseWheel", { deltaX: 0, deltaY, modifiers });

	/* 1. up is finer, down is coarser */
	const snap = `document.getElementById("snap").value`;

	await wheel(-120, 1);
	assert.equal(await cdp_eval(page, snap), "6");
	await wheel(120, 1);
	assert.equal(await cdp_eval(page, snap), "4");
	/* 2. closer, so that a row is longer than the window */
	await wheel(-600, 2);
	await still(page);
	const [left, , width] = await box(page, "board");
	const edge = { x: left + width - 3, button: "left" };

	await mouse("mousePressed", { button: "left" });
	await mouse("mouseMoved", edge);
	const first = await notes(page);

	await new Promise((r) => setTimeout(r, 500));
	const later = await notes(page);

	assert.ok(first > 4 && later > first + 4, `${first} ${later}`);
	/* 3. let go, it rests */
	await mouse("mouseReleased", edge);
	const end = await notes(page);

	await new Promise((r) => setTimeout(r, 200));
	assert.equal(await notes(page), end);
	await press(page, "#undo");
	assert.equal(await notes(page), 0);
	assert.deepEqual(page.errors, []);
});

test("a pattern is used again in the sections that sound alike", async () =>
{
	/* 1. every beat of this song is the same: so are its sections of 4 */
	const page = await open_song();

	await press(page, "#next");
	await press(page, "[data-game=taiko]");
	await press(page, "#keep");
	await cdp_eval(page, `(() => {
		const every = document.getElementById("every");
		every.value = "4";
		every.dispatchEvent(new Event("change"));
	})()`);
	await press(page, "#next");
	await still(page);
	const is_off = `document.getElementById("reuse").disabled`;

	assert.equal(await cdp_eval(page, is_off), true);
	/* 2. two notes in the first; the key says how many it would fill */
	await type_key(page, "KeyF");
	await type_key(page, "KeyD");
	await cdp_wait(page, `!${is_off}`);
	assert.equal(await cdp_eval(page,
		`document.getElementById("reuse_count").textContent`), " 2");
	await press(page, "#reuse");
	assert.equal(await notes(page), 6);
	assert.equal(await cdp_eval(page, is_off), true);
	assert.match(await cdp_eval(page,
		`document.getElementById("status").textContent`), /in section 2, 3$/);
	/* 3. one change to take back; and the same by keyboard */
	await press(page, "#undo");
	assert.equal(await notes(page), 2);
	await cdp_eval(page, `document.body.dispatchEvent(new KeyboardEvent(
		"keydown", { code: "KeyD", ctrlKey: true, shiftKey: true,
			bubbles: true }))`);
	assert.equal(await notes(page), 6);
	/* 4. opened again, it is heard by itself: nothing has to be touched */
	await press(page, "#undo");
	await new Promise((r) => setTimeout(r, 1000));
	await cdp_wait(page,
		`document.getElementById("saved").textContent === "saved"`);
	await load_again(page);
	await cdp_wait(page, `document.querySelector("#recent_list button")`);
	await press(page, "#recent_list button");
	await cdp_wait(page, `document.body.dataset.page === "notes"`);
	await cdp_wait(page, `!${is_off}`);
	assert.equal(await notes(page), 2);
	assert.deepEqual(page.errors, []);
});
