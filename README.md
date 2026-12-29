<h1 align='center'>vvtui</h1>
<h3 align='center'>a customizable modern prompt library</h3>

<br><br>

## installation
```bash
npm install vvtui
pnpm install vvtui
bun add vvtui
```

vvtui is esm-only:

```js
import { input, select, confirm } from 'vvtui';
```

## quick start
```ts
import { input, isCancel } from 'vvtui';

const name = await input({ message: 'Project name:' });

if (isCancel(name)) process.exit(0);

console.log(name.toUpperCase());
```

every prompt resolves to your answer or a cancel symbol if the prompt is terminated. check it with `isCancel` before using the answer.

vvtui prints your `message` exactly as written, so include any `:` or `?` yourself. it does include a space for you at the end.

## prompts
vvtui currently supports the following prompts:
- [autocomplete](#autocomplete)
- [confirm](#confirm)
- [input](#input)
- [multiselect](#multiselect)
- [select](#select)
- [spinner](#spinner)
- [toggle](#toggle)

### autocomplete
type to filter from a list.

```ts
import { autocomplete } from 'vvtui';

const answer = await autocomplete({
    message: 'pick a fruit:',
    options: ['apple', 'banana', 'orange', 'grape'],
});
```

results can also come from a function which runs on every keystroke:

```ts
import { autocomplete } from 'vvtui';

const answer = await autocomplete({
    message: 'Package:',
    source: async (query) => {
        const response = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query || 'tui')}`);
        const { objects } = (await response.json()) as { objects: { package: { name: string } }[] };
        return objects.map((result) => result.package.name);
    },
});
```

options:
- `options`: the [choices](#choices) to filter by label, ignoring case
- `source`: `(query) => options`, used instead of `options`
- `limit`: the most choices to show at once (default: as many as fit)
- `newline`: put the cursor on the line below the message

`default` is not used by autocomplete prompts.

### confirm
a yes or no question.

```ts
import { confirm } from 'vvtui';

const install = await confirm({ message: 'Install dependencies?', default: true });
```

options:
- `default`: the starting answer (default `false`)
- `labels`: replaces `['yes', 'no']`
- `newline`: put the answer on the line below the message

### input
free text.

```ts
import { input } from 'vvtui';

const port = await input({
    message: 'Port:',
    default: '3000',
    allow: /\d/,
    allowMessage: 'digits only',
    validate: (value) => Number(value) < 65536 || 'port is too high',
});
```

the answer is always a string.

options:
- `placeholder`: dim example text shown while empty, never returned
- `default`: returned when `enter` is pressed on an empty input
- `mask`: character shown instead of what you type, or `''` to show nothing
- `allow`: a regex each typed character must match
- `allowMessage`: text shown when `allow` blocks a character
- `minLength`: shortest accepted answer
- `maxLength`: typing stops at this length
- `multiline`: allow several lines
- `newline`: put the cursor on the line below the message

with `multiline: true`, `enter` starts a new line and pressing it twice submits. this means typed answers cannot contain blank lines, though pasted ones can.

```ts
import { input } from 'vvtui';

const notes = await input({ message: 'Notes:', multiline: true });
```

### multiselect
pick any number of items. the answer is an array, in list order.

```ts
import { multiselect } from 'vvtui';

const features = await multiselect({
    message: 'Add features',
    options: ['typescript', 'eslint', 'prettier'],
    default: ['typescript'],
    min: 1,
});
```

options:
- `options`: the [choices](#choices) to pick from
- `default`: values that start checked
- `brackets`: draw `[x]` instead of `■` and `□`
- `min`: fewest picks allowed
- `max`: most picks allowed
- `limit`: the most choices to show at once (default: as many as fit)

### select
pick one item.

```ts
import { select } from 'vvtui';

const port = await select({
    message: 'Environment',
    options: [
        { label: 'development', value: 3000, description: 'local' },
        { label: 'production', value: 80 },
        { label: 'staging', value: 8080, disabled: true },
    ],
});
```

options:
- `options`: the [choices](#choices) to pick from
- `default`: the value highlighted first
- `limit`: the most choices to show at once (default: as many as fit)

### spinner
a loading indicator. it is not a prompt, so there is nothing to await.

```ts
import { spinner } from 'vvtui';

const loading = spinner({ message: 'Installing packages' });

try {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    loading.stop();
} catch {
    loading.fail();
}
```

options:
- `message`: the text beside the spinner
- `style`: `'dots'` (default), `'wave'`, `'orbit'` or `'shimmer'`

methods:
- `update(message)`: change the text
- `stop(text = 'done')`: finish and show the time taken
- `fail(text = 'failed')`: finish with red text

without an interactive terminal, such as in ci, only the final line is printed.

### toggle
an on or off switch.

```ts
import { toggle } from 'vvtui';

const telemetry = await toggle({ message: 'Telemetry:' });
```

options:
- `default`: the starting state (default `false`)
- `labels`: replaces `['on', 'off']`
- `newline`: put the switch on the line below the message

## shared options
every prompt accepts these, plus the [theme options](#theming):

- `message`: the question
- `hint`: dim help text below the prompt
- `default`: the starting or fallback answer (not used by `autocomplete`)
- `validate`: runs on `enter`. return `true` or `undefined` to accept, or a string to show as an error
- `summary`: changes the text left on screen after answering, not the returned value

```ts
import { input } from 'vvtui';

const folder = await input({
    message: 'Folder:',
    hint: 'created inside ~/code',
    validate: (value) => !value.includes(' ') || 'no spaces',
    summary: (value) => `~/code/${value}`,
});
```

## choices
`select`, `multiselect` and `autocomplete` take strings, or objects:

- `label`: the text shown
- `value`: what you get back, of any type
- `description`: dim text beside the label
- `disabled`: shown dim and cannot be picked

## theming
set a theme once for the whole program:

```ts
import { configure } from 'vvtui';

configure({
    primary: 'white',
    secondary: '#ff8800',
    symbols: { prefix: '?', pointer: '>' },
    indent: 2,
});
```

or pass the same options to a single prompt or spinner:

```ts
import { select } from 'vvtui';

const color = await select({ message: 'Color', options: ['red', 'blue'], secondary: 'magenta' });
```

| option | default | used for |
|---|---|---|
| `primary` | your terminal's text color | messages and text |
| `secondary` | `'cyan'` | answers, highlights and icons |
| `indent` | `0` | spaces before every line |
| `spacing` | `0` | blank lines above and below |
| `symbols.prefix` | `''` | shown before each prompt message |
| `symbols.error` | `''` | shown before error messages |
| `symbols.pointer` | `'›'` | marks the active row |
| `symbols.checked` | `'■'` | checked item in `multiselect` |
| `symbols.unchecked` | `'□'` | unchecked item in `multiselect` |

colors are `black`, `red`, `green`, `yellow`, `blue`, `magenta`, `cyan`, `white`, `gray`, or a hex code. named colors follow your terminal's theme. hex falls back to 256 colors where truecolor is unavailable, and `NO_COLOR` turns color off. errors are always red.

## good to know
- prompts throw if there is no interactive terminal, aside from spinner.
- run one prompt or spinner at a time.
- printing with `console.log` while a prompt or spinner is open can garble it.

<br><br>
<h5 align='center'>made with ❤️</h5>