// A row of keys of which one is down at a time: the tools, the arrangements.
// A key's `value` in ui/index.html says what it picks.

export type t_tool_keys = { readonly show: (value: string) => void };

export function tool_keys_create(row: HTMLElement,
	picked: (value: string) => void): t_tool_keys
{
	const keys = [...row.querySelectorAll("button")];

	for (const key of keys)
		key.addEventListener("click", () => picked(key.value));
	return {
		show: (value) =>
		{
			for (const key of keys)
				key.ariaPressed = String(key.value === value);
		},
	};
}
