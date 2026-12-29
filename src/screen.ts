import { wrap } from './text.js';

export const createScreen = (indent: number, spacing: number) => {
    let cursorRow = 0;

    const erase = () => `${cursorRow ? `\x1b[${cursorRow}A` : ''}\r\x1b[J`;

    const draw = (lines: string[]) => {
        const columns = Math.max(1, (process.stdout.columns || 80) - indent);
        const height = Math.max(1, (process.stdout.rows || 24) - 1);
        const blank = Array<string>(spacing).fill('');
        const wrapped = wrap([...blank, ...lines, ...blank], columns);
        const at = wrapped.cursor;
        const start = Math.max(0, Math.min((at?.row ?? wrapped.rows.length - 1) - height + 1, wrapped.rows.length - height));
        const rows = wrapped.rows.slice(start, start + height).map((row) => (row ? ' '.repeat(indent) + row : row));
        const row = at ? at.row - start : rows.length - 1;
        const up = rows.length - 1 - row;
        const move = at ? `${up ? `\x1b[${up}A` : ''}\r${at.col + indent ? `\x1b[${at.col + indent}C` : ''}\x1b[?25h` : '';
        process.stdout.write(`\x1b[?25l${erase()}${rows.join('\r\n')}${move}`);
        cursorRow = row;
    };

    const close = () => {
        process.stdout.write('\r\n\x1b[?25h');
        cursorRow = 0;
    };

    return { draw, close };
};
