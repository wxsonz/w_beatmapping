// The wiring file: every folder of the page meets here (SHAPE-4).
import type { t_game, t_spot } from "../shared/index.ts";
import { peaks_build } from "../core/peaks/index.ts";
import { GAMES } from "../core/games/index.ts";
import { SECTION_BARS, sections_bar_at } from "../core/sections/index.ts";
import type { t_cut_tool } from "../core/sections/index.ts";
import { timing_tick_at } from "../core/timing/index.ts";
import { band_create } from "./band/index.ts";
import { beat_light_create } from "./beat_light/index.ts";
import { board_create } from "./board/index.ts";
import type { t_arrangement } from "./board/index.ts";
import { charts_bar_create } from "./charts_bar/index.ts";
import { cutting_create } from "./cutting/index.ts";
import { dialog_ask, dialog_create } from "./dialog/index.ts";
import { files_desk_create, files_out_create } from "./files_desk/index.ts";
import type { t_folder, t_opened } from "./files_desk/index.ts";
import { keys_find, keys_is_typing, keys_list } from "./keys/index.ts";
import type { t_key } from "./keys/index.ts";
import { knob_create } from "./knob/index.ts";
import { look_apply, look_read } from "./look/index.ts";
import { meter_create } from "./meter/index.ts";
import { options_create, options_read } from "./options/index.ts";
import { out_create } from "./out/index.ts";
import { panel_create, panel_meta } from "./panel/index.ts";
import { pen_bar_create } from "./pen_bar/index.ts";
import { player_create } from "./player/index.ts";
import { recents_show } from "./recents/index.ts";
import
{
	session_chart, session_create,
} from "./session/index.ts";
import type { t_work } from "./session/index.ts";
import { search_create } from "./search/index.ts";
import { shelf_create } from "./shelf/index.ts";
import { stage_create } from "./stage/index.ts";
import { steps_create } from "./steps/index.ts";
import type { t_step } from "./steps/index.ts";
import { strip_create } from "./strip/index.ts";
import { timing_bar_create } from "./timing_bar/index.ts";
import type { t_readout } from "./timing_bar/index.ts";
import { tip_create } from "./tip/index.ts";
import { tool_keys_create } from "./tool_keys/index.ts";
import { track_create } from "./track/index.ts";
import { WORDS } from "./words/index.ts";
import type { t_word } from "./words/index.ts";
import { writing_create } from "./writing/index.ts";

const OPTIONS_AT = "w_oditor options";
/* the panel's place and the page's words follow the playhead this often */
const REST_MS = 120;

function by_id<T extends HTMLElement>(id: string): T
{
	return document.getElementById(id) as T;
}

const status = by_id<HTMLOutputElement>("status");
const tools = by_id<HTMLFieldSetElement>("tools");
const play = by_id<HTMLButtonElement>("play");
const speed = by_id<HTMLSelectElement>("speed");
const file = by_id<HTMLInputElement>("file");
const every = by_id<HTMLInputElement>("every");
const search_keys =
	[by_id<HTMLButtonElement>("find"), by_id<HTMLButtonElement>("auto")];
const game_keys = [...by_id("game_row").children] as HTMLButtonElement[];
/* the one frame asked for while the song plays, 0: none; and what waits for
 * the playhead to rest */
const wait = { frame: 0, rest: 0 };

/* === what everything stands on: options, session, player, pages === */

const options = options_create(by_id("options"),
	options_read(localStorage.getItem(OPTIONS_AT)), (now) =>
	{
		localStorage.setItem(OPTIONS_AT, JSON.stringify(now));
		show_options();
	});
look_apply(document.documentElement, options.now());
/* the screen's colours, from theme.css; the options may change them */
const look = look_read(getComputedStyle(document.documentElement));

function is_still(): boolean
{
	return options.now().is_calm
		|| window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const steps = steps_create({
	root: document.body, back: by_id("back"), next: by_id("next"),
	lamps: by_id("lamps"),
}, turn);
const session = session_create(() =>
{
	show_all();
	desk.changed();
});
const player = player_create(() => session.now().timing, show_player);

/* a readout's parts, by its input's id */
function readout(id: string): t_readout
{
	const field = by_id(`${id}_field`);

	return {
		field, input: by_id(id),
		strip: field.querySelector<HTMLElement>(".strip")!,
		mark: field.querySelector<HTMLElement>(".mark")!,
	};
}

const timing_bar = timing_bar_create(
	{ offset_ms: readout("offset"), bpm: readout("bpm"), is_still },
	session.set_timing);

function tell(text: string): void
{
	status.textContent = text;
}

function say(code: t_word): void
{
	tell(WORDS[code]);
}

/* === the pictures and the desks that work on them === */

const on_canvas = { pixel_ratio: () => window.devicePixelRatio, look };
const cutting = cutting_create({
	session, player, play_from, say: tell,
	letters: () => search.letters(), roles: () => search.roles(),
	mark: (mark) =>
	{
		track.set_mark(mark);
		board.set_mark(mark);
	},
	shown: () => show_hands(),
	show: (sample) => track.show(sample),
});
const writing = writing_create({
	session, player, say: tell, jump: cutting.jump,
	letters: () => search.letters(),
	stage: () => stage, board: () => board, panel: () => panel,
	bar: () => pen_bar, is_here: () => steps.now() === "notes",
	picked: (count) =>
	{
		by_id("picked").textContent = count > 0 ? `, ${count} selected` : "";
	},
});
const track = track_create(by_id("track"), by_id("scroll"), {
	...on_canvas, is_still,
	set_offset: (offset) => session.set_timing({ offset }),
	click: (sample) =>
	{
		if (steps.now() === "sections")
			cutting.click(bar_of(sample), sample);
		else
			player.seek(sample);
	},
	point: (sample) => cuts_point(sample === null ? null : bar_of(sample)),
	grab_cut: session.grab,
	move_cut: session.move_cut,
});
const board = board_create(by_id("board"), {
	...on_canvas, is_still, press: writing.press, drag: writing.pen.drag,
	release: writing.pen.release, is_stroke: writing.pen.is_stroke,
	head_says: () => steps.now() === "sections" ? "rename"
		: writing.head_says(),
	snap: writing.snap,
	click: (spot) =>
	{
		if (steps.now() === "sections" && spot.section)
			cutting.rename(spot.bar);
		else if (steps.now() === "sections")
			cutting.click(spot.bar, sample_of(spot));
		else
			play_from(sample_of(spot));
	},
	point: (spot) =>
	{
		cuts_point(!spot || spot.section ? null : spot.bar);
		writing.point(spot);
	},
	blocks: track.blocks,
	now_ms: () => performance.now(),
});
const stage = stage_create(by_id("stage"), {
	...on_canvas, press: writing.press, drag: writing.pen.drag,
	release: writing.pen.release, point: writing.point, step: writing.walk,
	snap: writing.snap,
	click: (spot) => play_from(sample_of(spot)),
});
const panel = panel_create(by_id("panel"));
const meta_panel = panel_create(by_id("meta"));

/* === the keys on the deck === */

const cut_keys = tool_keys_create(by_id("cut_tools"),
	(tool) => cutting.set_tool(tool as t_cut_tool));
const pen_bar = pen_bar_create({
	tools: by_id("pen_tools"), marks: by_id("marks"),
	snap: readout("snap"), hits: readout("hits"),
	fills: by_id("fills"), every: by_id("every_beats"),
	new_key: () => document.createElement("button"),
}, writing.pen.now, (change) =>
{
	writing.set_pen(change);
	show_hands();
});
const arrange_keys = tool_keys_create(by_id("arrange"), (kind) =>
{
	board.arrange(kind as t_arrangement);
	arrange_keys.show(kind);
});
const charts_bar = charts_bar_create({
	list: by_id("charts"), add: by_id("chart_add"),
	copy: by_id("chart_copy"), drop: by_id("chart_drop"),
}, {
	pick: session.pick_chart, add: () => add_chart(false),
	copy: () => add_chart(true),
	drop: () =>
	{
		session.drop_chart();
		tell("the difficulty is gone: undo brings it back");
		if (!session.now().chart)
			go("game");
	},
});
/* the pages with a question dance: more by moving than by light, which is
 * hard on the eyes on a dark screen */
const beat_light = beat_light_create([
	...[...document.querySelectorAll(".haze")].map((element) => ({
		element, look: (light: number) => ({ opacity: 0.3 * light }),
	})),
	...[...document.querySelectorAll(".shine")].map((element) => ({
		element,
		look: (light: number) =>
			({ opacity: 0.8 + 0.08 * light, scale: 1 + 0.04 * light }),
	})),
], is_still);
const show_level = meter_create(by_id("meter"));

const search = search_create({
	session, timing_bar, track, board, keys: search_keys, page: steps.now, say,
	heard: () => show_all(),
	new_worker: () => new Worker("song_worker.js"),
});

/* === files in and out === */

const shelf = shelf_create(window.indexedDB);
const desk = files_desk_create({
	session, shelf, say, tell, opened, added: () => go("notes"),
	now_ms: () => Date.now(), new_id,
	sha: async (bytes) => window.isSecureContext
		? [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
			.map((b) => b.toString(16).padStart(2, "0")).join("") : "",
	saved: (is_ok) =>
	{
		by_id("saved").textContent = is_ok ? "saved" : "not saved";
		void out.refresh();
	},
});
const out = files_out_create({
	session, song: desk.song, tell, failed: () => say("no-folder"),
	changed: show_out, pick_folder,
	give: (name, bytes) =>
	{
		const link = document.createElement("a");

		link.href = URL.createObjectURL(new Blob([bytes.slice()]));
		link.download = name;
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
	},
});
const out_cards = out_create(by_id("out"), {
	toggle: out.toggle, download: (card) => void out.download(card),
	to_folder: "showDirectoryPicker" in window
		? (card) => void out.to_folder(card) : null,
});

/* 32 hex digits */
function new_id(): string
{
	return [...crypto.getRandomValues(new Uint8Array(16))]
		.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function pick_folder(): Promise<t_folder | null>
{
	const ask = (window as unknown as { showDirectoryPicker:
		(o: { mode: string }) => Promise<t_folder> }).showDirectoryPicker;

	/* nobody chose one: that is an answer too */
	return ask.call(window, { mode: "readwrite" }).catch(() => null);
}

async function show_recents(): Promise<void>
{
	const saved = await shelf.list();

	by_id("recents").hidden = saved.length === 0;
	recents_show(by_id("recent_list"), saved, {
		open: (id) => void desk.open_saved(id),
		drop: (id) => void shelf.drop(id).then(show_recents),
		now_ms: () => Date.now(),
	});
}

/* a song is open: every part gets it */
function opened(read: t_opened, work: t_work, is_new: boolean): void
{
	const { song, sound } = read, peaks = peaks_build(song.mono);

	/* 1. the pictures, the work on it, the sound */
	out.forget();
	track.open(song, peaks);
	board.open(song, peaks);
	session.open(song, work);
	player.load(sound);
	tools.disabled = play.disabled = false;
	by_id("name").textContent = song.name;
	document.title = `${song.name} - w_oditor`;
	document.body.classList.add("has-song");
	/* 2. known already: on with it. New: its tempo is looked for */
	search.forget();
	go(is_new || work.charts.length === 0 ? "timing" : "notes");
	if (is_new)
		void search.tempo();
	else
		say("as-left");
}

/* === where things are === */

/* the page asks something: which game, or how to cut */
function is_question(): boolean
{
	return steps.now() === "game" || (steps.now() === "sections"
		&& !session.now().cutting.is_said);
}

function bar_of(sample: number): number
{
	const { song, timing } = session.now();

	return song ? sections_bar_at(timing, song.rate, sample) : 0;
}

function sample_of(spot: t_spot): number
{
	const { song, timing } = session.now();

	return song
		? Math.max(0, timing_tick_at(timing, song.rate, spot.tick)) : 0;
}

function play_from(sample: number): void
{
	player.seek(sample);
	if (!player.is_playing())
		player.play();
}

function cuts_point(bar: number | null): void
{
	cutting.point(steps.now() === "sections" ? bar : null);
}

/* === everything shown as it is now === */

function show_all(): void
{
	const { timing, song, charts, at, notes, game } = session.now();
	const now = session.now(), is_field = game !== null
		&& GAMES[game].stage !== "lane";

	/* 1. the pictures */
	timing_bar.show(timing, song?.rate ?? 44100);
	track.set_timing(timing);
	document.body.dataset.stage = is_field ? "field" : "lane";
	show_sections();
	writing.show();
	show_out();
	/* 2. the deck */
	charts_bar.show(charts, at);
	by_id("note_count").textContent = String(notes.length);
	const count = writing.reusable();

	by_id<HTMLButtonElement>("reuse").disabled = count === 0;
	by_id("reuse_count").textContent = count > 0 ? ` ${count}` : "";
	for (const [id, what] of [["undo", now.can_undo],
		["redo", now.can_redo]] as const)
	{
		const key = by_id<HTMLButtonElement>(id);

		key.disabled = what === null;
		key.dataset.tip = `${id}${what ? `: ${what}` : ""}. Ctrl+${
			id === "undo" ? "Z" : "Y"}`;
	}
	steps.allow(steps.now() !== "game" || game !== null);
}

function show_sections(): void
{
	const { cuts, cutting: { every: bars, own, is_said }, game, timing } =
		session.now();

	/* 1. the two pictures of them, and the keys */
	const roles = search.roles(), letters = search.letters();

	track.set_sections(
		["sections", "notes"].includes(steps.now()) ? cuts : null, roles);
	board.set_sections(timing, is_said ? cuts : null, cuts.map((_, i) =>
		({ letter: letters[i] ?? "", role: roles[i] })));
	/* the song's form in a line: neighbours with one name are one */
	by_id("form").textContent = !is_said ? "" : roles.filter(
		(role, i) => role !== "" && role !== roles[i - 1]).join(" > ");
	/* found out while nobody waits for it */
	if (is_said && ["sections", "notes"].includes(steps.now()))
		void search.listen();
	document.body.classList.toggle("is-cut", is_said);
	by_id("count").textContent = String(cuts.length);
	by_id("count_of").textContent = cuts.length === 1 ? "section" : "sections";
	every.value = String(bars);
	every.classList.toggle("off", own !== null);
	by_id("game").textContent = game && GAMES[game].name;
	for (const key of game_keys)
		key.ariaPressed = String(key.dataset.game === game);
	/* 2. a question dances to this timing */
	if (is_question())
		beat_light.start(timing.bpm);
	else
		beat_light.stop();
}

function show_out(): void
{
	const { song, meta } = session.now();

	if (steps.now() !== "export" || !song)
		return;
	out_cards.show(out.cards());
	meta_panel.show([panel_meta(meta, { rate: song.rate,
		head: player.head, set: session.set_meta })]);
}

/* the tool in hand: its key is down, and the pointer looks like it */
function show_hands(): void
{
	const is_notes = steps.now() === "notes";
	const is_cutting = steps.now() === "sections";
	const tool = is_notes ? writing.pen.now().tool : cutting.tool();
	/* 1. the board and the stage, with the same tool */
	const both = { cursor: tool, is_pen: is_notes && tool !== "listen" };

	cut_keys.show(cutting.tool());
	board.set_hand(both);
	stage.set_hand(both);
	/* 2. the strip is only cut, never written on */
	track.set_hand({
		cursor: is_cutting ? tool : "",
		grabs_cuts: is_cutting && tool !== "join",
	});
	cuts_point(null);
	writing.point(null);
}

function show_options(): void
{
	const now = options.now();

	look_apply(document.documentElement, now);
	Object.assign(look, look_read(getComputedStyle(document.documentElement)));
	player.set_drum(now.has_hits);
	show_all();
	stage.redraw();
	show_player();
}

/* the playhead moves only while the song plays */
function show_player(): void
{
	/* 1. the key, the meter, and the pictures; behind the game page's fog
	 * nobody sees the track */
	const is_on = player.is_playing(), head = player.head();
	const page = steps.now();

	play.textContent = is_on ? "pause" : "play";
	play.ariaPressed = String(is_on);
	if (page !== "game" && page !== "export")
		track.set_head(head, is_on);
	if (page === "sections" || page === "notes")
		board.set_head(head, is_on);
	if (page === "notes")
		stage.set_head(head, is_on);
	show_level(player.level());
	cancelAnimationFrame(wait.frame);
	/* 2. the panel's numbers wait until it rests */
	clearTimeout(wait.rest);
	if (!is_on)
	{
		wait.rest = window.setTimeout(writing.show_panel, REST_MS);
		return;
	}
	/* 3. again, and the light held to the song, only while it plays */
	wait.frame = requestAnimationFrame(show_player);
	if (is_question())
		beat_light.follow(bar_of(head));
}

/* === the pages === */

function go(page: t_step): void
{
	steps.go(page);
	say(page === "timing" ? search.verdict() : page);
	show_all();
	show_hands();
	if (page === "sections" || page === "notes")
		track.fit();
	show_player();
}

/* a large key: past the cutting without an answer, it is the common one */
function turn(page: t_step): void
{
	if (page === "notes" && !session.now().cutting.is_said)
		session.cut_every(SECTION_BARS);
	go(page);
}

/* one more difficulty: empty, or like the one at hand */
function add_chart(is_copy: boolean): void
{
	const { chart, charts, game } = session.now();

	if (!chart || !game)
		return;
	const { levels } = GAMES[game];
	const used = charts.filter((c) => c.game === game).map((c) => c.name);
	const name = levels.toReversed().find((l) => !used.includes(l))
		?? `${chart.name} 2`;
	const id = new_id();

	session.add_charts([is_copy ? { ...chart, id, name }
		: { ...session_chart(id, game), keys: chart.keys, name }]);
	tell(`${is_copy ? "a copy, called" : "a new difficulty,"} ${name}`);
}

/* an empty chart changes its game; one with notes stays, and there is one
 * more, or the one of that game that is there already */
function pick_game(game: t_game): void
{
	const { chart, charts } = session.now();
	const own = charts.findIndex((c) => c.game === game);

	if (chart?.game !== game && own >= 0)
		session.pick_chart(own);
	else if (chart && chart.game !== game && chart.notes.length === 0)
		session.set_chart(session_chart(chart.id, game), "the game");
	else if (chart?.game !== game)
		session.add_charts([session_chart(new_id(), game)]);
	go("sections");
}

/* === what is pressed === */

function toggle_play(): void
{
	if (player.is_playing())
		player.pause();
	else
		player.play();
}

function set_speed(by: 1 | -1): void
{
	speed.selectedIndex = Math.max(0,
		Math.min(speed.length - 1, speed.selectedIndex - by));
	player.set_speed(Number(speed.value));
	tell(`speed ${speed.selectedOptions[0].text}`);
}

function undo(is_redo: boolean): void
{
	const what = is_redo ? session.redo() : session.undo();

	const words = is_redo ? ["done again", "nothing to do again"]
		: ["taken back", "nothing to take back"];

	tell(what ? `${words[0]}: ${what}` : words[1]);
}

function bar_one_here(): void
{
	session.set_timing({ offset: player.head() });
}

function toggle_panel(): void
{
	const is_gone = document.body.classList.toggle("no-panel");

	by_id("panel_key").ariaPressed = String(!is_gone);
	writing.show_panel();
}

const help = dialog_create(by_id("help"), by_id("help_key"));

dialog_create(by_id("options"), by_id("options_key"));

const ask_wip = dialog_ask(by_id("wip"), by_id("wip_yes"));

/* a game that is not ready is asked about, until there is a chart for it */
function press_game(key: HTMLButtonElement): void
{
	const game = key.dataset.game as t_game;
	const is_known = session.now().charts.some((c) => c.game === game);

	if (!key.classList.contains("wip") || is_known)
	{
		pick_game(game);
		return;
	}
	by_id("wip_title").textContent = `${GAMES[game].name} is not ready yet`;
	ask_wip(() => pick_game(game));
}

/* what the keyboard does on the page shown; the help lists the same */
function key_table(): t_key[]
{
	const all = (code: string, says: string, does: () => void,
		more: Partial<t_key> = {}): t_key =>
		({ pages: [], code, says, does, ...more });
	const ctrl = { ctrl: true, shift: false };

	/* 1. those of every page, then each page's own */
	return [
		all("Space", "play and pause", toggle_play),
		all("KeyZ", "take back the last change", () => undo(false), ctrl),
		all("KeyY", "do it again", () => undo(true), ctrl),
		all("KeyZ", "do it again", () => undo(true),
			{ ctrl: true, shift: true }),
		all("KeyO", "open a song or a chart", () => file.click(), ctrl),
		all("Comma", "play slower or faster", () => set_speed(-1)),
		all("Period", "play slower or faster", () => set_speed(1)),
		all("PageDown", "the next page or the one before",
			() => by_id("next").click()),
		all("PageUp", "the next page or the one before",
			() => by_id("back").click()),
		all("Slash", "this list", help.toggle),
		{ pages: ["notes"], code: "KeyI", says: "the details on or off",
			does: toggle_panel },
		{ pages: ["timing"], code: "ArrowLeft", repeats: true,
			says: "one beat back or on", does: () => step_beat(-1) },
		{ pages: ["timing"], code: "ArrowRight", repeats: true,
			says: "one beat back or on", does: () => step_beat(1) },
		{ pages: ["timing"], code: "Enter", says: "bar 1 at the playhead",
			does: bar_one_here },
		...cutting.keys, ...writing.keys(),
	];
}

function step_beat(by: 1 | -1): void
{
	const { song, timing } = session.now();

	if (song)
		player.seek(player.head() + by * song.rate * 60 / timing.bpm);
}

/* === listened to === */

function on(id: string, does: () => void): void
{
	by_id(id).addEventListener("click", does);
}

file.addEventListener("change", () =>
{
	void desk.open([...file.files ?? []]);
	/* the same file again is a change too */
	file.value = "";
});
/* chosen or not, Space plays then, and does not ask for a file again */
on("file", () => file.blur());
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) =>
{
	e.preventDefault();
	void desk.open([...e.dataTransfer?.files ?? []]);
});
on("detect", () => void search.tempo());
on("here", bar_one_here);
play.addEventListener("click", toggle_play);
speed.addEventListener("change",
	() => player.set_speed(Number(speed.value)));
on("game", () => go("game"));
on("undo", () => undo(false));
on("redo", () => undo(true));
on("panel_key", toggle_panel);
on("reuse", writing.reuse);
on("keep", () => session.cut_every(SECTION_BARS));
on("help_key", () => keys_list(by_id("key_list"), key_table(), steps.now()));
every.addEventListener("change", () => session.cut_every(every.valueAsNumber));
strip_create({
	field: by_id("every_field"), input: every,
	strip: by_id("every_field").querySelector<HTMLElement>(".strip")!,
}, (by) => session.cut_every(session.now().cutting.every * 2 ** by));
for (const key of search_keys)
	key.addEventListener("click", () => void search.sections());
for (const key of game_keys)
	key.addEventListener("click", () => press_game(key));
band_create(by_id("band"), [by_id("stage"), by_id("board")],
	writing.pen.is_band);
tip_create(document.documentElement, by_id("tip"));
knob_create(by_id("tick_knob"), by_id("tick"), (share) =>
{
	player.set_tick(share);
	by_id("tick_icon").classList.toggle("off", share === 0);
});
knob_create(by_id("knob"), by_id("volume"), (share) =>
{
	player.set_volume(share);
	by_id("volume_now").textContent = String(Math.round(share * 100));
});
/* whatever is taken hold of next is another change to take back */
for (const kind of ["pointerdown", "keydown"])
	document.addEventListener(kind, (e) =>
	{
		if (!(e instanceof KeyboardEvent && e.repeat))
			session.grab();
	}, { capture: true });
document.addEventListener("keydown", (e) =>
{
	const is_covered = document.querySelector("dialog[open]") !== null;
	const key = is_covered || !session.now().song && e.code !== "Slash"
		? null : keys_find(key_table(), e, steps.now());

	if (!key)
		return;
	e.preventDefault();
	if (key.code === "Slash")
		keys_list(by_id("key_list"), key_table(), steps.now());
	key.does(e);
	show_hands();
});
/* Ctrl selects for as long as it is held; and a note that was typed is there
 * when its key goes up */
function lend(is_held: boolean): void
{
	if (steps.now() === "notes" && !document.querySelector("dialog[open]"))
	{
		writing.lend(is_held);
		show_hands();
	}
}

document.addEventListener("keydown", (e) =>
{
	if (e.key === "Control" && !e.repeat && !keys_is_typing(e.target))
		lend(true);
});
document.addEventListener("keyup", (e) =>
{
	if (e.key === "Control")
		lend(false);
	else
		writing.key_up(e.code);
});
window.addEventListener("blur", () =>
{
	lend(false);
	writing.key_up(null);
});
/* a key pressed with the pointer keeps no focus: Space plays, and does not
 * press it again. "forget" keeps it: it asks "sure?" until it is left. Before
 * the key does anything: a window it opens gives the focus back when closed */
document.addEventListener("click", (e) =>
{
	if (e.detail > 0 && e.target instanceof Element)
		e.target.closest<HTMLElement>(
			"button:not(dialog *, #recents *)")?.blur();
}, { capture: true });
/* closing: what is not saved yet is, and only what cannot be is asked for */
document.addEventListener("visibilitychange", () =>
{
	if (document.hidden && !desk.is_safe())
		void desk.save();
});
window.addEventListener("beforeunload", (e) =>
{
	if (!desk.is_safe())
		e.preventDefault();
});
arrange_keys.show("rows");
show_options();
void show_recents();
