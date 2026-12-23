// In a real browser, with thousands of notes: what is drawn is counted, not
// timed, so that a busy computer does not fail it.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { games_note } from "../../../core/games/index.ts";
import { project_pack } from "../../../core/project/index.ts";
import { zip_write } from "../../../core/zip/index.ts";
import { BEAT_TICKS } from "../../../shared/index.ts";
import { session_chart } from "../../../ui/session/index.ts";
import { cdp_call, cdp_eval, cdp_wait } from "../cdp.ts";
import type { t_page } from "../cdp.ts";
import
{
	SONG, open_page, open_song, page_dir, pick_file, use_browser,
} from "./song_page.ts";

use_browser();

const NOTES = 3000;
const BEATS = 45;
/* calls a frame may make beside the board's own notes: the lane with what is
 * on it, the strip, the lamps */
const CALLS_MOST = 1500;
/* what the page may weigh, all it needs together, bytes */
const PAGE_MOST = 330_000;
/* every frame, and every call that puts something on a canvas */
const COUNT_CALLS = `
	window.frames_run = 0;
	window.calls_made = 0;
	const raf = window.requestAnimationFrame.bind(window);
	window.requestAnimationFrame = (f) =>
		raf((t) => { window.frames_run++; f(t); });
	for (const C of [CanvasRenderingContext2D,
		OffscreenCanvasRenderingContext2D])
		for (const name of ["fill", "stroke", "fillRect", "drawImage",
			"fillText"])
		{
			const own = C.prototype[name];
			C.prototype[name] = function (...a)
			{
				window.calls_made++;
				return own.apply(this, a);
			};
		}`;

function type_key(page: t_page, code: string): Promise<unknown>
{
	return cdp_eval(page, `document.body.dispatchEvent(new KeyboardEvent(
		"keydown", { code: "${code}", bubbles: true }))`);
}

function press(page: t_page, what: string): Promise<unknown>
{
	return cdp_eval(page, `document.querySelector('${what}').click()`);
}

/* frames and calls while `ms` pass */
function counted(page: t_page, ms: number)
	: Promise<{ frames: number; calls: number }>
{
	return cdp_eval(page, `new Promise((r) => {
		const from = window.frames_run, calls = window.calls_made;
		setTimeout(() => r({ frames: window.frames_run - from,
			calls: window.calls_made - calls }), ${ms}); })`);
}

/* a work with a drum chart that is far too full */
function write_full(): void
{
	/* 1. its notes, one straight after the other */
	const notes = Array.from({ length: NOTES }, (_, i) => games_note({
		kind: i % 3 ? "don" : "ka",
		at: Math.round((i * BEATS * BEAT_TICKS) / NOTES) }));
	const work = project_pack({ at: 0,
		meta: { title: "Full", artist: "", creator: "", tags: "",
			preview: -1 },
		timing: { offset: SONG.first_s * SONG.rate, bpm: SONG.bpm },
		cutting: { every: 8, own: null, is_said: true },
		charts: [{ ...session_chart("1", "taiko"), notes }] });

	/* 2. with its song in one file */
	writeFileSync(join(page_dir(), "full.wod"), zip_write([
		{ name: "work.json", bytes: new TextEncoder().encode(work) },
		{ name: "song.wav", bytes:
			new Uint8Array(readFileSync(join(page_dir(), "song.wav"))) }]));
}

test("thousands of notes: playing and pointing do not draw them all",
	async () =>
{
	/* 1. open, all of it on the board */
	const page = await open_page(COUNT_CALLS);

	write_full();
	await pick_file(page, "full.wod");
	await cdp_wait(page, `document.body.dataset.page === "notes"`, 8000);
	await new Promise((r) => setTimeout(r, 500));
	assert.equal(await cdp_eval(page,
		`Number(document.getElementById("note_count").value)`), NOTES);
	/* 2. a frame while it plays */
	await type_key(page, "Space");
	const plays = await counted(page, 1000);

	await type_key(page, "Space");
	assert.ok(plays.frames > 10, JSON.stringify(plays));
	assert.ok(plays.calls / plays.frames < CALLS_MOST, JSON.stringify(plays));
	/* 3. a frame while the pointer goes over the board */
	const [x, y, w] = await cdp_eval<number[]>(page, `(() => {
		const r = document.getElementById("board").getBoundingClientRect();
		return [r.left, r.top + r.height / 2, r.width]; })()`);

	await new Promise((r) => setTimeout(r, 200));
	const pointing = counted(page, 600);

	for (let i = 0; i < 20; i++)
		await cdp_call(page.browser, "Input.dispatchMouseEvent", { y,
			type: "mouseMoved", x: x + w * (0.2 + i / 40) }, page.session);
	const { frames, calls } = await pointing;

	assert.ok(calls / Math.max(1, frames) < CALLS_MOST, `${calls}/${frames}`);
	/* 4. and none at rest */
	assert.equal((await counted(page, 400)).frames, 0);
	assert.deepEqual(page.errors, []);
});

test("every page rests: no frame while nothing changes", async () =>
{
	/* 1. from the timing to the files, without the questions: they dance */
	const page = await open_song();
	const rests = async (what: string): Promise<void> =>
	{
		await cdp_wait(page, `new Promise((r) => {
			const from = window.frames_run;
			setTimeout(() => r(window.frames_run === from), 300); })`, 6000);
		assert.equal(await cdp_eval(page, "document.body.dataset.page"), what);
	};

	await rests("timing");
	await press(page, "#next");
	await press(page, "[data-game=sdvx]");
	await press(page, "#next");
	await rests("notes");
	await press(page, "#next");
	await rests("export");
	assert.deepEqual(page.errors, []);
});

test("the page is small", () =>
{
	const dist = join(page_dir(), "dist");
	const bytes = readdirSync(dist).filter((name) => !name.endsWith(".map"))
		.reduce((sum, name) => sum + statSync(join(dist, name)).size, 0);

	assert.ok(bytes < PAGE_MOST, String(bytes));
});
