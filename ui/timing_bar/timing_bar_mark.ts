// The mark over a readout: how sure the detector is of the number, as an icon
// and a bar. The CSS draws both from data-level and --share.
import { SURE } from "../../shared/index.ts";

/* sure from SURE on, likely from here, unsure below */
const LIKELY = 0.7;

export function mark_level(sure: number): "sure" | "likely" | "unsure"
{
	if (sure >= SURE)
		return "sure";
	return sure >= LIKELY ? "likely" : "unsure";
}

/* null takes the mark away: the number is not the detector's */
export function mark_show(mark: HTMLElement, sure: number | null): void
{
	mark.hidden = sure === null;
	if (sure === null)
		return;
	/* never 100: it is a guess, however good */
	const percent = Math.min(99, Math.round(sure * 100));
	const level = mark_level(sure);

	mark.dataset.level = level;
	mark.style.setProperty("--share", `${percent}%`);
	mark.dataset.tip = `${level}: right in about ${percent} of 100 such songs`;
	mark.ariaLabel = `${level}, ${percent}%`;
}
