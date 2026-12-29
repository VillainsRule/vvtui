export const CURSOR = '\uE000';

const segmenter = new Intl.Segmenter();
const wide = /[\u1100-\u115F\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uA000-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6\u{20000}-\u{3FFFD}]|\p{Emoji_Presentation}|\uFE0F/u;
const invisible = /^[\p{Mn}\p{Me}\p{Cf}]+$/u;
const token = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|[^\x1b]+|\x1b/g;
const ansi = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g;

export const graphemes = (text: string) => Array.from(segmenter.segment(text), (s) => s.segment);

export const width = (grapheme: string) => (invisible.test(grapheme) ? 0 : wide.test(grapheme) ? 2 : 1);

export const textWidth = (text: string) => graphemes(text.replace(ansi, '')).reduce((sum, g) => sum + width(g), 0);

export const sanitize = (text: string, multiline = false) => {
    const clean = text.replace(ansi, '').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\x00-\x09\x0B-\x1F\x7F-\x9F\uE000]/g, '');
    return multiline ? clean : clean.replace(/\n/g, ' ');
};

export const wrap = (lines: string[], columns: number) => {
    const rows: string[] = [];
    let cursor: { row: number; col: number } | undefined;
    for (const line of lines.join('\n').split('\n')) {
        let used = 0;
        rows.push('');
        for (const [part] of line.matchAll(token)) {
            if (part.startsWith('\x1b')) {
                rows[rows.length - 1] += part;
                continue;
            }
            for (const g of graphemes(part)) {
                const size = g === CURSOR ? 0 : width(g);
                if (used + size > columns || (g === CURSOR && used >= columns)) {
                    rows.push('');
                    used = 0;
                }
                if (g === CURSOR) cursor = { row: rows.length - 1, col: used };
                else rows[rows.length - 1] += g;
                used += size;
            }
        }
    }
    return { rows, cursor };
};
