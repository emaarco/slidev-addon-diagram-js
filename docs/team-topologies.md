# Team Topologies

[← Back to the overview](../README.md)

![Example Team Topologies diagram in Slidev](./team-topologies-example.png)

A static viewer and a live modeler for Team Topologies diagrams. Files are Team Topologies documents (`.tt`, JSON) from the [Team Topologies Modeler](https://github.com/Miragon/team-topologies-modeler), rendered via [`@miragon/team-topologies-renderer`](https://www.npmjs.com/package/@miragon/team-topologies-renderer).

## `<TeamTopologies>` — Static viewer

Renders the file as a static SVG, the same way `<Bpmn>` does, so it also works in PDF and PNG exports.

```vue
<TeamTopologies teamTopologiesFilePath="./my-teams.tt" height="400px" />
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `teamTopologiesFilePath` | `string` | *required* | Path to the `.tt` file (relative to `public/`) |
| `width` | `string` | `'100%'` | Maximum width of the diagram |
| `height` | `string` | `'auto'` | Height of the diagram |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws text, lines and grid light on a dark canvas, for dark slides. Team types and interaction colours are kept, with their dark text. |

## `<TeamTopologiesModeler>` — Live modeler

Shows a preview of the diagram in the slide. Clicking **Open** opens the full modeler in a window over the slide, with its palette, context pad, label editing and undo/redo, an outline (⌘K), the source and export. On **Done** (or Esc), your changes are reflected back in the preview. Changes live in the running presentation only, unless you add [`save`](../components/README.md#save).

```vue
<TeamTopologiesModeler teamTopologiesFilePath="./my-teams.tt" height="400px" />
```

Or start with a blank canvas:

```vue
<TeamTopologiesModeler height="400px" />
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `teamTopologiesFilePath` | `string` | — | Optional path to the `.tt` file (relative to `public/`). Omit for a blank diagram. |
| `width` | `string` | `'100%'` | Width of the modeler container |
| `height` | `string` | `'500px'` | Height of the modeler container |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws text, lines and grid light on a dark canvas, for dark slides. Team types and interaction colours are kept, with their dark text. The workspace behind Open follows: window, canvas, palette and context pad. |
| `frame` | `'card' \| 'none'` | `'card'` | `'card'` draws a quiet card in the deck's text colour; `'none'` drops it and fits the tile to the drawn diagram, so the controls sit at its corners. See [Frame and accent](../components/README.md#frame-and-accent). |
| `save` | `boolean` | `false` | Adds **Save** and **Save as…** to the workspace behind Open. In `slidev dev` Save writes the file in `public/` and Save as puts a copy into the deck or onto this computer; a built deck saves onto this computer. See [Save](../components/README.md#save). |

The renderer draws its labels in the Geist typeface when your deck provides it and falls back to a system sans-serif font otherwise.
