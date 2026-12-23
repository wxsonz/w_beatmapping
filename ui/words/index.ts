// Every sentence the page says, by its code (CODE-11).

/* the words of every code and state the page can be in (CODE-11) */
export const WORDS =
{
	"reading": "reading the song",
	"detecting": "detecting the BPM",
	"detected": "check it by ear: play clicks on every beat",
	"double": "check it by ear: the BPM could be double that",
	"half": "check it by ear: the BPM could be half that",
	"changes": "check it by ear: the tempo seems to change in this song",
	"offbeat": "check it by ear: BAR 1 could be half a beat off",
	"tempo-no-beat": "no beat found: type the BPM,"
		+ " drag BAR 1 to the first beat",
	"worker-failed": "the detector could not start: reload the page",
	"song-not-audio": "this browser cannot play that file",
	"game": "",
	"sections": "",
	"no-lane": "next is only for osu!taiko and TJA so far:"
		+ " the other games are not built yet",
	"notes": "",
	"finding": "listening for where the song changes",
	"found": "cut where the song changes: check them by ear",
} as const;
export type t_word = keyof typeof WORDS;
