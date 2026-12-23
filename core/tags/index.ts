// The title and the artist that a song's file says it has: ID3v2 in MP3s,
// Vorbis comments in FLAC and Ogg. Whatever is broken in there reads as "".

export type t_tags = { readonly title: string; readonly artist: string };

const NONE: t_tags = { title: "", artist: "" };
/* the comments of an Ogg file are on its first pages */
const OGG_PAGES = 64;
const ENCODINGS = ["latin1", "utf-16", "utf-16be", "utf-8"];

function ascii(bytes: Uint8Array, at: number, long: number): string
{
	return String.fromCharCode(...bytes.subarray(at, at + long));
}

/* a number of `long` bytes, the first the largest; `bits` in each byte */
function number_at(bytes: Uint8Array, at: number, long: number,
	bits = 8): number
{
	return bytes.subarray(at, at + long).reduce(
		(n, one) => n * 2 ** bits + one, 0);
}

/* the text of a frame: its first byte is the encoding; many are cut at the
 * first 0, as only version 2.4 has several */
function id3_text(frame: Uint8Array): string
{
	return new TextDecoder(ENCODINGS[frame[0]] ?? "utf-8")
		.decode(frame.subarray(1)).split("\0")[0].trim();
}

function id3_read(bytes: Uint8Array): t_tags
{
	/* 1. version 2.2 has shorter names and sizes than 2.3 and 2.4 */
	const version = bytes[3], is_old = version === 2;
	const name = is_old ? 3 : 4, head = is_old ? 6 : 10;
	const end = Math.min(bytes.length, 10 + number_at(bytes, 6, 4, 7));
	const has_more = version > 2 && (bytes[5] & 0x40) !== 0;
	const found = { ...NONE } as { title: string; artist: string };
	let at = 10;

	if (has_more)
		at += version === 4 ? number_at(bytes, 10, 4, 7)
			: number_at(bytes, 10, 4) + 4;
	/* 2. every frame until the padding */
	while (at + head < end && bytes[at] !== 0)
	{
		const id = ascii(bytes, at, name);
		const size = number_at(bytes, at + name, name, version === 4 ? 7 : 8);
		const frame = bytes.subarray(at + head, at + head + size);

		if (id === "TIT2" || id === "TT2")
			found.title = id3_text(frame);
		if (id === "TPE1" || id === "TP1")
			found.artist = id3_text(frame);
		at += head + size;
	}
	return found;
}

/* "TITLE=...", each with its length before it, after the maker's name */
function comments_read(bytes: Uint8Array): t_tags
{
	/* 1. how many there are */
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
	const size = (at: number): number =>
		at + 4 <= bytes.length ? view.getUint32(at, true) : 0;
	const lines = new Map<string, string>();
	let at = 4 + size(0);
	const count = size(at);

	at += 4;
	for (let i = 0; i < count && at + 4 <= bytes.length; i++)
	{
		/* 2. of several artists all are said */
		const long = size(at), [key, ...rest] = new TextDecoder()
			.decode(bytes.subarray(at + 4, at + 4 + long)).split("=");
		const name = key.toUpperCase(), was = lines.get(name);

		if (name === "TITLE" || name === "ARTIST")
			lines.set(name, (was ? `${was}, ` : "") + rest.join("=").trim());
		at += 4 + long;
	}
	return { title: lines.get("TITLE") ?? "",
		artist: lines.get("ARTIST") ?? "" };
}

function flac_read(bytes: Uint8Array): t_tags
{
	/* its blocks: a kind, whether it is the last one, a size */
	for (let at = 4, is_last = false; !is_last && at + 4 < bytes.length;)
	{
		const long = number_at(bytes, at + 1, 3);

		if ((bytes[at] & 0x7f) === 4)
			return comments_read(bytes.subarray(at + 4, at + 4 + long));
		is_last = (bytes[at] & 0x80) !== 0;
		at += 4 + long;
	}
	return NONE;
}

function ogg_read(bytes: Uint8Array): t_tags
{
	/* 1. what is in the first pages, one after the other */
	const parts: number[] = [];

	for (let at = 0, i = 0;
		i < OGG_PAGES && ascii(bytes, at, 4) === "OggS"; i++)
	{
		const table = bytes.subarray(at + 27, at + 27 + bytes[at + 26]);
		const from = at + 27 + table.length;
		const long = table.reduce((sum, one) => sum + one, 0);

		for (const one of bytes.subarray(from, from + long))
			parts.push(one);
		at = from + long;
	}
	/* 2. the comments begin with their codec's word */
	const all = new Uint8Array(parts), words = ["\x03vorbis", "OpusTags"];

	for (let at = 0; at < all.length; at++)
		for (const word of words)
			if (all[at] === word.charCodeAt(0)
				&& ascii(all, at, word.length) === word)
				return comments_read(all.subarray(at + word.length));
	return NONE;
}

export function tags_read(bytes: Uint8Array): t_tags
{
	if (ascii(bytes, 0, 3) === "ID3")
		return id3_read(bytes);
	if (ascii(bytes, 0, 4) === "fLaC")
		return flac_read(bytes);
	return ascii(bytes, 0, 4) === "OggS" ? ogg_read(bytes) : NONE;
}
