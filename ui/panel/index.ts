// A form made of a description: groups of fields that are typed, picked or
// switched on. Real form fields, so that a keyboard and a screen reader know
// them. It is only made anew when other fields are wanted.

type t_base =
	{ readonly id: string; readonly label: string; readonly tip?: string };
export { panel_branch } from "./panel_branch.ts";
export { panel_notes } from "./panel_notes.ts";
export { panel_chart, panel_here, panel_meta } from "./panel_song.ts";

export type t_field =
	| t_base & { readonly kind: "number"; readonly least: number;
		readonly most: number; readonly step: number;
		/* null: the notes it is for do not agree */
		readonly value: number | null; readonly set: (to: number) => void }
	| t_base & { readonly kind: "text"; readonly value: string;
		readonly offers?: readonly string[];
		readonly set: (to: string) => void }
	| t_base & { readonly kind: "pick"; readonly value: string | null;
		readonly options: readonly (readonly [string, string])[];
		readonly set: (to: string) => void }
	| t_base & { readonly kind: "check"; readonly value: boolean | null;
		readonly set: (to: boolean) => void }
	| t_base & { readonly kind: "act"; readonly does: () => void };
export type t_group = { readonly id: string; readonly title: string;
	readonly fields: readonly t_field[] };
export type t_panel =
	{ readonly show: (groups: readonly t_group[]) => void };

type t_held =
{
	/* the fields as they were said last, by id */
	readonly fields: Map<string, t_field>;
	shape: string;
};

function make<K extends keyof HTMLElementTagNameMap>(box: HTMLElement,
	tag: K, text = ""): HTMLElementTagNameMap[K]
{
	const one = box.ownerDocument.createElement(tag);

	one.textContent = text;
	return one;
}

/* what makes a form another form: everything but the values */
function shape_of(groups: readonly t_group[]): string
{
	return JSON.stringify(groups.map((g) => [g.id, g.fields.map((f) =>
		[f.id, f.kind, f.kind === "act" ? f.label : "",
			f.kind === "pick" ? f.options : 0,
			f.kind === "text" ? f.offers : 0,
			f.kind === "number" ? [f.least, f.most, f.step] : 0])]));
}

/* the value goes to the field as it was said last */
function hear(box: HTMLInputElement | HTMLSelectElement, h: t_held,
	id: string): void
{
	box.addEventListener("change", () =>
	{
		const f = h.fields.get(id);

		/* 1. a number is held to its range, no number is taken back */
		if (f?.kind === "number" && box instanceof HTMLInputElement)
		{
			const n = box.valueAsNumber;

			if (Number.isFinite(n))
				f.set(Math.max(f.least, Math.min(f.most, n)));
			else
				write(box, f);
		}
		else if (f?.kind === "check" && box instanceof HTMLInputElement)
			f.set(box.checked);
		else if (f?.kind === "text" || f?.kind === "pick")
			f.set(box.value);
	});
}

function write(box: HTMLElement, f: t_field): void
{
	/* 1. each kind of field has its own way to be empty */
	if (f.kind === "check" && box instanceof HTMLInputElement)
	{
		box.checked = f.value === true;
		box.indeterminate = f.value === null;
	}
	else if (box instanceof HTMLSelectElement && f.kind === "pick")
	{
		box.value = f.value ?? "";
		if (f.value === null)
			box.selectedIndex = -1;
	}
	else if (box instanceof HTMLInputElement && f.kind !== "act")
		box.value = typeof f.value === "number"
			? String(Number(f.value.toFixed(4))) : String(f.value ?? "");
}

function input_of(root: HTMLElement, f: t_field, h: t_held)
	: HTMLInputElement | HTMLSelectElement
{
	/* 1. a list to pick from */
	if (f.kind === "pick")
	{
		const list = make(root, "select");

		list.append(...f.options.map(([value, label]) =>
		{
			const one = make(root, "option", label);

			one.value = value;
			return one;
		}));
		hear(list, h, f.id);
		return list;
	}
	/* 2. anything else is an input */
	const box = make(root, "input");

	box.type = f.kind === "check" ? "checkbox" : f.kind;
	if (f.kind === "number")
		Object.assign(box, { min: String(f.least), max: String(f.most),
			step: String(f.step) });
	hear(box, h, f.id);
	return box;
}

function field_of(root: HTMLElement, f: t_field, h: t_held): HTMLElement
{
	/* 1. a key */
	if (f.kind === "act")
	{
		const key = make(root, "button", f.label);

		key.type = "button";
		key.dataset.id = f.id;
		key.addEventListener("click", () =>
		{
			const now = h.fields.get(f.id);

			if (now?.kind === "act")
				now.does();
		});
		if (f.tip)
			key.dataset.tip = f.tip;
		return key;
	}
	/* 2. a field in its label */
	const label = make(root, "label"), box = input_of(root, f, h);

	label.className = f.kind;
	box.dataset.id = f.id;
	if (f.tip)
		label.dataset.tip = f.tip;
	label.append(...f.kind === "check"
		? [box, make(root, "span", f.label)]
		: [make(root, "span", f.label), box]);
	if (f.kind === "text" && f.offers && box instanceof HTMLInputElement)
	{
		const list = make(root, "datalist");

		list.id = `offers_${f.id}`;
		list.append(...f.offers.map((o) => make(root, "option", o)));
		box.setAttribute("list", list.id);
		label.append(list);
	}
	return label;
}

export function panel_create(root: HTMLElement): t_panel
{
	const h: t_held = { fields: new Map(), shape: "" };

	return {
		show: (groups) =>
		{
			/* 1. other fields: a new form, the focus where it was */
			const shape = shape_of(groups), page = root.ownerDocument;
			const id = page.activeElement instanceof HTMLElement
				&& root.contains(page.activeElement)
				? page.activeElement.dataset.id : undefined;

			h.fields.clear();
			for (const f of groups.flatMap((g) => g.fields))
				h.fields.set(f.id, f);
			if (shape !== h.shape)
			{
				root.replaceChildren(...groups.map((g) =>
				{
					const set = make(root, "fieldset");

					set.dataset.id = g.id;
					set.append(make(root, "legend", g.title),
						...g.fields.map((f) => field_of(root, f, h)));
					return set;
				}));
				h.shape = shape;
				if (id)
					root.querySelector<HTMLElement>(
						`[data-id="${CSS.escape(id)}"]`)?.focus();
			}
			/* 2. their values, but not into what is being typed */
			for (const g of groups)
			{
				root.querySelector(`fieldset[data-id="${g.id}"] > legend`)!
					.textContent = g.title;
				for (const f of g.fields)
				{
					const box = root.querySelector<HTMLElement>(
						`:is(input, select)[data-id="${CSS.escape(f.id)}"]`);

					if (box && (box !== page.activeElement
						|| f.kind !== "text"))
						write(box, f);
				}
			}
		},
	};
}
