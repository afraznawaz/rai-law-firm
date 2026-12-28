// Makes a cover picture from the first page of a PDF, in the admin's browser.
// pdf.js is loaded only when a book PDF is uploaded, so the website never ships it.

export interface PdfInfo { cover: File | null; pages: number | null }

export async function pdfCover(file: File, width = 480, type: 'image/webp' | 'image/jpeg' = 'image/webp'): Promise<PdfInfo> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const doc = await task.promise
  try {
    const page = await doc.getPage(1)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: width / base.width })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    await page.render({ canvas, viewport }).promise
    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, type, 0.82))
    const name = file.name.replace(/\.pdf$/i, '') || 'cover'
    return { cover: blob ? new File([blob], `${name}-cover.${type === 'image/jpeg' ? 'jpg' : 'webp'}`, { type }) : null, pages: doc.numPages }
  } finally {
    task.destroy()
  }
}
