// The worker's own side: a song in, its tempo or its sections out. Bundled on
// its own.
import { sections_bars, sections_find } from "../../core/sections/index.ts";
import { tempo_detect } from "../../core/tempo/index.ts";
import type { t_question } from "./index.ts";

self.onmessage = ({ data }: MessageEvent<t_question>) =>
{
	const { mono, rate, timing } = data;

	self.postMessage(timing
		? sections_find({ mono, rate, timing },
			sections_bars(timing, rate, mono.length))
		: tempo_detect({ mono, rate }));
};
