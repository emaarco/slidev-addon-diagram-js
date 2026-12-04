<template>
  <WorkspaceDialog title="Save as" initialFocus=".workspace-save-as-name" @close="emit('close')">
    <label class="workspace-field">
      <span class="workspace-field-label">File</span>
      <span class="workspace-input">
        <span v-if="where === 'deck'" class="workspace-input-prefix">public/</span>
        <input
          ref="inputRef"
          v-model="typed"
          class="workspace-save-as-name"
          spellcheck="false"
          autocomplete="off"
          @keydown.enter.prevent="submit"
        >
      </span>
      <span v-if="pathError" class="workspace-field-error">{{ pathError }}</span>
    </label>

    <fieldset class="workspace-radios">
      <legend>Where</legend>
      <label class="workspace-radio">
        <input v-model="where" type="radio" value="deck">
        <span class="workspace-radio-label">In the deck</span>
        <span class="workspace-radio-hint">Next to the other diagrams in <code>public/</code>. This tile shows the new file until you reload.</span>
      </label>
      <label class="workspace-radio">
        <input v-model="where" type="radio" value="computer">
        <span class="workspace-radio-label">On this computer</span>
        <span class="workspace-radio-hint">{{ props.canPickFile ? 'Your browser asks where to save it.' : 'Your browser downloads it to its download folder.' }}</span>
      </label>
    </fieldset>

    <template v-if="where === 'deck' && !pathError && path">
      <div v-if="exists" class="workspace-box is-warning">
        <WorkspaceIcon name="triangle-alert" :size="16" />
        <span><b>public/{{ path }}</b> exists. Saving replaces it.</span>
      </div>
      <div class="workspace-box">
        <WorkspaceIcon name="info" :size="16" />
        <span>
          <template v-if="props.currentPath">The slide still points to <code>{{ props.currentPath }}</code>.</template>
          <template v-else>The slide has no <code>{{ props.filePathProp }}</code> yet.</template>
          To keep the new file after a reload, set the prop:
          <span class="workspace-snippet">
            <code>{{ propSnippet }}</code>
            <button type="button" @click="emit('copy', propSnippet)">Copy</button>
          </span>
        </span>
      </div>
    </template>

    <template #footer>
      <button type="button" class="workspace-dialog-button" @click="emit('close')">Cancel</button>
      <button type="button" class="workspace-dialog-button is-primary" :disabled="checking" @click="submit">{{ submitLabel }}</button>
    </template>
  </WorkspaceDialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { normalizeSaveAsPath, staysInPublic } from '../../lib/utils/saveAsPath'
import WorkspaceDialog from './WorkspaceDialog.vue'
import WorkspaceIcon from './WorkspaceIcon.vue'

const props = defineProps<{
  // The suggested file, relative to public/.
  suggestedPath: string
  extension: string
  // The file prop the slide sets, e.g. `bpmnFilePath`, and its current value.
  filePathProp: string
  currentPath: string | null
  canPickFile: boolean
  existsInDeck(path: string): Promise<boolean>
}>()

const emit = defineEmits<{
  close: []
  deck: [path: string]
  computer: [name: string]
  copy: [text: string]
}>()

const inputRef = ref<HTMLInputElement | null>(null)
const typed = ref(props.suggestedPath)
const where = ref<'deck' | 'computer'>('deck')
const exists = ref(false)
// The exists check of the current path is under way: Save waits for it, so a taken name is never replaced unseen.
const checking = ref(false)

const path = computed(() => normalizeSaveAsPath(typed.value, props.extension))
const pathError = computed(() => (where.value === 'deck' && path.value && !staysInPublic(path.value)
  ? 'Keep the file inside public/: no “..” and no leading “/”.'
  : null))
const propSnippet = computed(() => `${props.filePathProp}="/${path.value}"`)
const submitLabel = computed(() => (where.value === 'deck' ? 'Save' : props.canPickFile ? 'Save…' : 'Download'))

let latestCheck = 0
watch([path, where], async () => {
  const check = ++latestCheck
  exists.value = false
  checking.value = false
  if (where.value !== 'deck' || pathError.value || !path.value) return
  checking.value = true
  const found = await props.existsInDeck(path.value).catch(() => false)
  if (check !== latestCheck) return
  exists.value = found
  checking.value = false
}, { immediate: true })

function submit(): void {
  if (checking.value) return
  if (!path.value || pathError.value) {
    inputRef.value?.focus()
    return
  }
  if (where.value === 'deck') emit('deck', path.value)
  else emit('computer', path.value.split('/').pop()!)
}

// The base name is selected, not the folder or the extension.
onMounted(async () => {
  await nextTick()
  const value = typed.value
  const start = value.lastIndexOf('/') + 1
  const dot = value.lastIndexOf('.')
  inputRef.value?.setSelectionRange(start, dot > start ? dot : value.length)
})
</script>

<style>
.diagram-workspace .workspace-field {
  display: grid;
  gap: 6px;
}

.diagram-workspace .workspace-field-label,
.diagram-workspace .workspace-radios legend {
  font-weight: 600;
}

.diagram-workspace .workspace-input {
  display: flex;
  align-items: center;
  height: 36px;
  overflow: hidden;
  background: var(--dj-ground);
  border: 1px solid var(--dj-contour);
  border-radius: var(--dj-radius-sm);
}

.diagram-workspace .workspace-input:focus-within {
  border-color: var(--dj-accent);
  box-shadow: 0 0 0 1px var(--dj-accent);
}

.diagram-workspace .workspace-input-prefix,
.diagram-workspace .workspace-input input {
  font: 400 13px/1 var(--dj-font-mono);
}

.diagram-workspace .workspace-input-prefix {
  padding: 0 2px 0 10px;
  color: var(--dj-text-muted);
}

.diagram-workspace .workspace-input input {
  flex: 1;
  min-width: 0;
  height: 34px;
  padding: 0 10px;
  color: var(--dj-text);
  background: transparent;
  border: 0;
  outline: none;
}

.diagram-workspace .workspace-input-prefix + input {
  padding-left: 2px;
}

.diagram-workspace .workspace-field-error {
  font-size: 12.5px;
  color: var(--dj-danger);
}

.diagram-workspace .workspace-radios {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  border: 0;
}

.diagram-workspace .workspace-radios legend {
  margin-bottom: 6px;
  padding: 0;
}

.diagram-workspace .workspace-radio {
  display: grid;
  grid-template-columns: 18px 1fr;
  gap: 2px 10px;
  align-items: start;
  padding: 8px 10px;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.diagram-workspace .workspace-radio:hover {
  background: var(--dj-hover);
}

.diagram-workspace .workspace-radio input {
  appearance: none;
  width: 18px;
  height: 18px;
  margin: 1px 0 0;
  background: var(--dj-ground);
  border: 1.5px solid var(--dj-contour);
  border-radius: 50%;
  cursor: pointer;
}

.diagram-workspace .workspace-radio input:checked {
  background: radial-gradient(circle, var(--dj-accent) 0 4px, var(--dj-ground) 4.5px);
  border-color: var(--dj-accent);
}

.diagram-workspace .workspace-radio input:focus-visible {
  outline: 2px solid var(--dj-focus);
  outline-offset: 2px;
}

.diagram-workspace .workspace-radio-label {
  font-weight: 500;
}

.diagram-workspace .workspace-radio-hint {
  grid-column: 2;
  font-size: 12.5px;
  color: var(--dj-text-muted);
}

/* Status box: a tinted surface, a 1px line and a 4px left border in the status role. */
.diagram-workspace .workspace-box {
  display: grid;
  grid-template-columns: 16px 1fr;
  gap: 10px;
  align-items: start;
  padding: 10px 12px;
  font-size: 12.5px;
  line-height: 1.5;
  background: var(--dj-info-surface);
  border: 1px solid var(--dj-line);
  border-left: 4px solid var(--dj-info);
  border-radius: var(--dj-radius-sm);
}

.diagram-workspace .workspace-box > .workspace-icon {
  margin-top: 1px;
  color: var(--dj-info);
}

.diagram-workspace .workspace-box.is-warning {
  background: var(--dj-warning-surface);
  border-left-color: var(--dj-warning);
}

.diagram-workspace .workspace-box.is-warning > .workspace-icon {
  color: var(--dj-text);
}

.diagram-workspace.diagram-theme-dark .workspace-box.is-warning > .workspace-icon {
  color: var(--dj-warning);
}

.diagram-workspace .workspace-box b {
  font-weight: 600;
}

.diagram-workspace .workspace-snippet {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  padding: 2px 2px 2px 8px;
  background: var(--dj-ground);
  border: 1px solid var(--dj-line);
  border-radius: var(--dj-radius-sm);
}

.diagram-workspace .workspace-snippet code {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}

.diagram-workspace .workspace-snippet button {
  flex: none;
  height: 26px;
  padding: 0 8px;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  color: var(--dj-text);
  background: transparent;
  border: 0;
  border-radius: var(--dj-radius-sm);
  cursor: pointer;
}

.diagram-workspace .workspace-snippet button:hover {
  background: var(--dj-hover);
}
</style>
