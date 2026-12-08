import type { KnipConfig } from 'knip'

/**
 * Knip config for the addon — finds unused files, exports and dependencies.
 *
 * Entry point (where the reachable-code graph starts):
 *   - components/**\/*.vue  The published component surface consumers import directly;
 *                          marked as entry so its public exports aren't flagged unused.
 * vite/vitest config files are auto-detected by knip's built-in plugins (which also
 * treat tests/**\/*.test.ts as entry), so they don't need listing here.
 */
const config: KnipConfig = {
  entry: ['components/**/*.vue'],
  project: [
    'components/**/*.{ts,vue}',
    'src/**/*.{ts,vue}',
  ],
  // @slidev/client is supplied at runtime by the @slidev/cli peer dependency,
  // so it's imported but intentionally not a direct dep.
  // @miragon/bpmnlint-plugin-rules is loaded by bpmnlint from the `plugin:` entry
  // in .bpmnlintrc, which knip does not read. @slidev/theme-default is the theme
  // named in demo/slides.md's frontmatter, which knip does not read either.
  ignoreDependencies: ['@slidev/client', '@miragon/bpmnlint-plugin-rules', '@slidev/theme-default'],
}

export default config
