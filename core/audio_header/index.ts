// The sample rate written in an audio file's first bytes. The browser decodes
// to any rate it is asked for and never says the file's own.

const MP3_RATES = [44100, 48000, 32000];

function is_text(b: Uint8Array, at: number, text: string): boolean
{
	return [...text].every((c, i) => b[at + i] === c.charCodeAt(0));
}

function u32_le(b: Uint8Array, at: number): number
{
	return at + 4 > b.length
		? 0 : new DataView(b.buffer, b.byteOffset).getUint32(at, true);
}

function wav_rate(b: Uint8Array): number
{
	for (let at = 12; at + 16 <= b.length;)
	{
		if (is_text(b, at, "fmt "))
			return u32_le(b, at + 12);
		at += 8 + u32_le(b, at + 4) + (u32_le(b, at + 4) & 1);
	}
	return 0;
}

/* every stream starts with a page of its own, a cover picture's too. The
 * sound's holds: 1 "vorbis" version(4) channels(1) rate(4), or an Opus head
 * (Opus always plays at 48000) */
function ogg_rate(b: Uint8Array): number
{
	for (let page = 0; is_text(b, page, "OggS");)
	{
		const sizes = b.subarray(page + 27, page + 27 + (b[page + 26] ?? 0));
		const at = page + 27 + sizes.length;

		if (is_text(b, at + 1, "vorbis"))
			return u32_le(b, at + 12);
		if (is_text(b, at, "OpusHead"))
			return 48000;
		page = at + sizes.reduce((x, y) => x + y, 0);
	}
	return 0;
}

/* the first MPEG frame after an ID3 tag */
function mp3_rate(b: Uint8Array): number
{
	/* 1. past the tag: its size is four 7-bit bytes */
	let at = 0;

	if (is_text(b, 0, "ID3"))
		at = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
	/* 2. the first frame head: version 3 is MPEG-1, 2 MPEG-2, 0 MPEG-2.5 */
	for (; at + 4 <= b.length; at++)
	{
		const version = (b[at + 1] >> 3) & 3, index = (b[at + 2] >> 2) & 3;
		const layer = (b[at + 1] >> 1) & 3;

		if (b[at] !== 0xff || (b[at + 1] & 0xe0) !== 0xe0)
			continue;
		if (version === 1 || index === 3 || layer === 0)
			continue;
		if (version === 3)
			return MP3_RATES[index];
		return MP3_RATES[index] / (version === 2 ? 2 : 4);
	}
	return 0;
}

/* Hz, or 0 when the file is none of WAV, Ogg, FLAC and MP3 */
export function audio_header_rate(b: Uint8Array): number
{
	if (is_text(b, 0, "RIFF") && is_text(b, 8, "WAVE"))
		return wav_rate(b);
	if (is_text(b, 0, "OggS"))
		return ogg_rate(b);
	if (is_text(b, 0, "fLaC") && b.length > 20)
		return (b[18] << 12) | (b[19] << 4) | (b[20] >> 4);
	return mp3_rate(b);
}
