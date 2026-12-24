// In a real browser: on every page each control has a name a screen reader can
// say, is large enough to hit, and can be reached in a small window.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cdp_call, cdp_eval } from "../cdp.ts";
import type { t_page } from "../cdp.ts";
import { open_song, pick_game, use_browser } from "./song_page.ts";

use_browser();

/* px, as WCAG 2.2 has it */
const LEAST = 24;
/* a small laptop, and a usual screen at 200% */
const WINDOWS = [[1280, 720], [960, 540]];
const CONTROLS = `[...document.querySelectorAll(
	"button, input, select, [tabindex]")].filter((e) =>
	e.checkVisibility({ visibilityProperty: true }) && !e.disabled
	&& !e.closest("fieldset[disabled]") && e.id !== "file")`;

type t_node = { readonly ignored: boolean;
	readonly name?: { readonly value: string };
	readonly role?: { readonly value: string };
	readonly properties?: readonly
		{ readonly name: string; readonly value: { value: unknown } }[] };

function press(page: t_page, what: string): Promise<unknown>
{
	return cdp_eval(page, `document.querySelector('${what}').click()`);
}

async function check(page: t_page, what: string): Promise<void>
{
	/* 1. what can be reached with Tab has a name */
	const { nodes } = await cdp_call(page.browser,
		"Accessibility.getFullAXTree", {}, page.session) as
		{ nodes: readonly t_node[] };
	const nameless = nodes.filter((n) => !n.ignored && !n.name?.value
		&& n.role?.value !== "RootWebArea" && n.properties?.some(
			(one) => one.name === "focusable" && one.value.value === true));

	assert.deepEqual(nameless.map((n) => n.role?.value), [], what);
	/* 2. in small windows: large enough, and none beside the window */
	for (const [width, height] of WINDOWS)
	{
		await cdp_call(page.browser, "Emulation.setDeviceMetricsOverride",
			{ width, height, deviceScaleFactor: 1, mobile: false },
			page.session);
		const bad = await cdp_eval<string[]>(page, `${CONTROLS}.flatMap((e) =>
			{
				const r = (e.closest("label") ?? e).getBoundingClientRect();
				const is_out = r.left < 0 || r.right > innerWidth;
				return r.width < ${LEAST} || r.height < ${LEAST} || is_out
					? [(e.id || e.textContent || e.dataset.id) + " "
						+ [r.left, r.right, r.width, r.height]] : [];
			})`);

		assert.deepEqual(bad, [], `${what} ${width}`);
		assert.ok(await cdp_eval(page,
			`document.documentElement.scrollWidth <= innerWidth`), what);
	}
}

test("every page: named, large enough, inside a small window", async () =>
{
	/* 1. from the timing on, with the game that has the most tools */
	const page = await open_song();

	await check(page, "timing");
	await press(page, "#next");
	await check(page, "game");
	await pick_game(page, "sdvx");
	await press(page, "#next");
	await check(page, "notes");
	/* 2. the marks have no picture: their words must be there */
	assert.ok(await cdp_eval(page, `[...document.querySelectorAll(
		"#marks button")].every((e) =>
			parseFloat(getComputedStyle(e).fontSize) >= 12)`));
	/* 3. the dialogs, and the last page */
	for (const name of ["options", "help"])
	{
		await press(page, `#${name}_key`);
		await check(page, name);
		await press(page, `#${name} [data-close]`);
	}
	await press(page, "#next");
	await check(page, "export");
	assert.deepEqual(page.errors, []);
});
