// How often core/tempo is right on real songs: a folder of TJA songs (one
// folder each: a .tja that states its BPM and OFFSET, and its .ogg), decoded
// with ffmpeg. The songs are not ours, so this is not part of the check.
//   npm run truth -- <folder> [first] [every] [count]
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { audio_header_rate } from "../core/audio_header/index.ts";
import { tempo_detect } from "../core/tempo/index.ts";

type t_charted = { audio: string; bpm: number; first_s: number };

/* what a chart says, or null when it has no single tempo */
function read_chart(dir: string): t_charted | null
{
	const files = readdirSync(dir);
	const tja = files.find((f) => f.endsWith(".tja"));
	const ogg = files.find((f) => f.endsWith(".ogg"));
	const text = tja ? readFileSync(join(dir, tja), "latin1") : "";
	const bpm = /^BPM:\s*([\d.]+)/m.exec(text);
	const offset = /^OFFSET:\s*(-?[\d.]+)/m.exec(text);

	if (!ogg || !bpm || !offset || /#BPMCHANGE|#DELAY|#MEASURE/.test(text))
		return null;
	return {
		audio: join(dir, ogg), bpm: Number(bpm[1]),
		first_s: -Number(offset[1]),
	};
}

/* one line: tempo ratio, beat error in ms, beats from the chart's bar, how
 * sure of each, the song */
function measure(c: t_charted): string
{
	/* 1. decode at the file's own rate */
	const rate = audio_header_rate(readFileSync(c.audio));

	if (rate === 0)
		return `none\t-\t-\t-\t-\t-\t${c.audio}`;
	const run = spawnSync("ffmpeg", ["-v", "error", "-i", c.audio, "-ac", "1",
		"-f", "f32le", "-"], { maxBuffer: 1 << 30 });
	const mono = new Float32Array(Uint8Array.from(run.stdout).buffer);
	const r = tempo_detect({ mono, rate });

	if (!r.ok)
		return `none\t-\t-\t-\t-\t-\t${c.audio}`;
	/* 2. how far the beat found is from the nearest charted one */
	const beat_s = 60 / c.bpm;
	const beats = (r.timing.offset / rate - c.first_s) / beat_s;
	const off_ms = (beats - Math.round(beats)) * beat_s * 1000;
	const in_bar = ((Math.round(beats) % 4) + 4) % 4;

	return `${(r.timing.bpm / c.bpm).toFixed(4)}\t${off_ms.toFixed(1)}`
		+ `\t${in_bar}`
		+ `\t${r.sure.bpm.toFixed(3)}\t${r.sure.beat.toFixed(3)}`
		+ `\t${r.sure.bar.toFixed(3)}\t${c.audio}`;
}

const [root, first = "0", every = "1", count = "50"] = process.argv.slice(2);

if (!root)
{
	console.error("usage: npm run truth -- <folder> [first] [every] [count]");
	process.exit(2);
}
/* 1. every `every`th folder from `first`, until `count` were charted */
const charts = readdirSync(root).sort()
	.filter((_, i) => i >= Number(first)
		&& (i - Number(first)) % Number(every) === 0)
	.map((name) => read_chart(join(root, name)))
	.filter((c) => c !== null);

for (const chart of charts.slice(0, Number(count)))
	console.log(measure(chart));
