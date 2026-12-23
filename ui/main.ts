// The wiring file: every folder of the page meets here (SHAPE-4).
import { BAR_BEATS, BEAT_TICKS, SURE } from "../shared/index.ts";
import type
{
	t_game, t_song, t_spot, t_tempo_result,
} from "../shared/index.ts";
import { notes_hits, notes_step } from "../core/notes/index.ts";
import { peaks_build } from "../core/peaks/index.ts";
import
{
	SECTION_BARS, sections_aim, sections_bar_at, sections_bars,
	sections_jump,
} from "../core/sections/index.ts";
import type { t_cut_tool } from "../core/sections/index.ts";
import
{
	timing_beat_at, timing_tick_at, timing_tick_of,
} from "../core/timing/index.ts";
import { beat_light_create } from "./beat_light/index.ts";
import { board_create } from "./board/index.ts";
import type { t_arrangement } from "./board/index.ts";
import { knob_create } from "./knob/index.ts";
import { lane_create } from "./lane/index.ts";
import { meter_create } from "./meter/index.ts";
import { pen_create } from "./pen/index.ts";
import { pen_bar_create } from "./pen_bar/index.ts";
import type { t_ghost, t_pen, t_pen_tool } from "./pen/index.ts";
import { player_create } from "./player/index.ts";
import { session_create } from "./session/index.ts";
import { song_file_read } from "./song_file/index.ts";
import
{
	song_worker_sections, song_worker_tempo,
} from "./song_worker/index.ts";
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

/* the games whose notes fly down one lane: those that can be written so far */
const LANE_GAMES: readonly (t_game | null)[] = ["taiko", "tja"];
/* the keys that pick a tool, by page */
const CUT_KEYS: Record<string, t_cut_tool> =
	{ KeyV: "listen", KeyC: "cut", KeyJ: "join" };
const PEN_KEYS: Record<string, t_pen_tool> =
{
	KeyV: "listen", KeyD: "don", KeyK: "ka", KeyR: "roll", KeyB: "balloon",
	KeyE: "erase",
};
const LOSE = "The notes of this song are not saved anywhere yet."
	+ " Open another song and lose them?";
const GAMES: Record<t_game, string> =
{
	osu: "osu!", taiko: "osu!taiko", catch: "osu!catch", mania: "osu!mania",
	tja: "TJA",
};

function by_id<T extends HTMLElement>(id: string): T
{
	return document.getElementById(id) as T;
}

const status = by_id<HTMLOutputElement>("status");
const tools = by_id<HTMLFieldSetElement>("tools");
const play = by_id<HTMLButtonElement>("play");
const file = by_id<HTMLInputElement>("file");
const every = by_id<HTMLInputElement>("every");
const search_keys =
	[by_id<HTMLButtonElement>("find"), by_id<HTMLButtonElement>("auto")];
const game_keys = [...by_id("game_row").children] as HTMLButtonElement[];
/* the one frame asked for while the song plays; 0: none */
const head = { frame: 0 };
/* what the timing page said last, for when it is back */
const told: { timing: t_word } = { timing: "detected" };
/* what the pointer does on the sections page, and what a press on the notes
 * page would write */
const hand: { cut: t_cut_tool; ghost: t_ghost | null } =
	{ cut: "cut", ghost: null };
const steps = steps_create({
	root: document.body, back: by_id("back"), next: by_id("next"),
	lamps: by_id("lamps"),
}, turn);

const session = session_create((s) =>
{
	timing_bar.show(s.timing, s.song?.rate ?? 44100);
	track.set_timing(s.timing);
	show_sections();
	show_notes();
	steps.allow(can_go_on());
});
function is_still(): boolean
{
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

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
const player = player_create(() => session.now().timing, show_player);
const pen = pen_create({
	notes: () => session.now().notes,
	grab: session.grab_notes,
	set_notes: session.set_notes,
	last: () =>
	{
		const { song, timing } = session.now();

		return song
			? timing_tick_of(timing, song.rate, song.mono.length) : 0;
	},
	wrote: ({ kind, is_big }) =>
		player.tap({ is_ka: kind === "ka", is_big }),
});
/* the screen's colours, from theme.css */
const css = getComputedStyle(document.documentElement);
const look = {
	back: css.getPropertyValue("--screen"),
	grid: css.getPropertyValue("--screen-grid"),
	beat: css.getPropertyValue("--screen-beat"),
	bar: css.getPropertyValue("--screen-bar"),
	wave: css.getPropertyValue("--screen-wave"),
	wave_core: css.getPropertyValue("--screen-wave-core"),
	sample: css.getPropertyValue("--screen-sample"),
	one: css.getPropertyValue("--screen-one"),
	head: css.getPropertyValue("--screen-head"),
	text: css.getPropertyValue("--print"),
	beam: css.getPropertyValue("--screen-beam"),
	beam_out: css.getPropertyValue("--screen-beam-out"),
	beam_in: css.getPropertyValue("--screen-beam-in"),
	font: css.getPropertyValue("--big"),
	don: css.getPropertyValue("--note-don"),
	ka: css.getPropertyValue("--note-ka"),
	roll: css.getPropertyValue("--note-roll"),
	balloon: css.getPropertyValue("--note-balloon"),
	note_rim: css.getPropertyValue("--note-rim"),
	note_ink: css.getPropertyValue("--ink"),
};
const track = track_create(by_id("track"), by_id("scroll"), {
	set_offset: (offset) => session.set_timing({ offset }),
	click: (sample) =>
	{
		if (steps.now() === "sections")
			cuts_click(bar_of(sample), sample);
		else
			player.seek(sample);
	},
	point: (sample) => cuts_point(sample === null ? null : bar_of(sample)),
	grab_cut: session.grab_cut,
	move_cut: session.move_cut,
	pixel_ratio: () => window.devicePixelRatio,
	look,
	is_still,
});

const board = board_create(by_id("board"), {
	...pen_calls(),
	click: (spot) =>
	{
		if (steps.now() === "sections")
			cuts_click(spot.bar, sample_of(spot));
		else
			play_from(sample_of(spot));
	},
	point: (spot) =>
	{
		cuts_point(spot && spot.bar);
		show_ghost(spot);
	},
	blocks: track.blocks,
	now_ms: () => performance.now(),
	pixel_ratio: () => window.devicePixelRatio,
	look,
	is_still,
});

const lane = lane_create(by_id("lane"), {
	...pen_calls(),
	click: (spot) => play_from(sample_of(spot)),
	point: show_ghost,
	step: walk,
	pixel_ratio: () => window.devicePixelRatio,
	look,
});

const cut_keys = tool_keys_create(by_id("cut_tools"), (tool) =>
{
	hand.cut = tool as t_cut_tool;
	show_hands();
});
const pen_bar = pen_bar_create({
	tools: by_id("pen_tools"), big: by_id("big"),
	snap: readout("snap"), hits: readout("hits"),
}, pen.now, set_pen);
const arrange_keys = tool_keys_create(by_id("arrange"), (kind) =>
{
	board.arrange(kind as t_arrangement);
	arrange_keys.show(kind);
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

function say(code: t_word): void
{
	status.textContent = WORDS[code];
}

/* the page asks something: which game, or how to cut */
function is_question(): boolean
{
	return steps.now() === "game"
		|| (steps.now() === "sections" && !session.now().is_cut);
}

function can_go_on(): boolean
{
	const { game } = session.now();

	return steps.now() === "sections"
		? LANE_GAMES.includes(game) : steps.now() !== "game" || !!game;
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

/* the lane and the board write with the same pen */
function pen_calls(): Pick<typeof pen, "press" | "drag" | "release">
{
	return {
		press: (spot, is_right) =>
		{
			pen.press(spot, is_right);
			show_ghost(null);
		},
		drag: pen.drag,
		release: pen.release,
	};
}

function show_ghost(spot: t_spot | null): void
{
	const ghost = steps.now() === "notes" ? pen.ghost(spot) : null;

	if (JSON.stringify(ghost) === JSON.stringify(hand.ghost))
		return;
	hand.ghost = ghost;
	lane.set_ghost(ghost);
	show_written();
}

function show_written(): void
{
	board.set_written({
		notes: session.now().notes, ghost: hand.ghost,
		snap: steps.now() === "notes" ? pen.now().snap : 0,
	});
}

/* the notes, on both pictures and for the drum */
function show_notes(): void
{
	const { song, notes, timing, cuts, can_undo_notes } = session.now();
	const rate = song?.rate ?? 44100;

	/* 1. seen */
	lane.set_song(timing, rate, cuts);
	lane.set_notes(notes, pen.now().snap);
	show_written();
	by_id("note_count").textContent = String(notes.length);
	/* 2. heard */
	player.set_hits(steps.now() !== "notes" ? []
		: notes_hits(notes).map(({ tick, is_ka, is_big }) =>
			({ at: timing_tick_at(timing, rate, tick), is_ka, is_big })));
	if (steps.now() === "notes")
		by_id<HTMLButtonElement>("undo").disabled = !can_undo_notes;
}

/* the tool in hand: its key is down, and the pointer looks like it */
function show_hands(): void
{
	const is_notes = steps.now() === "notes", { tool } = pen.now();
	const is_cutting = steps.now() === "sections";
	/* 1. the board and the lane, with the same tool */
	const both = {
		cursor: is_notes ? tool : hand.cut,
		is_pen: is_notes && tool !== "listen",
	};

	cut_keys.show(hand.cut);
	board.set_hand(both);
	lane.set_hand(both);
	/* 2. the strip is only cut, never written on */
	track.set_hand({
		cursor: is_cutting ? hand.cut : "",
		grabs_cuts: is_cutting && hand.cut !== "join",
	});
	cuts_point(null);
	show_ghost(null);
}

function set_pen(change: Partial<t_pen>): void
{
	pen.set(change);
	pen_bar.show(pen.now());
	show_hands();
	show_notes();
}

/* what a click would cut or join, shown on the strip and on the board */
function cuts_point(bar: number | null): void
{
	const { song, cuts, timing } = session.now();
	const mark = song && bar !== null && steps.now() === "sections"
		? sections_aim(hand.cut, cuts,
			sections_bars(timing, song.rate, song.mono.length), bar) : null;

	track.set_mark(mark);
	board.set_mark(mark);
}

function cuts_click(bar: number, sample: number): void
{
	const { song, cuts, timing } = session.now();

	if (!song)
		return;
	const mark = sections_aim(hand.cut, cuts,
		sections_bars(timing, song.rate, song.mono.length), bar);

	if (hand.cut === "listen")
		play_from(sample);
	else if (mark)
		session.toggle_cut(mark.bar);
	cuts_point(bar);
}

/* the playhead one part of a beat on, or back */
function walk(by: 1 | -1): void
{
	const { song, timing } = session.now();

	if (!song)
		return;
	const tick = notes_step(timing_tick_of(timing, song.rate, player.head()),
		BEAT_TICKS / pen.now().snap, by);

	player.seek(timing_tick_at(timing, song.rate, tick));
}

function show_sections(): void
{
	const { cuts, cutting, game, can_undo, is_cut, timing } = session.now();

	/* 1. the two pictures of them, and the keys */
	track.set_sections(
		["sections", "notes"].includes(steps.now()) ? cuts : null);
	board.set_sections(timing, is_cut ? cuts : null);
	document.body.classList.toggle("is-cut", is_cut);
	/* 2. a question dances to this timing */
	if (is_question())
		beat_light.start(timing.bpm);
	else
		beat_light.stop();
	by_id("count").textContent = String(cuts.length);
	every.value = String(cutting.every);
	every.classList.toggle("off", cutting.own !== null);
	if (steps.now() === "sections")
		by_id<HTMLButtonElement>("undo").disabled = !can_undo;
	by_id("game").textContent = game && GAMES[game];
	for (const key of game_keys)
		key.ariaPressed = String(key.dataset.game === game);
}

function go(page: t_step): void
{
	/* 1. the page, and what it says */
	const is_stuck = page === "sections"
		&& !LANE_GAMES.includes(session.now().game);

	steps.go(page);
	steps.allow(can_go_on());
	if (is_stuck)
		say("no-lane");
	else
		say(page === "timing" ? told.timing : page);
	/* 2. every picture as this page needs it */
	show_sections();
	show_hands();
	show_notes();
	if (page === "sections" || page === "notes")
		track.fit();
	show_player();
}

/* a large key: past the cutting without an answer, it is the common one */
function turn(page: t_step): void
{
	if (page === "notes" && !session.now().is_cut)
		session.cut_every(SECTION_BARS);
	go(page);
}

/* the playhead moves only while the song plays */
function show_player(): void
{
	/* 1. the key, the meter, and both pictures; behind the game page's fog
	 * nobody sees the track */
	play.textContent = player.is_playing() ? "pause" : "play";
	play.ariaPressed = String(player.is_playing());
	if (steps.now() !== "game")
		track.set_head(player.head(), player.is_playing());
	board.set_head(player.head(), player.is_playing());
	if (steps.now() === "notes")
		lane.set_head(player.head(), player.is_playing());
	show_level(player.level());
	cancelAnimationFrame(head.frame);
	/* 2. again, and the light held to the song, only while it plays */
	if (!player.is_playing())
		return;
	head.frame = requestAnimationFrame(show_player);
	if (is_question())
		beat_light.follow(bar_of(player.head()));
}

function toggle_play(): void
{
	if (player.is_playing())
		player.pause();
	else
		player.play();
}

function verdict(found: t_tempo_result | null): t_word
{
	if (!found)
		return "worker-failed";
	if (!found.ok)
		return found.code;
	if (found.sure.bpm < SURE)
		return found.sure.doubt;
	return found.sure.beat < SURE ? "offbeat" : "detected";
}

function new_worker(): Worker
{
	return new Worker("song_worker.js");
}

async function detect(song: t_song): Promise<void>
{
	/* 1. asked, while the numbers fall to zero */
	say("detecting");
	timing_bar.drop();
	const found = await song_worker_tempo(new_worker, song);

	/* 2. another song may be open by now */
	if (session.now().song !== song)
		return;
	if (found?.ok)
		session.set_timing(found.timing);
	else
		track.fail();
	await timing_bar.rise(found?.ok ? found.sure : null);
	if (session.now().song !== song)
		return;
	told.timing = verdict(found);
	if (steps.now() === "timing")
		say(told.timing);
}

async function find_sections(song: t_song): Promise<void>
{
	const { timing } = session.now();

	/* 1. asked; one search at a time */
	for (const key of search_keys)
		key.disabled = true;
	say("finding");
	const cuts = await song_worker_sections(new_worker, song, timing);

	for (const key of search_keys)
		key.disabled = false;
	/* 2. it may be another song by now, or another page */
	if (session.now().song !== song || session.now().timing !== timing)
		return;
	if (cuts)
	{
		session.set_cuts(cuts);
		track.blink();
		board.fall();
	}
	else
		track.fail();
	if (steps.now() === "sections")
		say(cuts ? "found" : "worker-failed");
}

function cut_here(): void
{
	const { cuts } = session.now();
	const bar = Math.round(bar_of(player.head()));

	if (bar > 0 && !cuts.includes(bar))
		session.toggle_cut(bar);
}

/* the playhead to the next section, or back */
function jump(by: 1 | -1): void
{
	const { song, cuts, timing } = session.now();

	if (!song)
		return;
	const bar = sections_jump(cuts, bar_of(player.head()), by);
	const at = Math.max(0, timing_beat_at(timing, song.rate, bar * BAR_BEATS));

	player.seek(at);
	track.show(at);
}

/* the keyboard on the sections page; true when it was one of its keys */
function sections_key(e: KeyboardEvent): boolean
{
	if (CUT_KEYS[e.code])
	{
		hand.cut = CUT_KEYS[e.code];
		show_hands();
	}
	else if (e.code === "Enter" && !e.repeat)
		cut_here();
	else if (e.code === "ArrowLeft" || e.code === "ArrowRight")
		jump(e.code === "ArrowRight" ? 1 : -1);
	else
		return false;
	return true;
}

/* the same for the notes page */
function notes_key(e: KeyboardEvent): boolean
{
	if (PEN_KEYS[e.code])
		set_pen({ tool: PEN_KEYS[e.code] });
	else if (e.code === "KeyG" && !e.repeat)
		set_pen({ is_big: !pen.now().is_big });
	else if (e.code === "ArrowLeft" || e.code === "ArrowRight")
		walk(e.code === "ArrowRight" ? 1 : -1);
	else if (e.code === "ArrowUp" || e.code === "ArrowDown")
		jump(e.code === "ArrowDown" ? 1 : -1);
	else
		return false;
	return true;
}

function undo(): void
{
	if (steps.now() === "notes")
		session.undo_notes();
	else
		session.undo_cut();
}

/* a key of the page shown; true when it was one. Not while typing, and Enter
 * on a button presses that */
function page_key(e: KeyboardEvent): boolean
{
	/* 1. nothing of ours */
	const page = steps.now(), is_command = e.ctrlKey || e.metaKey;

	if (e.target instanceof HTMLInputElement
		|| (e.code === "Enter" && e.target instanceof HTMLButtonElement)
		|| (page !== "sections" && page !== "notes") || e.altKey)
		return false;
	/* 2. undo is the same on both */
	if (is_command && e.code === "KeyZ")
	{
		undo();
		return true;
	}
	if (is_command)
		return false;
	return page === "notes" ? notes_key(e) : sections_key(e);
}

async function open_song(picked: File | undefined): Promise<void>
{
	/* 1. the file as a song */
	if (!picked || (session.now().notes.length > 0 && !window.confirm(LOSE)))
		return;
	say("reading");
	const read = await song_file_read(picked);

	if (!read.ok)
	{
		say(read.code);
		return;
	}
	/* 2. every part gets it, then its tempo is looked for */
	const peaks = peaks_build(read.song.mono);

	track.open(read.song, peaks);
	board.open(read.song, peaks);
	session.open(read.song);
	player.load(read.sound);
	tools.disabled = false;
	play.disabled = false;
	by_id("name").textContent = read.song.name;
	document.body.classList.add("has-song");
	go("timing");
	document.title = `${read.song.name} - w_oditor`;
	await detect(read.song);
}

file.addEventListener("change", () => void open_song(file.files?.[0]));
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) =>
{
	e.preventDefault();
	void open_song(e.dataTransfer?.files[0]);
});
by_id("detect").addEventListener("click", () =>
{
	const song = session.now().song;

	if (song)
		void detect(song);
});
play.addEventListener("click", toggle_play);
by_id("game").addEventListener("click", () => go("game"));
every.addEventListener("change", () => session.cut_every(every.valueAsNumber));
strip_create({
	field: by_id("every_field"), input: every,
	strip: by_id("every_field").querySelector<HTMLElement>(".strip")!,
}, (steps) => session.cut_every(session.now().cutting.every * 2 ** steps));
for (const key of search_keys)
	key.addEventListener("click", () =>
	{
		const song = session.now().song;

		if (song)
			void find_sections(song);
	});
by_id("keep").addEventListener("click", () => session.cut_every(SECTION_BARS));
arrange_keys.show("rows");
set_pen({});
/* nothing is saved yet: the browser asks before notes are lost */
window.addEventListener("beforeunload", (e) =>
{
	if (session.now().notes.length > 0)
		e.preventDefault();
});
/* a key pressed with the pointer keeps no focus: Space plays, and does not
 * press it again */
document.addEventListener("click", (e) =>
{
	if (e.detail > 0 && e.target instanceof Element)
		e.target.closest("button")?.blur();
});
by_id("undo").addEventListener("click", undo);
for (const key of game_keys)
	key.addEventListener("click", () =>
	{
		session.set_game(key.dataset.game as t_game);
		go("sections");
	});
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
/* Space plays, wherever the focus is, except on a button (it presses that) */
document.addEventListener("keydown", (e) =>
{
	if (page_key(e))
	{
		e.preventDefault();
		return;
	}
	if (e.code !== "Space" || e.target instanceof HTMLButtonElement)
		return;
	e.preventDefault();
	if (!e.repeat)
		toggle_play();
});
