// In a real browser: playing, the volume and the tick.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cdp_click, cdp_drag, cdp_eval, cdp_wait } from "../cdp.ts";
import
{
	open_page, open_song, pick_file, use_browser, value,
} from "./song_page.ts";

use_browser();

test("it plays, follows a seek with one drawing loop, and rests", async () =>
{
	const page = await open_song();
	const label = `document.getElementById("play").textContent`;
	const frames = async (ms: number): Promise<number> =>
	{
		const from = await cdp_eval<number>(page, "frames_run");

		await new Promise((r) => setTimeout(r, ms));
		return await cdp_eval<number>(page, "frames_run") - from;
	};

	/* 1. idle, once the song is drawn in: nothing moves */
	await frames(1400);
	assert.equal(await frames(300), 0);
	/* 2. playing, after 5 seeks: a loop each would run 5 times as often.
	 * Each frame of the loop asks for one paint: two calls a screen frame */
	await cdp_eval(page, `document.getElementById("play").click()`);
	const one = await frames(400);

	for (let i = 0; i < 5; i++)
		await cdp_click(page, 300 + i * 40, 400);
	const after_seeks = await frames(400);

	assert.equal(await cdp_eval(page, label), "pause");
	assert.ok(one > 5 && after_seeks < one * 2, `${one}, ${after_seeks}`);
	/* 3. paused: nothing again */
	await cdp_eval(page, `document.getElementById("play").click()`);
	assert.equal(await cdp_eval(page, label), "play");
	await frames(100);
	assert.equal(await frames(300), 0);
	assert.deepEqual(page.errors, []);
});

test("the knob turns the volume, and the meter shows it", async () =>
{
	const page = await open_song();
	/* the most lamps lit in 0.9 s, looked at every frame: a click is short */
	const most_lit = (): Promise<number> => cdp_eval(page, `new Promise((d) =>
	{
		const from = performance.now(), seen = [];
		const look = () =>
		{
			seen.push(document.querySelectorAll("#meter .lit").length);
			if (performance.now() - from < 900)
				requestAnimationFrame(look);
			else
				d(Math.max(...seen));
		};
		look();
	})`);
	const [x, y] = await cdp_eval<number[]>(page, `(() => {
		const r = document.getElementById("knob").getBoundingClientRect();
		return [r.x + r.width / 2, r.y + r.height / 2];
	})()`);

	/* 1. dragged up: to the end, and no further. A drag that starts on the
	 * track is not the knob's, nor a click that moves the playhead */
	assert.equal(await most_lit(), 0);
	await cdp_drag(page, [x, y + 200], [x, y]);
	assert.equal(await value(page, "volume"), 80);
	await cdp_drag(page, [x, y], [x + 200, y]);
	assert.equal(await value(page, "volume"), 100);
	await cdp_eval(page, `document.getElementById("play").click()`);
	/* a busy computer starts the sound late */
	await cdp_wait(page, `document.querySelector("#meter .lit") !== null`);
	const loud = await most_lit();

	/* 2. down 80 px: half; the meter follows */
	await cdp_drag(page, [x, y], [x, y + 80]);
	assert.equal(await value(page, "volume"), 50);
	await new Promise((r) => setTimeout(r, 150));
	const half = await most_lit();

	assert.ok(half > 0 && half < loud, `${loud} lamps, then ${half}`);
	/* 3. off is dark, and so is a pause */
	await cdp_drag(page, [x, y], [x, y + 200]);
	await new Promise((r) => setTimeout(r, 150));
	assert.equal(await most_lit(), 0);
	await cdp_drag(page, [x, y], [x + 200, y]);
	await cdp_eval(page, `document.getElementById("play").click()`);
	assert.equal(await most_lit(), 0);
	assert.deepEqual(page.errors, []);
});

test("the small knob turns the ticks and not the song", async () =>
{
	/* the page's own gains: the first is everything's, the second the tick's */
	const page = await open_page(`
		window.gains = [];
		const make = BaseAudioContext.prototype.createGain;
		BaseAudioContext.prototype.createGain = function ()
		{
			const gain = make.call(this);
			window.gains.push(gain);
			return gain;
		};`);

	await pick_file(page, "song.wav");
	await cdp_wait(page, `!document.getElementById("tools").disabled`);
	const [x, y] = await cdp_eval<number[]>(page, `(() => {
		const r = document.getElementById("tick_knob").getBoundingClientRect();
		return [r.x + r.width / 2, r.y + r.height / 2];
	})()`);

	await cdp_drag(page, [x, y], [x + 200, y]);
	await cdp_eval(page, `document.getElementById("play").click()`);
	await cdp_wait(page, "gains.length > 2");
	const levels = (): Promise<number[]> =>
		cdp_eval(page, "gains.slice(0, 2).map((g) => g.gain.value)");
	const [all, tick] = await levels();

	assert.equal(tick, 1);
	await cdp_drag(page, [x, y], [x, y + 200]);
	await cdp_wait(page, "gains[1].gain.value < 0.001");
	assert.equal((await levels())[0], all);
	assert.equal(await cdp_eval(page, `document.getElementById("tick_icon")
		.classList.contains("off")`), true);
	assert.deepEqual(page.errors, []);
});
