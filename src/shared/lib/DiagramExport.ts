// The ground of an exported PNG: exports are always light.
const LIGHT_GROUND = '#FFFFFF'
const PNG_SCALE = 2

/** Saves a diagram as SVG or PNG and copies its source: the actions of the workspace's More menu. */
export class DiagramExport {
  constructor(private readonly fileName: string) {}

  downloadSvg(svg: string): void {
    this.download(new Blob([svg], { type: 'image/svg+xml' }), `${this.baseName()}.svg`)
  }

  async downloadPng(svg: string): Promise<void> {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    try {
      const image = new Image()
      await new Promise((resolve, reject) => {
        image.onload = resolve
        image.onerror = () => reject(new Error('the SVG did not load'))
        image.src = url
      })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(image.naturalWidth * PNG_SCALE)
      canvas.height = Math.ceil(image.naturalHeight * PNG_SCALE)
      const context = canvas.getContext('2d')!
      context.fillStyle = LIGHT_GROUND
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
      if (!png) throw new Error('the PNG could not be encoded')
      this.download(png, `${this.baseName()}.png`)
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  async copy(text: string): Promise<void> {
    await navigator.clipboard.writeText(text)
  }

  private baseName(): string {
    return this.fileName.replace(/\.[^.]+$/, '')
  }

  private download(blob: Blob, fileName: string): void {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
}
