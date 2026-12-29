import { createScreen } from './screen.js';
import { dim, paint } from './style.js';
import { resolveTheme, type ThemeOptions } from './theme.js';
import { graphemes } from './text.js';

export const frames = {
    dots: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
    wave: ['▁▂▃', '▂▃▄', '▃▄▅', '▄▅▄', '▅▄▃', '▄▃▂', '▃▂▁', '▂▁▂'],
    orbit: ['◜ ', ' ◝', ' ◞', '◟ '],
};

export interface SpinnerOptions extends ThemeOptions {
    message: string;
    style?: keyof typeof frames | 'shimmer';
}

export const spinner = (options: SpinnerOptions) => {
    const { style = 'dots' } = options;
    const theme = resolveTheme(options);
    const screen = createScreen(theme.indent, theme.spacing);
    const live = process.stdout.isTTY;
    const started = Date.now();
    let message = options.message;
    let tick = 0;
    let active = true;

    const shimmer = () => {
        const letters = graphemes(message);
        const head = tick % (letters.length + 6);
        return letters.map((c, i) => (Math.abs(i - head) < 2 ? paint(theme.secondary, c) : dim(c))).join('');
    };

    const render = () => {
        if (style === 'shimmer') return screen.draw([shimmer()]);
        const set = frames[style];
        screen.draw([`${paint(theme.secondary, set[tick % set.length]!)} ${paint(theme.primary, message)}`]);
    };

    const restore = () => process.stdout.write('\x1b[?25h');

    const interrupt = () => {
        restore();
        process.off('SIGINT', interrupt);
        if (!process.listenerCount('SIGINT')) process.kill(process.pid, 'SIGINT');
    };

    const end = (status: string) => {
        if (!active) return;
        active = false;
        clearInterval(timer);
        process.off('SIGINT', interrupt);
        process.off('exit', restore);
        const line = `${paint(theme.primary, message)} ${status}`;
        if (!live) return void process.stdout.write(`${' '.repeat(theme.indent)}${line}\n`);
        screen.draw([line]);
        screen.close();
    };

    const timer = live
        ? setInterval(() => {
                tick++;
                render();
            }, 80)
        : undefined;

    if (live) {
        process.on('SIGINT', interrupt);
        process.on('exit', restore);
        process.stdout.write('\x1b[?25l');
        render();
    }

    return {
        update: (next: string) => {
            message = next;
            if (live && active) render();
        },
        stop: (text = 'done') => end(`${paint(theme.secondary, text)} ${dim(`${((Date.now() - started) / 1000).toFixed(1)}s`)}`),
        fail: (text = 'failed') => end(paint('red', text)),
    };
};
