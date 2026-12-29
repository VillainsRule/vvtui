import { list, normalize, step, type ChoiceInput } from '../choices.js';
import { prompt, type BaseOptions } from '../prompt.js';
import { dim, paint } from '../style.js';

export interface MultiselectOptions<T> extends BaseOptions<T[]> {
    options: readonly ChoiceInput<T>[];
    brackets?: boolean;
    min?: number;
    max?: number;
    limit?: number;
}

export const multiselect = <T = string>(options: MultiselectOptions<T>) =>
    prompt<T[]>(options, (theme) => {
        const { min = 0, max = Infinity } = options;
        const choices = normalize(options.options);
        if (!choices.some((c) => !c.disabled)) throw new Error('vvtui: multiselect needs at least one enabled choice');
        const chosen = new Set(choices.flatMap((c, i) => (options.default?.includes(c.value) ? [i] : [])));
        let index = step(choices, -1, 1);
        let full = false;

        const mark = (on: boolean) => {
            if (options.brackets) return `[${on ? paint(theme.secondary, 'x') : ' '}]`;
            return on ? paint(theme.secondary, theme.symbols.checked) : dim(theme.symbols.unchecked);
        };

        return {
            view: () => ({
                rows: (space) =>
                    list(theme, choices, index, space, options.limit ?? Infinity, (choice, active) => {
                        const label = choice.disabled ? dim(choice.label) : paint(active ? theme.secondary : theme.primary, choice.label);
                        return `${mark(chosen.has(choices.indexOf(choice)))} ${label}`;
                    }),
                ...(full ? { hint: `pick at most ${max}` } : {}),
            }),
            key: (str, key) => {
                full = false;
                if (key.name === 'return' || key.name === 'enter') return 'submit';
                if (key.name === 'up' || key.name === 'k') index = step(choices, index, -1);
                else if (key.name === 'down' || key.name === 'j' || key.name === 'tab') index = step(choices, index, 1);
                else if (key.name === 'space') {
                    if (chosen.has(index)) chosen.delete(index);
                    else if (chosen.size < max) chosen.add(index);
                    else full = true;
                } else if (str === 'a') {
                    const enabled = choices.flatMap((c, i) => (c.disabled ? [] : [i]));
                    if (enabled.every((i) => chosen.has(i))) enabled.forEach((i) => chosen.delete(i));
                    else enabled.forEach((i) => chosen.size < max && chosen.add(i));
                } else return 'ignore';
                return 'render';
            },
            result: () => {
                if (chosen.size < min) return { error: `pick at least ${min}` };
                return { value: choices.filter((_, i) => chosen.has(i)).map((c) => c.value) };
            },
            display: (value) => choices.filter((c) => value.includes(c.value)).map((c) => c.label).join(', ') || 'none',
        };
    });
