# `components/` — the addon's public surface

Slidev auto-registers **every component in this directory as a global** in the
consuming slide deck (via `unplugin-vue-components`; the addon root's
`components/` dir is scanned by `@slidev/cli`, subfolders included). So a file
here becomes usable in any `.md` slide **without an import**:

```md
<Bpmn bpmnFilePath="/diagram.bpmn" />
```

That makes this folder the addon's **public API** — put a component here only if
end users should mount it directly.

## Consequences

- **One subfolder per modeler.** `components/bpmn/`, `components/dmn/`,
  `components/team-topologies/` and so on group the components of one modeler;
  a new modeler gets its own subfolder.
- **Registered by filename, not path.** The subfolder is not part of the name:
  `components/bpmn/Bpmn.vue` is the global `<Bpmn>`. A helper placed here
  (`components/ui/Button.vue`, or any `.ts` file) would leak into every deck as
  a global too. Don't hide internals here.
- **Internal building blocks live in [`../src/`](../src).** Shared UI and
  infrastructure go in `src/shared/` (`ui/*`, `lib/*`), modeler-specific logic
  such as notation classes and engine wiring in `src/<modeler>/`. They are
  imported explicitly and never touch the consumer's global namespace.

The components themselves and their props are documented in the [README](../README.md#-supported-notations)
and on the notation pages in [`docs/`](../docs).
