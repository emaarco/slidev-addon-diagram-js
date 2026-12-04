import { describe, expect, it, vi } from 'vitest'
import { DiagramExport } from '../../../../src/shared/lib/DiagramExport'

describe('DiagramExport', () => {
  it('downloads the SVG under the file\'s name', () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:svg'), revokeObjectURL: vi.fn() }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    new DiagramExport('bike-order.bpmn').downloadSvg('<svg/>')

    const link = click.mock.contexts[0] as HTMLAnchorElement
    expect(link.download).toBe('bike-order.svg')
    expect(link.href).toBe('blob:svg')
  })

  it('copies the source to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    await new DiagramExport('dinner.dmn').copy('<definitions/>')

    expect(writeText).toHaveBeenCalledWith('<definitions/>')
  })
})
