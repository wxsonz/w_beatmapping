// The light of an old tube: a thick soft line that is hottest in the middle,
// seen through a cheap lens that pulls its colours apart towards the edges.
import type { t_look } from "./track_draw.ts";

export type t_point = readonly [number, number];
export type t_beam_line =
{
	/* parts of the line, each with one brightness, 0..1 */
	readonly parts: readonly { at: readonly t_point[]; lit: number }[];
	/* `big`: 1 is its usual size */
	readonly dot: { readonly at: t_point; readonly big: number } | null;
	/* 1: as thick as it gets */
	readonly thick: number;
};

/* drawn at less than half size: less work, and softer when it is blown up */
const SCALE = 0.4;
/* the light across the line, from its rim to its middle: [px wide, share] */
const PROFILE: readonly (readonly [number, number])[] = [
	[60, 0.012], [48, 0.035], [38, 0.08], [29, 0.15], [21, 0.27], [14, 0.48],
	[8.5, 0.78], [5, 1],
];
/* the light of the dot, from its middle to its rim in so many steps */
const BALL_STEPS = 12;
/* the dot is this much bigger than the line */
const DOT = 1.45;
/* how far a colour is pulled: everywhere, px, and per px from the middle */
const SHIFT_PX = 3.4;
const LENS = 0.007;

type t_box = { x: number; y: number; w: number; h: number };
type t_sheet = OffscreenCanvasRenderingContext2D;

function new_sheet(): t_sheet
{
	return new OffscreenCanvas(1, 1).getContext("2d")!;
}

function grey(level: number): string
{
	const v = Math.round(255 * Math.min(1, level));

	return `rgb(${v} ${v} ${v})`;
}

/* the line in greys on black. "lighten" keeps the brighter of two: where the
 * line crosses itself or two parts meet, nothing piles up */
function draw_light(o: t_sheet, line: t_beam_line): void
{
	/* 1. from the rim in */
	o.globalCompositeOperation = "lighten";
	o.lineCap = "round";
	o.lineJoin = "round";
	for (const [wide, share] of PROFILE)
	{
		o.lineWidth = wide * line.thick;
		for (const { at, lit } of line.parts)
		{
			o.strokeStyle = grey(share * lit);
			o.beginPath();
			at.forEach((p) => o.lineTo(...p));
			o.stroke();
		}
	}
	/* 2. the dot, with the same light across it but no steps in it */
	if (line.dot)
	{
		const [x, y] = line.dot.at;
		const rim = (PROFILE[0][0] / 2) * line.thick * DOT * line.dot.big;
		const ball = o.createRadialGradient(x, y, 0, x, y, rim);

		for (let i = 0; i <= BALL_STEPS; i++)
			ball.addColorStop(i / BALL_STEPS,
				grey(1.4 * (1 - i / BALL_STEPS) ** 3));
		o.fillStyle = ball;
		o.fillRect(x - rim, y - rim, 2 * rim, 2 * rim);
	}
}

/* the part of the screen the line's light can reach */
function box_of(line: t_beam_line, w: number, h: number): t_box
{
	/* 1. room for the widest light, the dot's */
	const room = (PROFILE[0][0] / 2) * DOT * (line.dot?.big ?? 1) + 2;
	const all = line.parts.flatMap(({ at }) => at);
	const xs = all.map(([x]) => x), ys = all.map(([, y]) => y);
	const x = Math.max(0, Math.floor(Math.min(...xs) - room));
	const y = Math.max(0, Math.floor(Math.min(...ys) - room));

	/* 2. no further than the screen */
	return {
		x, y, w: Math.min(w, Math.max(...xs) + room) - x,
		h: Math.min(h, Math.max(...ys) + room) - y,
	};
}

/* sheets only grow: a new size would be a new sheet at every frame */
function make_room(o: t_sheet, w: number, h: number): void
{
	if (o.canvas.width < w || o.canvas.height < h)
		Object.assign(o.canvas, {
			width: Math.max(w, o.canvas.width),
			height: Math.max(h, o.canvas.height),
		});
}

export type t_beam = (g: CanvasRenderingContext2D,
	size: { readonly w: number; readonly h: number }, look: t_look,
	line: t_beam_line) => void;

/* the answer draws one line's light over what is there */
export function track_beam_create(): t_beam
{
	const light = new_sheet(), tint = new_sheet();

	return (g, size, look, line) =>
	{
		/* 1. the line on black, only the part it is in */
		const box = box_of(line, size.w, size.h);
		const w = Math.ceil(box.w * SCALE), h = Math.ceil(box.h * SCALE);


		make_room(light, w, h);
		make_room(tint, w, h);
		light.setTransform(1, 0, 0, 1, 0, 0);
		light.globalCompositeOperation = "source-over";
		light.fillStyle = "#000";
		/* all of it: what an older, larger line left would shine through */
		light.fillRect(0, 0, light.canvas.width, light.canvas.height);
		light.setTransform(
			SCALE, 0, 0, SCALE, -box.x * SCALE, -box.y * SCALE);
		draw_light(light, line);
		/* 2. once in each colour, each a little larger than the one before:
		 * the smallest still reaches the screen's edges */
		const least = 1 + (2 * SHIFT_PX) / size.w;

		g.save();
		g.globalCompositeOperation = "lighter";
		[look.beam_in, look.beam, look.beam_out].forEach((colour, i) =>
		{
			tint.globalCompositeOperation = "source-over";
			tint.drawImage(light.canvas, 0, 0);
			tint.globalCompositeOperation = "multiply";
			tint.fillStyle = colour;
			tint.fillRect(0, 0, tint.canvas.width, tint.canvas.height);
			const grow = least + i * LENS;
			const x = size.w / 2 + (box.x - size.w / 2) * grow;
			const y = size.h / 2 + (box.y - size.h / 2) * grow;

			g.drawImage(tint.canvas, 0, 0, w, h, x + (i - 1) * SHIFT_PX,
				y + (i - 1) * SHIFT_PX * 0.4,
				(w / SCALE) * grow, (h / SCALE) * grow);
		});
		g.restore();
	};
}
