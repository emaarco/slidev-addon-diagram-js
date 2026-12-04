# Wardley Maps

[← Back to the overview](../README.md)

![Example Wardley Map in Slidev](./wardley-maps-example.png)

A static viewer and a live modeler for Wardley Maps. Files are maps in OWM text syntax (`.owm`) from the [Wardley Maps Modeler](https://github.com/Miragon/wardley-maps-modeler), rendered via [`@miragon/wardley-renderer`](https://www.npmjs.com/package/@miragon/wardley-renderer).

## `<WardleyMap>` — Static viewer

Renders the file as a static SVG, the same way `<Bpmn>` does, so it also works in PDF and PNG exports.

```vue
<WardleyMap wardleyMapFilePath="./my-map.owm" height="400px" />
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `wardleyMapFilePath` | `string` | *required* | Path to the `.owm` file (relative to `public/`) |
| `width` | `string` | `'100%'` | Maximum width of the diagram |
| `height` | `string` | `'auto'` | Height of the diagram |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws text, lines and grid light on a dark canvas, for dark slides. Pipelines and evolution arrows keep their colours. |

## `<WardleyMapExplore>` — Walk through a map

Builds the map up click by click along its value chain: the slide starts with one component, and every slide click
reveals what a component needs (`dependencies`) or what needs it (`dependents`). What a click adds is outlined, a
click back takes it away again. It runs the explore mode of the Wardley Maps modeler, without its toolbar, chips and
context pad, and edits nothing.

```vue
<WardleyMapExplore wardleyMapFilePath="./tea-shop.owm" start="Cup of Tea" height="400px" :steps="[
  { from: 'Cup of Tea', reveal: 'dependencies' },
  { from: 'Hot Water', reveal: 'dependencies', chain: true },
  'all',
]" />
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `wardleyMapFilePath` | `string` | *required* | Path to the `.owm` file (relative to `public/`) |
| `start` | `string` | *required* | The component shown before the first click, by name |
| `steps` | `ExploreStep[]` | `[]` | One per slide click. `{ from, reveal: 'dependencies' \| 'dependents' }` reveals one level from the named component (which has to show by then), `chain: true` its whole chain; `'all'` shows the whole map. A name the map lacks is named below the map. |
| `width` | `string` | `'100%'` | Width of the diagram |
| `height` | `string` | `'400px'` | Height of the diagram |
| `theme` | `'light' \| 'dark'` | the deck's mode | As for `<WardleyMap>`. |

The map is live, not an SVG, so a PDF or PNG export shows the step of the click it is exported at.

## `<WardleyMapModeler>` — Live modeler

Shows a preview of the map in the slide. Clicking **Open** opens the full modeler in a window over the slide, with its palette, context pad, label editing and undo/redo, an outline (⌘K), the source and export. On **Done** (or Esc), your changes are reflected back in the preview. Changes live in the running presentation only, unless you add [`save`](../components/README.md#save).

```vue
<WardleyMapModeler wardleyMapFilePath="./my-map.owm" height="400px" />
```

Or start with a blank canvas:

```vue
<WardleyMapModeler height="400px" />
```

**Props:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `wardleyMapFilePath` | `string` | — | Optional path to the `.owm` file (relative to `public/`). Omit for a blank diagram. |
| `width` | `string` | `'100%'` | Width of the modeler container |
| `height` | `string` | `'500px'` | Height of the modeler container |
| `theme` | `'light' \| 'dark'` | the deck's mode | Unset, the diagram follows the deck: dark while `<html>` has the `dark` class (Slidev's dark mode), light otherwise, redrawn when it switches. `'light'` or `'dark'` pins it. `'dark'` draws text, lines and grid light on a dark canvas, for dark slides. Pipelines and evolution arrows keep their colours. The workspace behind Open follows: window, canvas, palette and context pad. |
| `frame` | `'card' \| 'none'` | `'card'` | `'card'` draws a quiet card in the deck's text colour; `'none'` drops it and fits the tile to the drawn diagram, so the controls sit at its corners. See [Frame and accent](../components/README.md#frame-and-accent). |
| `save` | `boolean` | `false` | Adds **Save** and **Save as…** to the workspace behind Open. In `slidev dev` Save writes the file in `public/` and Save as puts a copy into the deck or onto this computer; a built deck saves onto this computer. See [Save](../components/README.md#save). |

The renderer draws its labels in the Geist typeface when your deck provides it and falls back to a system sans-serif font otherwise.
