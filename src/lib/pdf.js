import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

/**
 * Generates and downloads a branded Chaudhary Cattle Farm PDF report.
 * Uses plain "Rs." instead of Unicode "₹" because jsPDF's built-in Helvetica
 * font does not include the Indian Rupee glyph.
 */
export function pdfCurrency(value) {
  const num = Number.isFinite(Number(value)) ? Number(value) : 0
  return `Rs. ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function exportBrandedPDF({
  filename,
  title,
  subtitle,
  summaryItems = [],
  tables = [],
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 36

  // Brand Header Banner
  doc.setFillColor(0, 153, 219) // #0099DB
  doc.rect(0, 0, pageWidth, 68, 'F')

  // Yellow Accent Strip
  doc.setFillColor(255, 225, 25) // #FFE119
  doc.rect(0, 68, pageWidth, 4, 'F')

  // Header Title
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text('Chaudhary Cattle Farm', marginX, 29)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(224, 244, 253)
  doc.text('SINCE 1985  •  DAIRY & FARM MANAGEMENT REPORT', marginX, 46)

  // Right-aligned Report Title
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(title, pageWidth - marginX, 29, { align: 'right' })

  if (subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(224, 244, 253)
    doc.text(subtitle, pageWidth - marginX, 46, { align: 'right' })
  }

  let cursorY = 92

  // Summary KPI Strip
  if (summaryItems.length > 0) {
    const gap = 8
    const totalW = pageWidth - marginX * 2
    const cols = Math.min(summaryItems.length, 6)
    const boxW = (totalW - gap * (cols - 1)) / cols
    const boxH = 42

    summaryItems.slice(0, cols).forEach((item, idx) => {
      const x = marginX + idx * (boxW + gap)
      doc.setFillColor(238, 247, 252) // #EEF7FC
      doc.setDrawColor(207, 227, 240)
      doc.roundedRect(x, cursorY, boxW, boxH, 5, 5, 'FD')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7)
      doc.setTextColor(0, 119, 182)
      doc.text(String(item.label).toUpperCase(), x + 8, cursorY + 15)

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(15, 23, 42)
      doc.text(String(item.value), x + 8, cursorY + 31)
    })

    cursorY += boxH + 18
  }

  // Render one or more tables
  tables.forEach((tbl, tIdx) => {
    if (tbl.heading) {
      if (cursorY > pageHeight - 100) {
        doc.addPage()
        cursorY = 44
      }
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10.5)
      doc.setTextColor(0, 95, 147)
      doc.text(tbl.heading, marginX, cursorY)
      cursorY += 8
    }

    autoTable(doc, {
      startY: cursorY,
      head: [tbl.columns],
      body: tbl.rows,
      foot: tbl.foot ? [tbl.foot] : undefined,
      showFoot: 'lastPage',
      margin: { left: marginX, right: marginX, bottom: 44 },
      theme: 'striped',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 5,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.4,
        halign: 'center',
        valign: 'middle',
      },
      headStyles: {
        fillColor: [0, 153, 219],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
        halign: 'center',
        valign: 'middle',
      },
      footStyles: {
        fillColor: [238, 247, 252],
        textColor: [0, 95, 147],
        fontStyle: 'bold',
        fontSize: 8.5,
        halign: 'center',
        valign: 'middle',
      },
      alternateRowStyles: {
        fillColor: [248, 251, 253],
      },
      columnStyles: tbl.columnStyles || {},
    })

    cursorY = (doc.lastAutoTable?.finalY ?? cursorY) + (tIdx < tables.length - 1 ? 22 : 10)
  })

  // Footer with page numbers
  const totalPages = doc.getNumberOfPages()
  const generatedAt = new Date().toLocaleString('en-IN')
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setDrawColor(215, 233, 245)
    doc.line(marginX, pageHeight - 30, pageWidth - marginX, pageHeight - 30)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Chaudhary Cattle Farm • Generated on ${generatedAt}`,
      marginX,
      pageHeight - 17
    )
    doc.text(
      `Page ${i} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 17,
      { align: 'right' }
    )
  }

  doc.save(filename)
}
