// A row of keys of which one is down at a time: the tools, the arrangements.
// A key's `value` says what it picks; keys may come and go.

export type t_tool_keys = { readonly show: (value: string) => void };

export function tool_keys_create(row: HTMLElement,
	picked: (value: string) => void): t_tool_keys
{
	/* 1. one listener: the keys may change */
	row.addEventListener("click", (e) =>
	{
		const key = e.target instanceof Element
			? e.target.closest("button") : null;

		if (key)
			picked(key.value);
	});
	/* 2. only what is said goes down */
	return {
		show: (value) =>
		{
			for (const key of row.querySelectorAll("button"))
				key.ariaPressed = String(key.value === value);
		},
	};
}
