// Builds the demo deck against the packed addon, the way a user's deck gets it: `npm pack`, a copy of `demo/` that
// loads `slidev-addon-diagram-js` from node_modules, and `slidev build`. A component or `src/` file missing from `files`
// fails the build. The render check then opens every slide of the built deck in Chromium: a build never runs the components.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { RenderCheck } from './render-check/RenderCheck.mjs'

const repoRoot = resolve(import.meta.dirname, '..')
const addonManifest = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'))
const workDir = mkdtempSync(join(tmpdir(), 'diagram-js-packed-'))
const deckDir = join(workDir, 'deck')
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' })

try {
  // npm 11 prints an array, npm 12 an object keyed by package name.
  const packed = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', workDir], { cwd: repoRoot }).toString())
  const [{ filename }] = Object.values(packed)

  cpSync(join(repoRoot, 'demo'), deckDir, { recursive: true, filter: (source) => !/\/demo\/(dist|node_modules)(\/|$)/.test(source) })
  const slides = join(deckDir, 'slides.md')
  const repoAddonEntry = "  - '@/..'"
  const deckSource = readFileSync(slides, 'utf8')
  if (!deckSource.includes(repoAddonEntry)) throw new Error(`demo/slides.md no longer loads the addon with ${repoAddonEntry.trim()}`)
  writeFileSync(slides, deckSource.replace(repoAddonEntry, `  - ${addonManifest.name}`))
  writeFileSync(join(deckDir, 'package.json'), JSON.stringify({
    private: true,
    type: 'module',
    dependencies: {
      [addonManifest.name]: `file:${join(workDir, filename)}`,
      '@slidev/cli': addonManifest.devDependencies['@slidev/cli'],
      '@slidev/theme-default': addonManifest.devDependencies['@slidev/theme-default'],
    },
  }, null, 2))

  run('npm', ['install', '--no-audit', '--no-fund'], deckDir)
  run('npx', ['slidev', 'build', 'slides.md'], deckDir)

  const report = await RenderCheck.run(deckDir, join(deckDir, 'node_modules', addonManifest.name))
  console.log(`\n${report}`)
  if (report.hasFailures) process.exitCode = 1
} finally {
  rmSync(workDir, { recursive: true, force: true })
}
