// In a real browser: the tools' cursors, and notes written on both pictures.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cdp_call, cdp_drag, cdp_eval } from "../cdp.ts";
import type { t_page } from "../cdp.ts";
import { open_song, use_browser } from "./song_page.ts";

use_browser();

type t_at = [number, number];

function press(page: t_page, what: string): Promise<unknown>
{
	return cdp_eval(page, `document.querySelector('${what}').click()`);
}

function type_key(page: t_page, code: string, ctrl = false): Promise<unknown>
{
	return cdp_eval(page, `document.body.dispatchEvent(new KeyboardEvent(
		"keydown", { code: "${code}", ctrlKey: ${ctrl}, bubbles: true }))`);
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
	await new Promise((r) => setTimeout(r, 400));
	return page;
}

function box(page: t_page, id: string): Promise<number[]>
{
	return cdp_eval(page, `(() => { const r =
		document.getElementById("${id}").getBoundingClientRect();
		return [r.left, r.top, r.width, r.height]; })()`);
}

/* where a beat is on the first row of the board */
async function on_board(page: t_page): Promise<(beat: number) => t_at>
{
	const [left, top, width] = await box(page, "board");
	const beat_px = (width - 2 * 14 - 72) / 32;

	return (beat) => [Math.round(left + 14 + 72 + beat * beat_px),
		Math.round(top + 14 + 40)];
}

/* where a beat is on the lane, the playhead on beat 0 */
async function on_lane(page: t_page): Promise<(beat: number) => t_at>
{
	const [left, top, width, height] = await box(page, "lane");
	const k = width / 1920;

	return (beat) => [Math.round(left + (413 + 250 * beat) * k),
		Math.round(top + height / 2)];
}

test("no next without a lane game, and past the question it is 8", async () =>
{
	const page = await open_song();

	await press(page, "#next");
	await press(page, "[data-game=osu]");
	assert.equal(await cdp_eval(page,
		`document.getElementById("next").disabled`), true);
	assert.match(await cdp_eval(page,
		`document.getElementById("status").textContent`), /osu!taiko and TJA/);
	await press(page, "#back");
	await press(page, "[data-game=tja]");
	await press(page, "#next");
	assert.deepEqual(await cdp_eval(page, `[document.body.dataset.page,
		document.getElementById("count").value,
		document.querySelector("#back b").textContent,
		document.querySelector("[aria-current=step]").textContent,
		document.getElementById("next").checkVisibility()]`),
	["notes", "2", "Sections", "Notes", false]);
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
	for (const tool of ["don", "ka", "roll", "balloon", "erase"])
	{
		await press(page, `#pen_tools [value=${tool}]`);
		assert.equal(await cursor(page, "board"), await cursor(page, "lane"));
		const at = await cursor(page, "lane");
		const icon = await cdp_eval<string>(page, `getComputedStyle(
			document.querySelector("#pen_tools [value=${tool}] i"))
			.backgroundImage`);

		assert.ok(at.startsWith(icon), tool);
		seen.add(at);
	}
	assert.equal(seen.size, 8);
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
	await click(lane(1));
	assert.equal(await notes(page), 2);
	await click(lane(3));
	assert.equal(await notes(page), 3);
	await cdp_drag(page, board(3), board(2));
	assert.equal(await notes(page), 2);
	await type_key(page, "KeyZ", true);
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
	assert.equal(await cdp_eval(page,
		`document.getElementById("undo").disabled`), true);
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

	/* 1. written far in and on the same beat again far out: one note */
	await cdp_drag(page, [x, y], [x, y]);
	for (let i = 0; i < 6; i++)
		await wheel(-600);
	await new Promise((r) => setTimeout(r, 200));
	await cdp_drag(page, [x, y], [x, y]);
	assert.equal(await notes(page), 1);
	for (let i = 0; i < 8; i++)
		await wheel(600);
	/* 2. nothing is drawn while nothing changes */
	await new Promise((r) => setTimeout(r, 200));
	assert.equal(await cdp_eval(page, `new Promise((r) => {
		const from = window.frames_run;
		setTimeout(() => r(window.frames_run - from), 300); })`), 0);
	/* 3. the top fits in one row, on a small screen with all of it shown */
	await press(page, "[value=balloon]");
	await cdp_call(page.browser, "Emulation.setDeviceMetricsOverride",
		{ width: 1280, height: 760, deviceScaleFactor: 1, mobile: false },
		page.session);
	assert.ok(await cdp_eval(page, `(() => { const top = (id) =>
		document.getElementById(id).getBoundingClientRect().bottom;
		return Math.abs(top("undo") - top("big")) < 6; })()`));
	assert.deepEqual(page.errors, []);
});
