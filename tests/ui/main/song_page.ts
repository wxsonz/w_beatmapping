// What the browser tests share (TS-7): the built page in a real Chromium, with
// a made-up song to open. Each test file gets its own, so they run at once.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before } from "node:test";
import { build_page } from "../../../tools/build.ts";
import { serve_port, serve_start } from "../../../tools/serve.ts";
import { click_song } from "../../click_song.ts";
import
{
	cdp_call, cdp_close, cdp_eval, cdp_launch, cdp_open, cdp_wait,
} from "../cdp.ts";
import type { t_browser, t_page } from "../cdp.ts";

/* 22050 Hz: not any sound card's rate, so a resampled song would show */
export const SONG = { bpm: 150, first_s: 0.5, rate: 22050, secs: 20 };
const COUNT_FRAMES = `
	window.frames_run = 0;
	const raf = window.requestAnimationFrame.bind(window);
	window.requestAnimationFrame = (f) =>
		raf((t) => { window.frames_run++; f(t); });`;
export const TRACK = `document.getElementById("track")`;
const held: { dir: string; server?: Server; browser?: t_browser } =
	{ dir: "" };

/* 16-bit mono WAV */
function wav(mono: Float32Array, rate: number): Buffer
{
	const b = Buffer.alloc(44 + mono.length * 2);

	/* 1. the header, then the samples */
	b.write("RIFF", 0);
	b.writeUInt32LE(b.length - 8, 4);
	b.write("WAVEfmt ", 8);
	b.writeUInt32LE(16, 16);
	b.writeUInt16LE(1, 20);
	b.writeUInt16LE(1, 22);
	b.writeUInt32LE(rate, 24);
	b.writeUInt32LE(rate * 2, 28);
	b.writeUInt16LE(2, 32);
	b.writeUInt16LE(16, 34);
	b.write("data", 36);
	b.writeUInt32LE(mono.length * 2, 40);
	mono.forEach((v, i) =>
		b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767),
			44 + i * 2));
	return b;
}

export function value(page: t_page, id: string): Promise<number>
{
	return cdp_eval(page, `document.getElementById("${id}").valueAsNumber`);
}

/* the folder the test's files are in */
export function page_dir(): string
{
	return held.dir;
}

export async function pick_file(page: t_page, name: string): Promise<void>
{
	const at = await cdp_call(page.browser, "Runtime.evaluate",
		{ expression: `document.getElementById("file")` },
		page.session) as { result: { objectId: string } };

	await cdp_call(page.browser, "DOM.setFileInputFiles",
		{ files: [join(held.dir, name)], objectId: at.result.objectId },
		page.session);
}

/* the page as it comes; `first` is a script that runs before its own */
export function open_page(first = ""): Promise<t_page>
{
	return cdp_open(held.browser!,
		`http://127.0.0.1:${serve_port(held.server!)}/`, first);
}

/* a page with the song open and its BPM found */
export async function open_song(): Promise<t_page>
{
	const page = await open_page(COUNT_FRAMES);

	await pick_file(page, "song.wav");
	await cdp_wait(page, `document.getElementById("status").textContent
		.startsWith("check it by ear")`, 8000);
	return page;
}

/* a game is chosen; one that is not ready asks first, and gets a yes */
export async function pick_game(page: t_page, game: string): Promise<void>
{
	await cdp_eval(page, `(() => {
		document.querySelector("[data-game=${game}]").click();
		if (document.getElementById("wip").open)
			document.getElementById("wip_yes").click(); })()`);
}

/* the page has slid in: before that nothing is where it will be */
export async function still(page: t_page): Promise<void>
{
	await cdp_eval(page, `new Promise((r) => requestAnimationFrame(() =>
		requestAnimationFrame(r))).then(() => Promise.all(
		document.getAnimations().map((one) => one.finished)))
		.then(() => new Promise((r) => setTimeout(r, 100)))`);
}

/* the same page again, as after F5 */
export async function load_again(page: t_page): Promise<void>
{
	const is_new = `window.is_old === undefined
		&& document.readyState === "complete"`;

	await cdp_eval(page, `window.is_old = true`);
	await cdp_call(page.browser, "Page.reload", {}, page.session);
	/* a question to a page that goes away gets no answer: ask again */
	for (let i = 0; i < 100; i++)
	{
		if (await cdp_eval<boolean>(page, is_new).catch(() => false))
			return;
		await new Promise((r) => setTimeout(r, 50));
	}
	throw new Error("the page did not load again");
}

/* the server and the browser of one test file, made and ended with it */
export function use_browser(): void
{
	/* 1. a song, a file that is none, and the page */
	before(async () =>
	{
		held.dir = mkdtempSync(join(tmpdir(), "w-oditor-page-"));
		writeFileSync(join(held.dir, "song.wav"),
			wav(click_song(SONG), SONG.rate));
		writeFileSync(join(held.dir, "not_audio.ogg"), "hello");
		await build_page(join(held.dir, "dist"));
		held.server = await serve_start(join(held.dir, "dist"), 0);
		held.browser = await cdp_launch();
	});

	/* 2. nothing stays behind */
	after(() =>
	{
		if (held.browser)
			cdp_close(held.browser);
		held.server?.close();
		rmSync(held.dir, { recursive: true, force: true });
	});
}
