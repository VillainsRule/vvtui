import { list, normalize, step, type ChoiceInput } from '../choices.js';
import { prompt, type BaseOptions } from '../prompt.js';
import { dim, paint } from '../style.js';

export interface SelectOptions<T> extends BaseOptions<T> {
    options: readonly ChoiceInput<T>[];
    limit?: number;
}

export const select = <T = string>(options: SelectOptions<T>) =>
    prompt<T>(options, (theme) => {
        const choices = normalize(options.options);
        if (!choices.some((c) => !c.disabled)) throw new Error('vvtui: select needs at least one enabled choice');
        const preset = choices.findIndex((c) => c.value === options.default && !c.disabled);
        let index = preset === -1 ? step(choices, -1, 1) : preset;

        return {
            view: () => ({
                rows: (space) =>
                    list(theme, choices, index, space, options.limit ?? Infinity, (choice, active) =>
                        choice.disabled ? dim(choice.label) : paint(active ? theme.secondary : theme.primary, choice.label),
                    ),
            }),
            key: (_, key) => {
                if (key.name === 'return' || key.name === 'enter') return 'submit';
                if (key.name === 'up' || key.name === 'k') index = step(choices, index, -1);
                else if (key.name === 'down' || key.name === 'j' || key.name === 'tab') index = step(choices, index, 1);
                else return 'ignore';
                return 'render';
            },
            result: () => ({ value: choices[index]!.value }),
            display: (value) => choices.find((c) => c.value === value)?.label ?? String(value),
        };
    });
