// In a real browser: the page before there is a song.
import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	TRACE_DOT_S, TRACE_MIDDLE, TRACE_ROUND_S, TRACE_TAIL_S,
} from "../../../ui/track/index.ts";
import { cdp_eval, cdp_wait } from "../cdp.ts";
import { TRACK, open_page, pick_file, use_browser } from "./song_page.ts";

use_browser();

test("a file that is not audio says so", async () =>
{
	const page = await open_page();

	await pick_file(page, "not_audio.ogg");
	await cdp_wait(page, `document.getElementById("status").textContent
		=== "this browser cannot play that file"`);
	assert.equal(await cdp_eval(page,
		`document.getElementById("tools").disabled`), true);
});

test("a detector that cannot load says so, and lets the numbers go", async () =>
{
	/* they stayed at zero for ever once */
	const page = await open_page(`const real = window.Worker;
		window.Worker = function () { return new real("gone.js"); };`);

	await pick_file(page, "song.wav");
	await cdp_wait(page, `document.getElementById("status").textContent
		.startsWith("the detector could not start")`, 6000);
	assert.equal(await cdp_eval(page,
		`document.getElementById("bpm").valueAsNumber`), 120);
});

test("between two bursts there is a dot, and nothing around it", async () =>
{
	/* a zero-length line is not drawn: the dot was missing once */
	const page = await open_page();
	const rest_ms = [TRACE_TAIL_S * 1000 + 25, TRACE_DOT_S * 1000 - 40];
	const [frames, stray, dot] = await cdp_eval<number[]>(page, `
	new Promise((d) =>
	{
		const c = ${TRACK}, g = c.getContext("2d"), seen = [];
		const look = (now) =>
		{
			const at = now % ${TRACE_ROUND_S * 1000};
			const y = Math.round(c.height * ${TRACE_MIDDLE});

			if (now > ${TRACE_ROUND_S * 1000} && at > ${rest_ms[0]})
			{
				/* a band where the dot's light ends, 66 to 130 px under */
				const part = g.getImageData(
					c.width / 2 - 130, y + 66, 260, 64).data;

				seen.push(part.filter(
					(v, i) => i % 4 !== 3 && v > 26).length);
			}
			if (now > ${TRACE_ROUND_S * 1000} && at > ${rest_ms[1]})
				d([seen.length, Math.max(...seen),
					g.getImageData(c.width / 2, y, 1, 1).data[1]]);
			else
				requestAnimationFrame(look);
		};
		requestAnimationFrame(look);
	})`);

	assert.ok(frames > 5, `${frames} frames looked at`);
	assert.equal(stray, 0);
	assert.ok(dot > 200, `the dot is ${dot} bright`);
	assert.deepEqual(page.errors, []);
});
