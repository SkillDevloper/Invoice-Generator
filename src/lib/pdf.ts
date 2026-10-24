
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'

/**
 * Export the complete invoice as a single A4 PDF page.
 * Keeps the invoice proportions intact and avoids page slicing.
 */
export async function downloadInvoicePdf(
  el: HTMLElement,
  filename: string,
  title = filename.replace(/\.pdf$/i, '')
) {
  const previousTransform = el.style.transform
  const previousZoom = el.style.zoom

  try {
    // Capture the invoice without preview scaling.
    el.style.transform = 'none'
    el.style.zoom = '1'

    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: el.scrollWidth,
      windowHeight: el.scrollHeight,
      onclone: (clonedDocument) => {
        clonedDocument.documentElement.style.background = '#ffffff'
        clonedDocument.body.style.background = '#ffffff'
      },
    })

    const pdf = new jsPDF({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait',
      compress: true,
    })

    pdf.setProperties({ title })

    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const margin = 5

    const availableWidth = pageWidth - margin * 2
    const availableHeight = pageHeight - margin * 2

    // Use one uniform scale so the invoice is not stretched.
    const scale = Math.min(
      availableWidth / canvas.width,
      availableHeight / canvas.height
    )

    const imageWidth = canvas.width * scale
    const imageHeight = canvas.height * scale

    // Center the invoice on the A4 page.
    const x = (pageWidth - imageWidth) / 2
    const y = (pageHeight - imageHeight) / 2

    pdf.addImage(
      canvas.toDataURL('image/jpeg', 0.95),
      'JPEG',
      x,
      y,
      imageWidth,
      imageHeight,
      undefined,
      'FAST'
    )

    const safeFilename = filename.replace(
      /[<>:"/\\|?*\u0000-\u001f]/g,
      '_'
    )

    pdf.save(safeFilename)
  } finally {
    // Restore the original preview styles.
    el.style.transform = previousTransform
    el.style.zoom = previousZoom
  }
}

/**
 * Open the browser print dialog for the invoice.
 */
export function printInvoice(title: string) {
  const previousTitle = document.title

  const restoreTitle = () => {
    document.title = previousTitle
    window.removeEventListener('afterprint', restoreTitle)
  }

  document.title = title
  window.addEventListener('afterprint', restoreTitle, {
    once: true,
  })

  window.print()
}
