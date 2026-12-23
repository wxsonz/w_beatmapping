// In a real browser: work is kept, goes out as every format, and comes in.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { FORMATS } from "../../../core/files/index.ts";
import { zip_read } from "../../../core/zip/index.ts";
import { cdp_call, cdp_eval, cdp_wait } from "../cdp.ts";
import type { t_page } from "../cdp.ts";
import
{
	load_again, open_page, open_song, page_dir, pick_file, use_browser,
} from "./song_page.ts";

use_browser();

function press(page: t_page, what: string): Promise<unknown>
{
	return cdp_eval(page, `document.querySelector('${what}').click()`);
}

function type_key(page: t_page, code: string): Promise<unknown>
{
	return cdp_eval(page, `document.body.dispatchEvent(new KeyboardEvent(
		"keydown", { code: "${code}", bubbles: true }))`);
}

const CHARTS = `[...document.querySelectorAll("#charts option")]
	.map((one) => one.textContent)`;
const COUNT = `Number(document.getElementById("note_count").value)`;
const SAVED = `document.getElementById("saved").textContent === "saved"`;
const GAMES_HERE = ["osu", "mania", "tja", "jubeat", "maimai", "sdvx"];

/* a chart with two notes for each of these games */
async function write_all(page: t_page): Promise<void>
{
	await press(page, "#next");
	for (const game of GAMES_HERE)
	{
		await press(page, `[data-game=${game}]`);
		await press(page, "#next");
		await type_key(page, "Home");
		await type_key(page, "Enter");
		await type_key(page, "ArrowRight");
		await type_key(page, "Enter");
		assert.equal(await cdp_eval(page, COUNT), 2, game);
		await press(page, "#game");
	}
}

test("what was done is there after the page is loaded again", async () =>
{
	/* 1. a song, one note, and a moment */
	const page = await open_song();

	await press(page, "#next");
	await press(page, "[data-game=tja]");
	await press(page, "#next");
	await type_key(page, "KeyK");
	await type_key(page, "Enter");
	await new Promise((r) => setTimeout(r, 1000));
	await cdp_wait(page, SAVED);
	/* 2. loaded again: it is in the list, and as it was */
	await load_again(page);
	const first = `document.querySelector("#recent_list button")`;

	await cdp_wait(page, first);
	assert.match(await cdp_eval(page, `${first}.textContent`),
		/^songTJA, 1 note, just now$/);
	await cdp_eval(page, `${first}.click()`);
	await cdp_wait(page, `document.body.dataset.page === "notes"`);
	assert.equal(await cdp_eval(page, COUNT), 1);
	assert.deepEqual(page.errors, []);
	/* 3. forgotten only after a second press */
	await load_again(page);
	const drop = `document.querySelector("#recent_list li > :last-child")`;

	await cdp_wait(page, drop);
	await cdp_eval(page, `${drop}.click()`);
	assert.equal(await cdp_eval(page, `${drop}.textContent`), "sure?");
	await cdp_eval(page, `${drop}.click()`);
	await cdp_wait(page, `document.getElementById("recents").hidden`);
});

test("every format is downloaded, and opens again as it was", async () =>
{
	/* 1. a chart for each game, all of them downloaded */
	const page = await open_song();

	await cdp_call(page.browser, "Page.setDownloadBehavior",
		{ behavior: "allow", downloadPath: page_dir() }, page.session);
	await write_all(page);
	await press(page, "#next");
	await press(page, "#next");
	await press(page, "#next");
	const get = `[...document.querySelectorAll("#out .go")]`;

	assert.equal(await cdp_eval(page, `${get}.length`), FORMATS.length + 1);
	for (let i = 0; i <= FORMATS.length; i++)
	{
		await cdp_eval(page, `${get}[${i}].click()`);
		await cdp_wait(page, `document.getElementById("status").textContent
			.endsWith("is in your downloads")`);
		await new Promise((r) => setTimeout(r, 150));
	}
	assert.deepEqual(page.errors, []);
	/* 2. each has its song in it, and opens on a page that knows nothing */
	const made = readdirSync(page_dir()).filter((f) => /^song( \(|\.)/.test(f)
		&& /\.(osz|zip|wod)$/.test(f));

	assert.equal(made.length, FORMATS.length + 1, made.join());
	await Promise.all(made.map(async (name) =>
	{
		const inside = await zip_read(
			new Uint8Array(readFileSync(join(page_dir(), name))));
		const other = await open_page();

		assert.ok(inside!.some((f) => /^(song|track)\.wav$/.test(f.name)));
		if (name.includes("A Drum Game"))
			return;
		await pick_file(other, name);
		await cdp_wait(other, `document.body.dataset.page === "notes"`);
		assert.equal(await cdp_eval(other, COUNT), 2, name);
		const many = { ".wod": 6, ".osz": 3 }[name.slice(-4)] ?? 1;

		assert.equal((await cdp_eval<string[]>(other, CHARTS)).length, many,
			name);
		assert.deepEqual(other.errors, [], name);
	}));
});

test("a chart first, then its song; and one more on top", async () =>
{
	/* 1. it waits for its song, and nothing is detected */
	const page = await open_page();
	const tja = (course: string): string => `TITLE:Both\nBPM:120\nOFFSET:-1\n`
		+ `WAVE:song.wav\nCOURSE:${course}\nLEVEL:3\n#START\n1022,\n#END\n`;

	writeFileSync(join(page_dir(), "a.tja"), tja("Hard"));
	writeFileSync(join(page_dir(), "b.tja"), tja("Easy"));
	await pick_file(page, "a.tja");
	await cdp_wait(page, `document.getElementById("status").textContent
		=== "that is a chart: now drop its song"`);
	await pick_file(page, "song.wav");
	await cdp_wait(page, `document.body.dataset.page === "notes"`);
	assert.deepEqual(await cdp_eval(page, `[${COUNT},
		document.getElementById("bpm").value,
		Number(document.getElementById("offset").value)]`), [3, "120", 1000]);
	/* 2. another one is one more difficulty, and can be taken back */
	await pick_file(page, "b.tja");
	await cdp_wait(page, `${CHARTS}.length === 2`);
	assert.deepEqual(await cdp_eval(page, CHARTS), ["TJA: Hard", "TJA: Easy"]);
	await press(page, "#undo");
	assert.deepEqual(await cdp_eval(page, CHARTS), ["TJA: Hard"]);
	assert.deepEqual(page.errors, []);
});
