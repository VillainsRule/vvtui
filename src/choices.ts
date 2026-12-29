import { dim, paint } from './style.js';
import type { Theme } from './theme.js';
import { textWidth, wrap } from './text.js';

export interface Choice<T> {
    value: T;
    label: string;
    description?: string;
    disabled?: boolean;
}

export type ChoiceInput<T> = Choice<T> | (T & string);

export const normalize = <T>(choices: readonly ChoiceInput<T>[]): Choice<T>[] =>
    choices.map((choice) => (typeof choice === 'string' ? { value: choice, label: choice } : (choice as Choice<T>)));

export const step = <T>(choices: Choice<T>[], from: number, by: 1 | -1) => {
    for (let i = 1; i <= choices.length; i++) {
        const next = (((from + by * i) % choices.length) + choices.length) % choices.length;
        if (!choices[next]?.disabled) return next;
    }
    return from;
};

export const list = <T>(theme: Theme, choices: Choice<T>[], index: number, space: number, limit: number, row: (choice: Choice<T>, active: boolean) => string) => {
    if (!choices.length) return [];
    const columns = Math.max(1, (process.stdout.columns || 80) - theme.indent);
    const gap = ' '.repeat(textWidth(theme.symbols.pointer));
    const line = (i: number) => {
        const choice = choices[i]!;
        const active = i === index;
        const pointer = active ? paint(theme.secondary, theme.symbols.pointer) : gap;
        const description = choice.description ? `  ${dim(choice.description)}` : '';
        return `  ${pointer} ${row(choice, active)}${description}`;
    };
    const height = (text: string) => wrap([text], columns).rows.length;
    const fits = (start: number, end: number, used: number) => used + Number(start > 0) + Number(end < choices.length) <= space;

    const rows = [line(index)];
    let start = index;
    let end = index + 1;
    let used = height(rows[0]!);

    while (rows.length < limit) {
        const above = start > 0 ? line(start - 1) : undefined;
        const below = end < choices.length ? line(end) : undefined;
        const up = above !== undefined && fits(start - 1, end, used + height(above));
        const down = below !== undefined && fits(start, end + 1, used + height(below));
        if (down && (!up || end - 1 - index <= index - start)) {
            rows.push(below);
            used += height(below);
            end++;
        } else if (up) {
            rows.unshift(above);
            used += height(above);
            start--;
        } else break;
    }

    return [...(start ? [dim(`    ↑ ${start} more`)] : []), ...rows, ...(end < choices.length ? [dim(`    ↓ ${choices.length - end} more`)] : [])];
};
