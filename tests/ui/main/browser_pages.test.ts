// In a real browser: the page's own tooltips, the game, then the sections.
import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	cdp_call, cdp_click, cdp_drag, cdp_eval, cdp_wait,
} from "../cdp.ts";
import type { t_page } from "../cdp.ts";
import
{
	SONG, TRACK, open_song, pick_game, still, use_browser, value,
} from "./song_page.ts";

use_browser();

const RIBBON_Y = 38;

function press(page: t_page, what: string): Promise<unknown>
{
	return cdp_eval(page, `document.querySelector('${what}').click()`);
}

/* the ids or games of what a person can see, of these */
function seen(page: t_page, what: string): Promise<string[]>
{
	return cdp_eval(page, `[...document.querySelectorAll('${what}')]
		.filter((e) => e.checkVisibility({ visibilityProperty: true }))
		.map((e) => e.id || e.dataset.game)`);
}

function count(page: t_page): Promise<number>
{
	return cdp_eval(page, `Number(document.getElementById("count").value)`);
}

/* where a bar starts on the ribbon, with the whole song in view */
async function ribbon_at(page: t_page): Promise<(bar: number) =>
	[number, number]>
{
	const offset_s = await value(page, "offset") / 1000;
	const [left, top, width] = await cdp_eval<number[]>(page, `(() => {
		const r = ${TRACK}.getBoundingClientRect();
		return [r.left, r.top, r.width];
	})()`);
	const bar_s = 240 / SONG.bpm;

	return (bar) => [
		Math.round(left + ((offset_s + bar * bar_s) / SONG.secs) * width),
		Math.round(top + RIBBON_Y)];
}

async function click_at(page: t_page, at: [number, number]): Promise<void>
{
	await cdp_drag(page, at, at);
}

test("tip B1-B3 the page's own tooltip, inside the window", async () =>
{
	const page = await open_song();

	assert.equal(await cdp_eval(page,
		`document.querySelectorAll("[title]").length`), 0);
	for (const what of ["#detect", "#knob", "#bpm_field .mark"])
	{
		const [x, y, text] = await cdp_eval<[number, number, string]>(page,
			`(() => { const e = document.querySelector("${what}");
				const r = e.getBoundingClientRect();
				return [r.left + r.width / 2, r.top + r.height / 2,
					e.dataset.tip]; })()`);
		const move = { type: "mouseMoved", x, y };

		await cdp_call(page.browser, "Input.dispatchMouseEvent", move,
			page.session);
		const [is_on, says, is_in] = await cdp_eval<unknown[]>(page, `(() => {
			const tip = document.getElementById("tip");
			const r = tip.getBoundingClientRect();
			return [tip.classList.contains("on"), tip.textContent,
				r.left >= 0 && r.right <= innerWidth && r.top >= 0
					&& r.bottom <= innerHeight]; })()`);

		assert.deepEqual([is_on, says, is_in], [true, text, true], what);
	}
	await cdp_call(page.browser, "Input.dispatchMouseEvent",
		{ type: "mouseMoved", x: 600, y: 400 }, page.session);
	assert.equal(await cdp_eval(page,
		`document.getElementById("tip").classList.contains("on")`), false);
});

test("the game is asked for, then the song is cut", async () =>
{
	/* 1. next asks for the game, and goes no further without one */
	const page = await open_song();
	const nav = "#back, #next, #detect, #every, #find,"
		+ "#auto, #keep, [data-game]";

	assert.deepEqual(await seen(page, nav), ["detect", "next"]);
	await press(page, "#next");
	assert.deepEqual(await seen(page, nav),
		["osu", "taiko", "catch", "mania", "tja", "jubeat", "maimai", "sdvx",
			"back", "next"]);
	assert.equal(await cdp_eval(page,
		`document.getElementById("next").disabled`), true);
	/* what is not ready is dimmer, and says so when pointed at */
	assert.deepEqual(await cdp_eval(page, `[...document.querySelectorAll(
		"[data-game]")].filter((e) => !e.dataset.tip?.startsWith("WIP")
			&& getComputedStyle(e.querySelector("svg")).opacity === "1")
		.map((e) => e.dataset.game)`), ["taiko", "tja"]);
	assert.deepEqual(await cdp_eval(page, `[...document.querySelectorAll(
		"[data-game][data-tip^=WIP]")].filter((e) =>
			getComputedStyle(e.querySelector("svg")).opacity < 0.5)
		.map((e) => e.dataset.game)`),
		["osu", "catch", "mania", "jubeat", "maimai", "sdvx"]);
	/* and asks before it is chosen: a no changes nothing */
	const wip = `document.getElementById("wip").open`;

	await press(page, "[data-game=osu]");
	assert.equal(await cdp_eval(page, wip), true);
	await press(page, "#wip [data-close]");
	assert.deepEqual([await cdp_eval(page, wip), await cdp_eval(page,
		`document.body.dataset.page`), await cdp_eval(page,
		`document.getElementById("next").disabled`)], [false, "game", true]);
	/* a yes is asked for again as long as nothing is written */
	await pick_game(page, "osu");
	await press(page, "#back");
	await press(page, "[data-game=osu]");
	assert.equal(await cdp_eval(page, wip), true);
	await press(page, "#wip [data-close]");
	/* 2. a game leads to the sections: 13 bars, so 8 and 5 */
	await pick_game(page, "taiko");
	assert.deepEqual(await seen(page, nav),
		["every", "find", "auto", "keep", "back", "next"]);
	assert.equal(await cdp_eval(page,
		`document.getElementById("game").textContent`), "osu!taiko");
	await press(page, "#keep");
	assert.deepEqual(await seen(page, "#auto, #keep"), []);
	assert.equal(await count(page), 2);
	/* 3. the scissors cut anywhere on the strip, the tape joins */
	const at = await ribbon_at(page);

	await click_at(page, [at(4)[0], at(4)[1] + 60]);
	assert.equal(await count(page), 3);
	await press(page, "[value=join]");
	await click_at(page, [at(4)[0] + 20, at(4)[1]]);
	assert.equal(await count(page), 2);
	await press(page, "[value=cut]");
	/* 4. a cut dragged from bar 8 to bar 6 is there, and no longer at 8 */
	await cdp_drag(page, at(8), at(6));
	assert.equal(await count(page), 2);
	await press(page, "[value=join]");
	await click_at(page, at(6));
	assert.equal(await count(page), 1);
	/* undone one by one: the join, all of the drag, the two clicks,
	 * and back to the question */
	for (const left of [2, 2, 3, 2])
	{
		await press(page, "#undo");
		assert.equal(await count(page), left);
	}
	await press(page, "#undo");
	assert.deepEqual(await seen(page, "#auto, #keep"), ["auto", "keep"]);
	/* 5. nothing runs while nothing changes */
	const frames = `new Promise((r) => setTimeout(() => {
		const before = window.frames_run;
		setTimeout(() => r(window.frames_run - before), 300); }, 100))`;

	assert.equal(await cdp_eval(page, frames), 0);
	/* 6. back keeps the game, and bar 1 can be dragged again */
	await press(page, "#back");
	assert.equal(await cdp_eval(page, `document.querySelector(
		"[data-game=taiko]").ariaPressed`), "true");
	assert.equal(await cdp_eval(page, frames), 0);
	await press(page, "#back");
	const before = await value(page, "offset");

	await cdp_drag(page, at(0), [at(0)[0] + 50, at(0)[1]]);
	assert.ok(await value(page, "offset") > before + 100);
	assert.deepEqual(page.errors, []);
});

function type_key(page: t_page, code: string, ctrl = false): Promise<unknown>
{
	return cdp_eval(page, `document.body.dispatchEvent(new KeyboardEvent(
		"keydown", { code: "${code}", ctrlKey: ${ctrl}, bubbles: true }))`);
}

test("the sections' tools: a length, a search, cuts by ear", async () =>
{
	/* 1. another length: rolled, it doubles or halves; typed, it is that */
	const page = await open_song();

	await press(page, "#next");
	await pick_game(page, "tja");
	await cdp_eval(page, `document.getElementById("every_field").dispatchEvent(
		new WheelEvent("wheel", { deltaY: 100, cancelable: true }))`);
	assert.deepEqual([await value(page, "every"), await count(page)], [4, 4]);
	await cdp_eval(page, `const every = document.getElementById("every");
		every.value = "5"; every.dispatchEvent(new Event("change"))`);
	assert.equal(await count(page), 3);
	/* 2. down goes to bar 1, then to the cut at bar 6, where Enter does
	 * nothing; to listen from bar 8 moves on, and there Enter cuts */
	await type_key(page, "ArrowDown");
	await type_key(page, "ArrowDown");
	await type_key(page, "Enter");
	assert.equal(await count(page), 3);
	const at = await ribbon_at(page), [x, y] = at(7);

	await type_key(page, "KeyV");
	await click_at(page, [x, y + 60]);
	await type_key(page, "Space");
	assert.equal(await count(page), 3);
	await type_key(page, "Enter");
	assert.equal(await count(page), 4);
	await type_key(page, "KeyJ");
	await click_at(page, at(7));
	assert.equal(await count(page), 3);
	/* 3. a search ends with its key free again, and can be undone */
	const find = `document.getElementById("find")`;

	await press(page, "#find");
	assert.equal(await cdp_eval(page, `${find}.disabled`), true);
	await cdp_wait(page, `!${find}.disabled`, 5000);
	assert.match(await cdp_eval(page,
		`document.getElementById("status").textContent`), /^cut where/);
	await type_key(page, "KeyZ", true);
	assert.equal(await count(page), 3);
	assert.deepEqual(page.errors, []);
});

test("auto sectionize: they fall, are arranged, and play", async () =>
{
	/* 1. the question, answered: many frames, then none */
	const page = await open_song();
	const frames = (ms: number): Promise<number> => cdp_eval(page,
		`new Promise((r) => { const from = window.frames_run;
			setTimeout(() => r(window.frames_run - from), ${ms}); })`);

	await press(page, "#next");
	await pick_game(page, "osu");
	await press(page, "#auto");
	await cdp_wait(page, `document.body.classList.contains("is-cut")`, 5000);
	assert.ok(await frames(500) > 5);
	await new Promise((r) => setTimeout(r, 2200));
	assert.equal(await frames(300), 0);
	/* 2. arranged: each has its own picture, and only one key is down */
	const picture = `document.getElementById("board").toDataURL()`;
	const seen_ones = new Set<string>([await cdp_eval(page, picture)]);

	for (const kind of ["boxes", "line"])
	{
		await press(page, `#arrange [value=${kind}]`);
		await new Promise((r) => setTimeout(r, 600));
		seen_ones.add(await cdp_eval(page, picture));
		assert.equal(await cdp_eval(page, `document.querySelector(
			"#arrange [aria-pressed=true]").value`), kind);
	}
	assert.equal(seen_ones.size, 3);
	/* on a small screen the keys stay in one row, and the strip is whole */
	const per_px = `(() => { const s = document.getElementById("scroll");
		return -2 * Number(s.min) / ${TRACK}.clientWidth; })()`;

	await cdp_call(page.browser, "Emulation.setDeviceMetricsOverride",
		{ width: 1280, height: 760, deviceScaleFactor: 1, mobile: false },
		page.session);
	await cdp_wait(page, `Math.abs(${per_px} * ${TRACK}.clientWidth
		- ${SONG.secs * SONG.rate}) < 2 && innerWidth === 1280`, 3000);
	assert.ok(await cdp_eval(page, `Math.abs(
		document.getElementById("cut_tools").getBoundingClientRect().top
		- document.getElementById("find").getBoundingClientRect().top) < 2`));
	/* 3. to listen, a click on a section plays it; Space pauses */
	await press(page, "[value=listen]");
	const [x, y] = await cdp_eval<[number, number]>(page, `(() => {
		const r = document.getElementById("board").getBoundingClientRect();
		return [r.left + 60, r.top + r.height / 2 + 20]; })()`);
	const plays = `document.getElementById("play").ariaPressed`;

	await click_at(page, [x, y]);
	assert.equal(await cdp_eval(page, plays), "true");
	await type_key(page, "Space");
	assert.equal(await cdp_eval(page, plays), "false");
	assert.deepEqual(page.errors, []);
});

test("the questions dance on the song's beats, and end", async () =>
{
	/* 1. on its own time at first: a bar of 150 BPM is 1600 ms */
	const page = await open_song();
	const dance = `document.getElementById("haze").getAnimations()`;

	await press(page, "#next");
	assert.equal(await cdp_eval(page,
		`${dance}[0].effect.getTiming().duration`), 240000 / SONG.bpm);
	/* 2. with the song: knocked out of time, the haze is back with the icons
	 * at once. A real click first, or the browser plays no sound */
	const apart = (wait_ms: number): Promise<number> => cdp_eval(page,
		`new Promise((r) => setTimeout(() => {
			const icon = document.querySelector("#game_row .shine");
			const [a, b] = [${dance}[0], icon.getAnimations()[0]].map(
				(one) => one.currentTime % 1600);
			const off = Math.abs(a - b);
			r(Math.min(off, 1600 - off)); }, ${wait_ms}))`);
	const knock = `${dance}[0].currentTime += 700`;

	await cdp_eval(page, knock);
	assert.ok(await apart(150) > 600);
	const [x, y] = await cdp_eval<[number, number]>(page, `(() => {
		const r = document.getElementById("play").getBoundingClientRect();
		return [r.left + 20, r.top + 20]; })()`);

	await click_at(page, [x, y]);
	assert.ok(await apart(400) < 45);
	await cdp_eval(page, knock);
	assert.ok(await apart(150) < 45);
	/* 3. the next question dances too, and an answer ends it */
	await pick_game(page, "osu");
	const more = `document.querySelector("#prompt .haze").getAnimations()`;

	assert.equal(await cdp_eval(page, `${more}.length`), 1);
	await press(page, "#keep");
	assert.equal(await cdp_eval(page, `${more}.length`), 0);
	assert.deepEqual(page.errors, []);
});

test("sections have names, and a press on one gives it another", async () =>
{
	/* 1. the song's form is found by itself once it is cut */
	const page = await open_song();
	const form = `document.getElementById("form").textContent`;

	await press(page, "#next");
	await pick_game(page, "taiko");
	await press(page, "#keep");
	await cdp_wait(page, `${form} !== ""`);
	await still(page);
	/* 2. by the key: the section of the playhead */
	await type_key(page, "Digit2");
	assert.match(await cdp_eval(page, form), /^verse/);
	/* 3. by a press on its head: the next name; undo takes it back */
	const [left, top] = await cdp_eval<number[]>(page, `(() => { const r =
		document.getElementById("board").getBoundingClientRect();
		return [r.left, r.top]; })()`);

	await cdp_click(page, left + 40, top + 40);
	assert.match(await cdp_eval(page, form), /^break/);
	assert.equal(await count(page), 2);
	await press(page, "#undo");
	assert.match(await cdp_eval(page, form), /^verse/);
	assert.deepEqual(page.errors, []);
});
