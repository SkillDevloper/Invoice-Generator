
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'

async function waitForInvoiceImages(el: HTMLElement) {
  await Promise.all(
    Array.from(el.querySelectorAll('img'), (image) =>
      image.decode().catch(() => {
        if (!image.complete || image.naturalWidth === 0) {
          throw new Error(`Unable to load invoice image: ${image.src}`)
        }
      })
    )
  )
}

async function createInvoicePdf(
  el: HTMLElement,
  title: string
) {
  const previousTransform = el.style.transform
  const previousZoom = el.style.zoom

  try {
    el.style.transform = 'none'
    el.style.zoom = '1'

    await document.fonts.ready
    await waitForInvoiceImages(el)

    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      width: el.scrollWidth,
      height: el.scrollHeight,
      windowWidth: el.scrollWidth,
      windowHeight: el.scrollHeight,
      onclone: (clonedDocument) => {
        clonedDocument.documentElement.style.background = '#ffffff'
        clonedDocument.body.style.background = '#ffffff'
      },
    })

    const pageWidth = el.offsetWidth * 25.4 / 96
    const pageHeight = pageWidth * canvas.height / canvas.width
    const pdf = new jsPDF({
      unit: 'mm',
      format: [pageWidth, pageHeight],
      orientation: 'portrait',
      compress: true,
    })

    pdf.setProperties({ title })

    pdf.addImage(
      canvas.toDataURL('image/png'),
      'PNG',
      0,
      0,
      pageWidth,
      pageHeight
    )

    return pdf.output('blob')
  } finally {
    // Restore the original preview styles.
    el.style.transform = previousTransform
    el.style.zoom = previousZoom
  }
}

function savePdf(blob: Blob, filename: string) {
  const safeFilename = filename.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = safeFilename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function downloadInvoicePdf(
  el: HTMLElement,
  filename: string,
  title = filename.replace(/\.pdf$/i, '')
) {
  const blob = await createInvoicePdf(el, title)
  savePdf(blob, filename)
}

export async function shareInvoicePdf(
  el: HTMLElement,
  filename: string,
  title = filename.replace(/\.pdf$/i, '')
) {
  const blob = await createInvoicePdf(el, title)
  const file = new File([blob], filename, { type: 'application/pdf' })

  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    await navigator.share({ files: [file], title })
    return true
  }

  savePdf(blob, filename)
  return false
}

/**
 * Open the browser print dialog for the invoice.
 */
export async function printInvoice(el: HTMLElement, title: string): Promise<void> {
  const frame = document.createElement('iframe')
  frame.title = `Print ${title}`
  frame.style.cssText =
    'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0'
  document.body.append(frame)

  const printDocument = frame.contentDocument
  const printWindow = frame.contentWindow
  if (!printDocument || !printWindow) {
    frame.remove()
    throw new Error('Unable to create the invoice print document.')
  }

  printDocument.open()
  printDocument.write('<!doctype html><html><head></head><body></body></html>')
  printDocument.close()

  const base = printDocument.createElement('base')
  base.href = document.baseURI
  printDocument.head.append(base)

  const stylesheetLoads: Promise<void>[] = []
  document.head
    .querySelectorAll('style, link[rel="stylesheet"]')
    .forEach((stylesheet) => {
      const copy = stylesheet.cloneNode(true) as HTMLElement
      if (copy instanceof HTMLLinkElement) {
        stylesheetLoads.push(
          new Promise<void>((resolve, reject) => {
            copy.onload = () => resolve()
            copy.onerror = () =>
              reject(new Error(`Unable to load print stylesheet: ${copy.href}`))
            printDocument.head.append(copy)
          })
        )
      } else {
        printDocument.head.append(copy)
      }
    })

  const printInvoice = el.cloneNode(true) as HTMLElement
  printInvoice.style.transform = 'none'
  printInvoice.style.zoom = '1'
  printDocument.body.append(printInvoice)

  const pageStyle = printDocument.createElement('style')
  const pageHeight =
    Math.max(el.scrollHeight, el.offsetHeight) * 25.4 / 96 + 2
  pageStyle.textContent = `@media print { @page { size: 210mm ${pageHeight}mm; margin: 0; } }`
  printDocument.head.append(pageStyle)

  try {
    await Promise.all(stylesheetLoads)
    await printDocument.fonts.ready
    await waitForInvoiceImages(printInvoice)
  } catch (error) {
    frame.remove()
    throw error
  }

  printDocument.title = title
  const cleanup = () => frame.remove()
  printWindow.addEventListener('afterprint', cleanup, { once: true })

  try {
    printWindow.focus()
    printWindow.print()
  } catch (error) {
    cleanup()
    throw error
  }
}
