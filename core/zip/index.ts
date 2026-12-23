// Zip archives (.osz is one): written without packing, since audio is packed
// already; read whether packed or not.

export type t_zip_file = { readonly name: string; readonly bytes: Uint8Array };

const LOCAL = 0x04034b50, ENTRY = 0x02014b50, END = 0x06054b50;
/* 1980-01-01: the first day a zip knows. The same files, the same archive */
const DAY = 0x21;
/* names are UTF-8 */
const UTF8 = 0x800;

function crc_table(): Uint32Array
{
	return Uint32Array.from({ length: 256 }, (_, n) =>
	{
		let c = n;

		for (let k = 0; k < 8; k++)
			c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		return c;
	});
}

export function zip_crc(bytes: Uint8Array): number
{
	const table = crc_table();
	let c = 0xffffffff;

	for (let i = 0; i < bytes.length; i++)
		c = table[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
}

/* the 26 bytes both kinds of header share, from "version needed" on */
function header(v: DataView, at: number, f: { crc: number; size: number;
	name: number }): void
{
	v.setUint16(at, 20, true);
	v.setUint16(at + 2, UTF8, true);
	v.setUint16(at + 8, DAY, true);
	v.setUint32(at + 10, f.crc, true);
	v.setUint32(at + 14, f.size, true);
	v.setUint32(at + 18, f.size, true);
	v.setUint16(at + 22, f.name, true);
}

export function zip_write(files: readonly t_zip_file[]): Uint8Array
{
	/* 1. room for all of it: twice the names, once the bytes */
	const names = files.map((f) => new TextEncoder().encode(f.name));
	const size = files.reduce((sum, f, i) =>
		sum + 76 + 2 * names[i].length + f.bytes.length, 22);
	const out = new Uint8Array(size), v = new DataView(out.buffer);
	const list = files.map((f, i) => ({ crc: zip_crc(f.bytes),
		size: f.bytes.length, name: names[i].length, from: 0 }));
	let at = 0;

	/* 2. each file after its header */
	files.forEach((f, i) =>
	{
		list[i].from = at;
		v.setUint32(at, LOCAL, true);
		header(v, at + 4, list[i]);
		out.set(names[i], at + 30);
		out.set(f.bytes, at + 30 + names[i].length);
		at += 30 + names[i].length + f.bytes.length;
	});
	/* 3. the list of them, and its end */
	const start = at;

	files.forEach((_, i) =>
	{
		v.setUint32(at, ENTRY, true);
		v.setUint16(at + 4, 20, true);
		header(v, at + 6, list[i]);
		v.setUint32(at + 42, list[i].from, true);
		out.set(names[i], at + 46);
		at += 46 + names[i].length;
	});
	v.setUint32(at, END, true);
	v.setUint16(at + 8, files.length, true);
	v.setUint16(at + 10, files.length, true);
	v.setUint32(at + 12, at - start, true);
	v.setUint32(at + 16, start, true);
	return out;
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array>
{
	const stream = new Blob([bytes.slice()]).stream()
		.pipeThrough(new DecompressionStream("deflate-raw"));

	return new Uint8Array(await new Response(stream).arrayBuffer());
}

/* every file in it; null when it is no zip or is broken */
export async function zip_read(b: Uint8Array): Promise<t_zip_file[] | null>
{
	/* 1. the end, from the back: a comment may follow it */
	const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
	let end = b.length - 22;

	while (end >= 0 && v.getUint32(end, true) !== END)
		end--;
	if (end < 0)
		return null;
	/* 2. each entry of the list, then its bytes */
	const out: t_zip_file[] = [];
	let at = v.getUint32(end + 16, true);

	try
	{
		for (let n = v.getUint16(end + 10, true); n > 0; n--)
		{
			const how = v.getUint16(at + 10, true);
			const size = v.getUint32(at + 20, true);
			const len = v.getUint16(at + 28, true);
			const from = v.getUint32(at + 42, true);
			const data = from + 30 + v.getUint16(from + 26, true)
				+ v.getUint16(from + 28, true);
			const name = new TextDecoder().decode(
				b.subarray(at + 46, at + 46 + len));
			const packed = b.subarray(data, data + size);

			if (v.getUint32(at, true) !== ENTRY || (how !== 0 && how !== 8))
				return null;
			if (!name.endsWith("/"))
				out.push({ name,
					bytes: how === 0 ? packed : await inflate(packed) });
			at += 46 + len + v.getUint16(at + 30, true)
				+ v.getUint16(at + 32, true);
		}
		return out;
	}
	catch
	{
		return null;
	}
}
