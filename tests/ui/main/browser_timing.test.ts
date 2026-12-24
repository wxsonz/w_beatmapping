// In a real browser: the timing found, dragged, zoomed, typed and rolled.
import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	cdp_call, cdp_click, cdp_drag, cdp_eval, cdp_wait,
} from "../cdp.ts";
import type { t_page } from "../cdp.ts";
import { SONG, TRACK, open_song, use_browser, value } from "./song_page.ts";

use_browser();

function wheel(page: t_page, x: number, delta: number, ctrl: boolean)
	: Promise<unknown>
{
	return cdp_call(page.browser, "Input.dispatchMouseEvent", {
		type: "mouseWheel", x, y: 400, deltaX: 0, deltaY: delta,
		modifiers: ctrl ? 2 : 0,
	}, page.session);
}

/* where bar 1 is in the window, from the scroll bar: it starts half a screen
 * before the song */
async function bar_one_x(page: t_page, sample: number): Promise<number>
{
	const [min, start, width, left] = await cdp_eval<number[]>(page, `(() => {
		const bar = document.getElementById("scroll");
		return [Number(bar.min), bar.valueAsNumber, ${TRACK}.clientWidth,
			${TRACK}.getBoundingClientRect().left];
	})()`);

	return Math.round(left + (sample - start) / ((-2 * min) / width));
}

test("a song is timed by itself, then by hand", async () =>
{
	/* 1. found: the BPM, and the first beat to a few ms */
	const page = await open_song();
	const width = await cdp_eval<number>(page, `${TRACK}.clientWidth`);
	const per_px = (SONG.secs * SONG.rate) / width;

	assert.equal(await value(page, "bpm"), SONG.bpm);
	const found_ms = await value(page, "offset");

	assert.ok(Math.abs(found_ms - 500) < 12, `offset ${found_ms} ms`);
	/* both are marked with how sure they are, until one is changed */
	const marked = (): Promise<boolean[]> => cdp_eval(page,
		`["offset", "bpm"].map((id) => !document.querySelector(
			"#" + id + "_field .mark").hidden)`);

	assert.deepEqual(await marked(), [true, true]);
	assert.match(await cdp_eval(page, `document.querySelector(
		"#bpm_field .mark").ariaLabel`), /^(sure|likely|unsure), \d\d?%$/);
	/* 2. bar 1 dragged 100 px to the right */
	const x = await bar_one_x(page, (found_ms / 1000) * SONG.rate);

	await cdp_drag(page, [x, 400], [x + 100, 400]);
	const want_ms = found_ms + (100 * per_px * 1000) / SONG.rate;
	const got_ms = await value(page, "offset");

	assert.ok(Math.abs(got_ms - want_ms) < 0.1, `${got_ms}, not ${want_ms}`);
	assert.deepEqual(await marked(), [false, true]);
	/* by its tag, back to where it was: 40 px right of the line, near the
	 * top of the screen */
	const top = await cdp_eval<number>(page,
		`${TRACK}.getBoundingClientRect().top`);

	await cdp_drag(page, [x + 140, top + 38], [x + 40, top + 38]);
	const back_ms = await value(page, "offset");

	assert.ok(Math.abs(back_ms - found_ms) < 0.1, `${back_ms} by the tag`);
	/* 3. typed: held to a whole sample */
	await cdp_eval(page, `const offset = document.getElementById("offset");
		offset.value = "123.456";
		offset.dispatchEvent(new Event("change"))`);
	const sample = Math.round(0.123456 * SONG.rate);

	assert.equal(await value(page, "offset"),
		Number(((sample * 1000) / SONG.rate).toFixed(3)));
	assert.equal(await value(page, "bpm"), SONG.bpm);
	/* after a long intro it still fits its readout, on a small screen too */
	for (const width of [1700, 1681, 1600, 1520, 1501, 1440, 1421, 1280])
	{
		await cdp_call(page.browser, "Emulation.setDeviceMetricsOverride",
			{ width, height: 800, deviceScaleFactor: 1, mobile: false },
			page.session);
		assert.ok(await cdp_eval(page, `(() => {
			const offset = document.getElementById("offset");
			offset.value = "12305.964";
			return offset.scrollWidth <= offset.clientWidth;
		})()`), `the offset is cut off at ${width}`);
		/* and the control row is one row: its last key is beside its first */
		assert.ok(await cdp_eval(page, `(() => {
			const at = (id) => document.getElementById(id)
				.getBoundingClientRect().bottom;
			return Math.abs(at("detect") - at("undo")) < 20;
		})()`), `the control row wraps at ${width}`);
	}
	/* 4. emptied: the old value comes back */
	await cdp_eval(page, `const bpm = document.getElementById("bpm");
		bpm.value = "";
		bpm.dispatchEvent(new Event("change"))`);
	assert.equal(await value(page, "bpm"), SONG.bpm);
	assert.deepEqual(page.errors, []);
});

test("zoomed in, one pixel moves bar 1 by less than a sample", async () =>
{
	/* 1. all the way in, aiming at bar 1 again after each step */
	const page = await open_song();
	const offset_smp = async (): Promise<number> =>
		Math.round((await value(page, "offset") * SONG.rate) / 1000);
	const was = await offset_smp();
	let x = await bar_one_x(page, was);

	for (let i = 0; i < 12; i++)
	{
		await wheel(page, x, -500, true);
		x = await bar_one_x(page, was);
	}
	/* each sample is a dot, brighter than the line halfway to the next */
	const [dot, between] = await cdp_eval<number[]>(page, `(() => {
		const c = ${TRACK}, k = c.width / c.clientWidth;
		const x = ${x} - c.getBoundingClientRect().left;
		const g = c.getContext("2d");
		return [100, 110].map((dx) => Math.max(...g.getImageData(
			Math.round((x + dx) * k), 60, 1, c.height - 60).data
			.filter((_, i) => i % 4 === 1)));
	})()`);

	assert.ok(dot > between + 60, `dot ${dot}, line ${between}`);
	/* 2. 40 px are 2 samples */
	await cdp_drag(page, [x, 400], [x + 40, 400]);
	assert.equal(await offset_smp() - was, 2);
	/* 3. the wheel scrolls and the offset stays */
	const at = await value(page, "scroll");

	await wheel(page, x, 300, false);
	await cdp_wait(page,
		`document.getElementById("scroll").valueAsNumber > ${at}`);
	assert.equal(await offset_smp() - was, 2);
	assert.deepEqual(page.errors, []);
});

test("detecting takes both numbers to zero, up again, and blinks", async () =>
{
	const page = await open_song();
	const is_blinking = `["offset", "bpm"].every((id) =>
		document.getElementById(id).getAnimations().length > 0)`;

	/* 1. a timing set wrong by hand */
	await cdp_wait(page, `!${is_blinking}`, 4000);
	await cdp_eval(page, `for (const id of ["offset", "bpm"])
	{
		document.getElementById(id).value = "77";
		document.getElementById(id).dispatchEvent(new Event("change"));
	}`);
	/* 2. every number shown from the click to the blink */
	const seen = await cdp_eval<number[][]>(page, `new Promise((d) =>
	{
		const all = [];
		const look = () =>
		{
			all.push(["offset", "bpm"].map((id) =>
				Math.round(document.getElementById(id).valueAsNumber)));
			if (${is_blinking})
				d(all);
			else
				requestAnimationFrame(look);
		};
		document.getElementById("detect").click();
		look();
	})`);

	for (const [k, found] of [500, SONG.bpm].entries())
	{
		const one = seen.map((v) => v[k]), zero = one.indexOf(0);
		const up = one.slice(zero);

		assert.equal(one[0], 77);
		assert.ok(zero > 0, "never at zero");
		assert.ok(up.every((v, i) => i === 0 || v >= up[i - 1]), "fell back");
		assert.ok(new Set(up).size > 5, "it did not climb");
		assert.ok(Math.abs(up[up.length - 1] - found) < 12);
	}
	assert.deepEqual(page.errors, []);
});

test("the wheel and the strip step the BPM and the offset", async () =>
{
	const page = await open_song();
	const middle = (at: string): Promise<[number, number]> =>
		cdp_eval(page, `(() => {
			const r = document.querySelector("${at}").getBoundingClientRect();
			return [r.x + r.width / 2, r.y + r.height / 2];
		})()`);
	const roll = async (id: string, up: number, shift: boolean)
		: Promise<number> =>
	{
		const was = await value(page, id), [x, y] = await middle(`#${id}`);

		await cdp_call(page.browser, "Input.dispatchMouseEvent", {
			type: "mouseWheel", x, y, deltaX: 0, deltaY: -120 * up,
			modifiers: shift ? 8 : 0,
		}, page.session);
		await cdp_wait(page, `document.getElementById("${id}")
			.valueAsNumber !== ${was}`);
		return await value(page, id) - was;
	};

	/* 1. one notch is one step, a tenth with Shift */
	assert.equal(await roll("bpm", 1, false), 1);
	assert.equal(await roll("bpm", -1, false), -1);
	assert.ok(Math.abs(await roll("bpm", 1, true) - 0.1) < 1e-6);
	assert.ok(Math.abs(await roll("offset", 1, false) - 1) < 0.05);
	assert.ok(Math.abs(await roll("offset", -1, true) + 0.1) < 0.05);
	/* 2. the strip dragged up 20 px: 4 steps */
	const was = await value(page, "bpm");
	const [x, y] = await middle("#bpm_field .strip");

	await cdp_drag(page, [x, y], [x, y - 20]);
	assert.ok(Math.abs(await value(page, "bpm") - was - 4) < 1e-6);
	assert.deepEqual(page.errors, []);
});

test("bar 1 snaps to the playhead, dragged near it or by one key", async () =>
{
	/* 1. a click puts the playhead somewhere; bar 1 dragged near is on it */
	const page = await open_song();
	const offset_smp = async (): Promise<number> =>
		Math.round((await value(page, "offset") * SONG.rate) / 1000);
	const from = await bar_one_x(page, await offset_smp());
	const to = from + 200;

	await cdp_click(page, to, 400);
	await cdp_drag(page, [from, 400], [to - 40, 400]);
	const near = await offset_smp(), at = await bar_one_x(page, near);

	assert.ok(Math.abs(at - (to - 40)) < 2, "too far away to snap");
	await cdp_drag(page, [at, 400], [to - 6, 400]);
	const on_it = await offset_smp();

	assert.ok(Math.abs(await bar_one_x(page, on_it) - to) < 0.6);
	/* 2. the key does the same, to the sample; undo brings it back */
	await cdp_click(page, to + 90, 400);
	await cdp_eval(page, `document.getElementById("here").click()`);
	const there = await offset_smp();

	assert.ok(Math.abs(await bar_one_x(page, there) - (to + 90)) < 0.6);
	await cdp_eval(page, `document.getElementById("undo").click()`);
	assert.equal(await offset_smp(), on_it);
	/* 3. with Shift it goes past without a stop */
	for (const [type, x] of [["mousePressed", to], ["mouseMoved", to + 84],
		["mouseReleased", to + 84]] as const)
		await cdp_call(page.browser, "Input.dispatchMouseEvent", { type, x,
			y: 400, button: "left", clickCount: 1, modifiers: 8 },
		page.session);
	const free = await bar_one_x(page, await offset_smp());

	assert.ok(Math.abs(free - (to + 84)) < 2, `${free - to}`);
	assert.deepEqual(page.errors, []);
});
