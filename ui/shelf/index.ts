// The songs that were worked on, kept in the browser's own store (IndexedDB):
// the work as text, the song as the file it came from.

export type t_saved =
{
	readonly id: string;
	readonly name: string;
	/* when it was saved, ms since 1970 */
	readonly saved_ms: number;
	/* what it has, for the list: "osu!mania, TJA" */
	readonly says: string;
	readonly work: string;
};
export type t_shelf =
{
	/* the last one first; [] when the browser has no store */
	readonly list: () => Promise<t_saved[]>;
	readonly save: (one: t_saved) => Promise<boolean>;
	/* the song's file, once for each */
	readonly keep: (id: string, song: File) => Promise<boolean>;
	readonly song: (id: string) => Promise<File | null>;
	readonly drop: (id: string) => Promise<void>;
};

/* the first name of the page: kept, or saved songs would not be found */
const NAME = "w_oditor";
const WORK = "work", SONGS = "songs";

function answer<T>(ask: IDBRequest<T>): Promise<T>
{
	return new Promise((resolve, reject) =>
	{
		ask.onsuccess = () => resolve(ask.result);
		ask.onerror = () => reject(ask.error);
	});
}

function open(store: IDBFactory): Promise<IDBDatabase>
{
	const ask = store.open(NAME, 1);

	ask.onupgradeneeded = () =>
	{
		ask.result.createObjectStore(WORK, { keyPath: "id" });
		ask.result.createObjectStore(SONGS);
	};
	return answer(ask);
}

/* `store` is the window's indexedDB; without a working one nothing is kept,
 * and nothing breaks */
export function shelf_create(store: IDBFactory | undefined): t_shelf
{
	const h: { base: Promise<IDBDatabase> | null } = { base: null };
	/* 1. every use opens the store first; no store, no answer */
	const use = async <T>(name: string, mode: IDBTransactionMode,
		ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> =>
	{
		try
		{
			h.base ??= open(store!);
			const base = await h.base;

			return await answer(ask(base.transaction(name, mode)
				.objectStore(name)));
		}
		catch
		{
			return null;
		}
	};

	/* 2. the work and the songs, side by side */
	return {
		list: async () => ((await use<t_saved[]>(WORK, "readonly",
			(s) => s.getAll())) ?? [])
			.sort((a, b) => b.saved_ms - a.saved_ms),
		save: async (one) =>
			await use(WORK, "readwrite", (s) => s.put(one)) !== null,
		keep: async (id, song) =>
			await use(SONGS, "readwrite", (s) => s.put(song, id)) !== null,
		song: async (id) => await use<File | undefined>(SONGS, "readonly",
			(s) => s.get(id)) ?? null,
		drop: async (id) =>
		{
			await use(WORK, "readwrite", (s) => s.delete(id));
			await use(SONGS, "readwrite", (s) => s.delete(id));
		},
	};
}
