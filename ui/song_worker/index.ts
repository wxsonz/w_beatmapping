// Asks what takes a while to hear in a song off the page's own thread, so the
// track stays live.
import type { t_sections_found } from "../../core/sections/index.ts";
import type { t_song, t_tempo_result, t_timing } from "../../shared/index.ts";

export type t_question =
{
	readonly mono: Float32Array;
	readonly rate: number;
	/* null: what is it? else: where are the sections? */
	readonly timing: t_timing | null;
};

/* `start` makes a fresh worker: one per question, ended by its answer; null
 * when it could not start or broke */
function ask<T>(
	start: () => Worker, question: t_question): Promise<T | null>
{
	return new Promise((resolve) =>
	{
		/* 1. its answer or its failure ends it */
		const worker = start();

		worker.onmessage = (e: MessageEvent<T>) =>
		{
			worker.terminate();
			resolve(e.data);
		};
		worker.onerror = () =>
		{
			worker.terminate();
			resolve(null);
		};
		/* 2. the question (a copy: the page keeps its own) */
		worker.postMessage(question);
	});
}

export function song_worker_tempo(
	start: () => Worker, { mono, rate }: t_song): Promise<t_tempo_result | null>
{
	return ask(start, { mono, rate, timing: null });
}

/* the bars the sections start at, and which bars are alike */
export function song_worker_sections(start: () => Worker,
	{ mono, rate }: t_song, timing: t_timing): Promise<t_sections_found | null>
{
	return ask(start, { mono, rate, timing });
}
