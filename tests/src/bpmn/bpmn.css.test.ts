import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'

const bpmnCss = readFileSync(join(__dirname, '../../../src/bpmn/bpmn.css'), 'utf8')

describe('bpmn.css', () => {
  it('imports the transaction boundaries stylesheet, which colours the markers since camunda-transaction-boundaries 2.0', () => {
    expect(bpmnCss).toContain("@import 'camunda-transaction-boundaries/assets/transaction-boundaries.css';")
  })

  it('paints transaction boundaries and the simulated path in the accent role, light and dark', () => {
    expect(bpmnCss).toMatch(/\.transaction-boundary\.transaction-boundary \{\s*--transaction-boundary-background-color: var\(--dj-accent\);/)
    expect(bpmnCss).toMatch(/\.dj-scope \{\s*--bds-path-taken: var\(--dj-accent\);/)
    expect(bpmnCss).not.toMatch(/#335DE5|#6B8AFF/i)
  })

  it('hides the token simulation\'s own chrome and frame for the controls, but not its pads', () => {
    expect(bpmnCss).toMatch(/\.dj-scope :is\(\.bts-toggle-mode, \.bts-palette, \.bts-set-animation-speed, \.bts-scopes, \.bts-notifications, \.bts-log\) \{\s*display: none !important;/)
    expect(bpmnCss).toMatch(/\.dj-scope \.bjs-container\.simulation \.djs-container \{\s*box-shadow: none !important;/)
    expect(bpmnCss).toMatch(/\.bts-context-pad\.bts-context-pad:has\(> \.hide-hover\) \{\s*display: none;/)
    expect(bpmnCss).not.toContain('--bts-toggle-scale')
  })

  it('hides the groups a BpmnExplore walks through and fades what lies outside the framed one over its transition', () => {
    expect(bpmnCss).toMatch(/\.djs-element\.bpmn-explore-group \{\s*display: none !important;/)
    expect(bpmnCss).toMatch(/\.djs-element\.bpmn-explore-dimmed \{\s*opacity: 0\.2;/)
    expect(bpmnCss).toMatch(/\.bpmn-explore \.djs-element \{\s*transition: opacity var\(--bpmn-explore-transition, 0ms\)/)
  })
})
