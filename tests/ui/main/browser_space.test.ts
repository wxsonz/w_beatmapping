// In a real browser, with a real mouse and real keys: Space plays the song,
// whatever was pressed with the mouse before it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cdp_call, cdp_click, cdp_eval, cdp_wait } from "../cdp.ts";
import type { t_page } from "../cdp.ts";
import { open_song, still, use_browser } from "./song_page.ts";

use_browser();

const KEYS = { Space: [" ", 32], Escape: ["Escape", 27], Tab: ["Tab", 9],
	Slash: ["?", 191] } as const;

async function type_real(page: t_page, code: keyof typeof KEYS): Promise<void>
{
	const [key, windowsVirtualKeyCode] = KEYS[code];

	for (const type of ["keyDown", "keyUp"])
		await cdp_call(page.browser, "Input.dispatchKeyEvent",
			{ type, code, key, windowsVirtualKeyCode,
				text: type === "keyDown" && key.length === 1 ? key : "" },
			page.session);
}

async function click_real(page: t_page, what: string): Promise<void>
{
	const [x, y] = await cdp_eval<[number, number]>(page, `(() => {
		const r = document.querySelector('${what}').getBoundingClientRect();
		return [r.left + r.width / 2, r.top + r.height / 2]; })()`);

	await cdp_click(page, x, y);
}

/* one Space plays, the next one pauses; then all is as before */
async function does_play(page: t_page): Promise<boolean>
{
	const is_on = `document.getElementById("play").ariaPressed`;
	const seen: string[] = [];

	for (let i = 0; i < 2; i++)
	{
		await type_real(page, "Space");
		seen.push(await cdp_eval<string>(page, is_on));
	}
	return seen.join() === "true,false"
		&& !await cdp_eval<boolean>(page,
			`document.querySelector("dialog[open]") !== null`);
}

test("Space plays, whatever the mouse pressed before", async () =>
{
	const page = await open_song(), stuck: string[] = [];
	const check = async (what: string): Promise<void> =>
	{
		if (!await does_play(page))
			stuck.push(what);
		await cdp_eval(page, `(document.querySelector("dialog[open]")?.close(),
			document.activeElement.blur(),
			document.getElementById("play").ariaPressed === "true"
				&& document.getElementById("play").click())`);
	};

	/* 1. the song's own field: its window opens, and is left again */
	await cdp_call(page.browser, "Page.setInterceptFileChooserDialog",
		{ enabled: true }, page.session);
	for (const what of ["#name", ".key[for=file]"])
	{
		await click_real(page, what);
		await check(what);
	}
	/* 2. a number, a button, the windows closed either way */
	for (const what of ["#bpm", "#detect"])
	{
		await click_real(page, what);
		await cdp_wait(page, `!document.getElementById("detect").disabled`);
		await check(what);
	}
	for (const what of ["options", "help"])
	{
		await click_real(page, `#${what}_key`);
		await click_real(page, `#${what} [data-close]`);
		await check(`${what}, closed with the mouse`);
		await click_real(page, `#${what}_key`);
		await type_real(page, "Escape");
		await check(`${what}, closed with Escape`);
	}
	await type_real(page, "Slash");
	await type_real(page, "Escape");
	await check("? and Escape");
	/* 3. the lists: opened, and left as they are */
	for (const step of ["#next", "[data-game=taiko]", "#keep", "#next"])
		await cdp_eval(page, `document.querySelector("${step}").click()`);
	await still(page);
	for (const what of ["#speed", "#charts", "#every_beats"])
	{
		await click_real(page, what);
		await type_real(page, "Escape");
		await check(what);
	}
	assert.deepEqual(stuck, []);
	assert.deepEqual(page.errors, []);
});

test("what is reached with Tab is still pressed by Space", async () =>
{
	const page = await open_song();

	await cdp_eval(page, `document.getElementById("bpm").focus()`);
	for (let i = 0; i < 9 && !await cdp_eval<boolean>(page,
		`document.activeElement.id === "options_key"`); i++)
		await type_real(page, "Tab");
	await type_real(page, "Space");
	assert.equal(await cdp_eval(page,
		`document.getElementById("options").open`), true);
	await type_real(page, "Escape");
	assert.equal(await cdp_eval(page, `document.activeElement.id`),
		"options_key");
});
