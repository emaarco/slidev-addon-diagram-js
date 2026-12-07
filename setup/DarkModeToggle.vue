<template>
  <button class="dark-mode-toggle" type="button" @click="toggleDeckDarkMode">Toggle dark mode</button>
</template>

<script setup lang="ts">
// Demo deck only: the deck runs `colorSchema: light`, so Slidev offers no switch of its own.
function toggleDeckDarkMode(): void {
  document.documentElement.classList.toggle('dark')
}
</script>

<style scoped>
.dark-mode-toggle {
  padding: 2px 10px;
  font-size: 0.8em;
  border: 1px solid currentColor;
  border-radius: 6px;
}
</style>
