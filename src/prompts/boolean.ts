import { prompt, type InlineOptions } from '../prompt.js';
import { dim, paint, underline } from '../style.js';

export interface BooleanOptions extends InlineOptions<boolean> {
    labels?: [on: string, off: string];
}

const boolean = (options: BooleanOptions, fallback: [string, string], separator: string, letters: boolean) =>
    prompt<boolean>(options, (theme) => {
        const [on, off] = options.labels ?? fallback;
        let value = options.default ?? false;
        const side = (label: string, active: boolean) => (active ? paint(theme.secondary, underline(label)) : dim(label));

        return {
            view: () => ({ value: `${side(on, value)}${separator}${side(off, !value)}` }),
            key: (str, key) => {
                const letter = str.toLowerCase();
                if (key.name === 'return' || key.name === 'enter') return 'submit';
                if (letters && (letter === 'y' || letter === 'n')) {
                    value = letter === 'y';
                    return 'submit';
                }
                if (key.name === 'left') value = true;
                else if (key.name === 'right') value = false;
                else if (key.name === 'space' || key.name === 'tab') value = !value;
                else return 'ignore';
                return 'render';
            },
            result: () => ({ value }),
            display: (result) => (result ? on : off),
        };
    });

export const confirm = (options: BooleanOptions) => boolean(options, ['yes', 'no'], ` ${dim('/')} `, true);

export const toggle = (options: BooleanOptions) => boolean(options, ['on', 'off'], '  ', false);
