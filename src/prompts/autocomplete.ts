import { list, normalize, step, type Choice, type ChoiceInput } from '../choices.js';
import { prompt, type InlineOptions } from '../prompt.js';
import { frames } from '../spinner.js';
import { dim, paint, underline } from '../style.js';
import { CURSOR, graphemes, sanitize } from '../text.js';

export interface AutocompleteOptions<T> extends InlineOptions<T> {
    options?: readonly ChoiceInput<T>[];
    source?: (query: string) => readonly ChoiceInput<T>[] | Promise<readonly ChoiceInput<T>[]>;
    limit?: number;
}

export const autocomplete = <T = string>(options: AutocompleteOptions<T>) =>
    prompt<T>(options, (theme, refresh) => {
        const all = normalize(options.options ?? []);
        let query: string[] = [];
        let at = 0;
        let matches: Choice<T>[] = [];
        let index = 0;
        let request = 0;
        let tick = 0;
        let failure = '';
        let timer: NodeJS.Timeout | undefined;

        const settle = () => {
            clearInterval(timer);
            timer = undefined;
        };

        const show = (found: Choice<T>[]) => {
            matches = found;
            index = found[0]?.disabled ? step(found, 0, 1) : 0;
        };

        const search = () => {
            const text = query.join('');
            const id = ++request;
            failure = '';
            if (!options.source) return show(all.filter((c) => c.label.toLowerCase().includes(text.toLowerCase())));
            timer ??= setInterval(() => {
                tick++;
                refresh();
            }, 80);
            new Promise<readonly ChoiceInput<T>[]>((done) => done(options.source!(text))).then(
                (found) => {
                    if (id !== request) return;
                    settle();
                    show(normalize(found));
                    refresh();
                },
                (reason: unknown) => {
                    if (id !== request) return;
                    settle();
                    show([]);
                    failure = reason instanceof Error ? reason.message : String(reason);
                    refresh();
                },
            );
        };

        const highlight = (label: string, active: boolean) => {
            const color = active ? theme.secondary : theme.primary;
            const text = query.join('');
            const start = text ? label.toLowerCase().indexOf(text.toLowerCase()) : -1;
            if (start === -1) return paint(color, label);
            const end = start + text.length;
            return paint(color, `${label.slice(0, start)}${underline(label.slice(start, end))}${label.slice(end)}`);
        };

        const status = () => {
            if (timer) return [`    ${paint(theme.secondary, frames.dots[tick % frames.dots.length]!)} ${dim('searching')}`];
            if (failure) return [`    ${paint('red', failure)}`];
            if (!matches.length) return [dim('    no matches')];
            if (query.length && !options.source) return [dim(`    ${matches.length} of ${all.length}`)];
            return [];
        };

        search();

        return {
            view: () => ({
                value: `${paint(theme.primary, query.slice(0, at).join(''))}${CURSOR}${paint(theme.primary, query.slice(at).join(''))}`,
                rows: (space) => {
                    const below = status();
                    const found = timer ? [] : list(theme, matches, index, space - below.length, options.limit ?? Infinity, (c, active) => (c.disabled ? dim(c.label) : highlight(c.label, active)));
                    return [...found, ...below];
                },
            }),
            key: (str, key) => {
                if (key.name === 'return' || key.name === 'enter') return 'submit';
                if (key.name === 'up') index = step(matches, index, -1);
                else if (key.name === 'down' || key.name === 'tab') index = step(matches, index, 1);
                else if (key.name === 'left') at = Math.max(0, at - 1);
                else if (key.name === 'right') at = Math.min(query.length, at + 1);
                else if (key.name === 'backspace') {
                    if (!at) return 'ignore';
                    query.splice(--at, 1);
                    search();
                } else if (key.ctrl && key.name === 'u') {
                    query = query.slice(at);
                    at = 0;
                    search();
                } else if (str && !key.ctrl && !key.meta) {
                    const incoming = graphemes(sanitize(str));
                    if (!incoming.length) return 'ignore';
                    query.splice(at, 0, ...incoming);
                    at += incoming.length;
                    search();
                } else return 'ignore';
                return 'render';
            },
            result: () => {
                const choice = matches[index];
                return timer || !choice || choice.disabled ? undefined : { value: choice.value };
            },
            display: (value) => matches.find((c) => c.value === value)?.label ?? String(value),
            dispose: () => {
                request++;
                settle();
            },
        };
    });
