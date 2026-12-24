// In a real browser: every game's own stage is written on, by pointer and by
// keyboard, and what was written can be selected, changed and taken back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { GAME_IDS, GAMES } from "../../../core/games/index.ts";
import type { t_game } from "../../../shared/index.ts";
import { cdp_call, cdp_drag, cdp_eval } from "../cdp.ts";
import type { t_page } from "../cdp.ts";
import { open_song, still, use_browser } from "./song_page.ts";

use_browser();

type t_at = [number, number];

function press(page: t_page, what: string): Promise<unknown>
{
	return cdp_eval(page, `document.querySelector('${what}').click()`);
}

function type_key(page: t_page, code: string, more = "{}"): Promise<unknown>
{
	return cdp_eval(page, `["keydown", "keyup"].forEach((type) =>
		document.body.dispatchEvent(new KeyboardEvent(
			type, { code: "${code}", bubbles: true, ...${more} })))`);
}

function notes(page: t_page): Promise<number>
{
	return cdp_eval(page,
		`Number(document.getElementById("note_count").value)`);
}

function says(page: t_page): Promise<string>
{
	return cdp_eval(page, `document.getElementById("status").textContent`);
}

function field(page: t_page, id: string): Promise<string>
{
	return cdp_eval(page,
		`document.querySelector('#panel [data-id="${id}"]').value`);
}

async function open_game(game: t_game): Promise<t_page>
{
	const page = await open_song();

	await press(page, "#next");
	await press(page, `[data-game=${game}]`);
	await press(page, "#next");
	await still(page);
	return page;
}

/* a place on the stage, both 0..1 */
async function on_stage(page: t_page): Promise<(x: number, y: number) => t_at>
{
	const [left, top, w, h] = await cdp_eval<number[]>(page, `(() => {
		const r = document.getElementById("stage").getBoundingClientRect();
		return [r.left, r.top, r.width, r.height]; })()`);

	return (x, y) => [Math.round(left + x * w), Math.round(top + y * h)];
}

/* a picture of the stage */
function picture(page: t_page): Promise<string>
{
	return cdp_eval(page, `new Promise((r) => requestAnimationFrame(() =>
		requestAnimationFrame(() =>
			r(document.getElementById("stage").toDataURL()))))`);
}

test("every game: a drag on its stage writes with every tool", async () =>
{
	/* 1. all games at once: each its own page */
	await Promise.all(GAME_IDS.map(async (game) =>
	{
		const page = await open_game(game), at = await on_stage(page);
		const empty = await picture(page);

		/* 2. each tool where its lanes are; what is written is seen */
		for (const { tool } of GAMES[game].kinds)
		{
			const x = tool.endsWith("_r") || tool.startsWith("fx") ? 0.65
				: 0.4;

			await press(page, `#pen_tools [value=${tool}]`);
			await cdp_drag(page, at(x, 0.5), at(x, 0.3));
			/* a short one is painted along the way, a long one is dragged */
			const count = await notes(page), { is_long } =
				GAMES[game].kinds.find((k) => k.tool === tool)!;

			assert.ok(is_long ? count === 1 : count >= 1, `${game} ${tool}`);
			assert.notEqual(await picture(page), empty, `${game} ${tool}`);
			await press(page, "#undo");
			assert.equal(await notes(page), 0, `${game} ${tool} undone`);
		}
		assert.deepEqual(page.errors, [], game);
	}));
});

test("by keyboard alone: written, moved, copied, deleted, and said", async () =>
{
	/* 1. digits write into lanes at the playhead, Enter into the last one */
	const page = await open_game("mania");
	const shift = "{ shiftKey: true }", ctrl = "{ ctrlKey: true }";

	await type_key(page, "Home");
	await type_key(page, "Digit2");
	assert.equal(await says(page), "tap on column 2 written at bar 1, beat 1");
	/* let go, the playhead is one step on */
	await type_key(page, "Enter");
	assert.equal(await says(page),
		"tap on column 2 written at bar 1, beat 1 and 1/4");
	assert.equal(await notes(page), 2);
	await type_key(page, "ArrowLeft");
	/* 2. selected, the fields say where it is, and move it */
	await type_key(page, "Enter", shift);
	assert.deepEqual([await field(page, "bar"), await field(page, "beat")],
		["1", "1.25"]);
	await type_key(page, "ArrowRight", shift);
	await type_key(page, "ArrowDown", shift);
	assert.equal(await field(page, "beat"), "1.5");
	assert.match(await says(page), /beat 1 and 1\/2 column 3$/);
	await cdp_eval(page, `(() => { const f = document.querySelector(
		'#panel [data-id="bar"]'); f.value = "3";
		f.dispatchEvent(new Event("change")); })()`);
	assert.match(await cdp_eval(page, `document.querySelector(
		'#panel [data-id="here"] legend').textContent`), /^from bar 1, beat/);
	assert.equal(await field(page, "bar"), "3");
	/* 3. all of them once more, then none, then back */
	await type_key(page, "KeyA", ctrl);
	await type_key(page, "KeyD", ctrl);
	assert.equal(await notes(page), 4);
	await type_key(page, "Delete");
	assert.equal(await notes(page), 2);
	await type_key(page, "KeyZ", ctrl);
	assert.equal(await notes(page), 4);
	await type_key(page, "KeyY", ctrl);
	assert.equal(await notes(page), 2);
	assert.deepEqual(page.errors, []);
});

test("from the playhead on: tempo and meter, taken away again", async () =>
{
	const page = await open_game("tja");
	const set = (id: string, to: string): Promise<unknown> => cdp_eval(page,
		`(() => { const f = document.querySelector('#panel [data-id="${id}"]');
			f.value = "${to}"; f.dispatchEvent(new Event("change")); })()`);
	const changes = `[...document.querySelectorAll(
		'#panel [data-id^="go_"]')].map((e) => e.textContent)`;

	await type_key(page, "ArrowDown");
	for (let i = 0; i < 4; i++)
		await type_key(page, "ArrowRight");
	await new Promise((r) => setTimeout(r, 300));
	await set("bpm_here", "180");
	await set("speed", "1.5");
	assert.deepEqual(await cdp_eval(page, changes),
		["bar 1, beat 2: 180 BPM", "bar 1, beat 2: speed 1.5"]);
	await press(page, `#panel [data-id^="drop_t"]`);
	assert.deepEqual(await cdp_eval(page, changes),
		["bar 1, beat 2: speed 1.5"]);
	assert.deepEqual(page.errors, []);
});

test("a box around notes selects them, and only while it is drawn", async () =>
{
	const page = await open_game("mania");
	const [left, top] = await cdp_eval<number[]>(page, `(() => { const r =
		document.getElementById("board").getBoundingClientRect();
		return [r.left, r.top]; })()`);

	await type_key(page, "Home");
	await type_key(page, "Digit1");
	await type_key(page, "Digit4");
	await press(page, "[value=pick]");
	const hidden = `document.getElementById("band").hidden`;

	await cdp_drag(page, [left + 240, top + 24], [left + 90, top + 110],
		async () => assert.equal(await cdp_eval(page, hidden), false));
	assert.equal(await cdp_eval(page, hidden), true);
	assert.equal(await cdp_eval(page,
		`document.getElementById("picked").textContent`), ", 2 selected");
	assert.deepEqual(page.errors, []);
});

test("a branch: each way is written on its own, by the panel and the keys",
	async () =>
{
	/* 1. one note, then three ways through the section it is in */
	const page = await open_game("tja");

	await type_key(page, "Home");
	await type_key(page, "Enter");
	await press(page, "[data-id=branch_add]");
	assert.equal(await field(page, "way_shown"), "m");
	assert.equal(await field(page, "from_master"), "90");
	/* 2. W goes on to the normal way: one more there is only there */
	await type_key(page, "KeyW");
	assert.equal(await says(page), "the normal way is shown");
	await type_key(page, "Enter");
	assert.equal(await notes(page), 2);
	await type_key(page, "KeyW");
	assert.equal(await notes(page), 1);
	await type_key(page, "KeyW");
	await type_key(page, "KeyW");
	assert.equal(await notes(page), 2);
	/* 3. without the branch what is shown stays, and undo brings it back */
	await press(page, "[data-id=branch_drop]");
	assert.equal(await notes(page), 2);
	await type_key(page, "KeyW");
	assert.match(await says(page), /^no branches yet/);
	await press(page, "#undo");
	assert.equal(await field(page, "way_shown"), "n");
	assert.deepEqual(page.errors, []);
});

test("another game with the pointer on the board: the old note is gone",
	async () =>
{
	/* 1. a drum chart and one for catch */
	const page = await open_game("tja");

	await press(page, "#keep");
	await type_key(page, "Enter");
	await press(page, "#back");
	await press(page, "#back");
	await press(page, "[data-game=catch]");
	await press(page, "#next");
	await still(page);
	assert.equal(await cdp_eval(page, "document.body.dataset.page"), "notes");
	const [x, y] = await cdp_eval<number[]>(page, `(() => {
		const r = document.getElementById("board").getBoundingClientRect();
		return [r.left + r.width / 2, r.top + 40]; })()`);
	const turn = async (chart: number): Promise<void> =>
	{
		await cdp_call(page.browser, "Input.dispatchMouseEvent",
			{ type: "mouseMoved", x: x + chart, y }, page.session);
		await picture(page);
		await cdp_eval(page, `(() => {
			const list = document.getElementById("charts");
			list.selectedIndex = ${chart};
			list.dispatchEvent(new Event("change")); })()`);
		await picture(page);
	};

	/* 2. there and back, the pointer where a note would be written */
	await turn(0);
	await turn(1);
	assert.deepEqual(page.errors, []);
	assert.equal(await cdp_eval(page,
		`document.getElementById("charts").options.length`), 2);
});
