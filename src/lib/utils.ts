import { Invoice, LineItem } from '../types'

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 9)

export const todayISO = () => new Date().toISOString().slice(0, 10)

export function addDays(dateISO: string, days: number): string {
  const d = new Date(dateISO + 'T00:00:00')
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function isPastDue(dueISO: string): boolean {
  if (!dueISO) return false
  const due = new Date(dueISO + 'T23:59:59')
  return due.getTime() < Date.now()
}

export function fmtDate(iso?: string, style: 'short' | 'long' = 'short'): string {
  if (!iso) return '—'
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''))
  if (isNaN(d.getTime())) return iso
  if (style === 'long') {
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
  }
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: '2-digit' })
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  PKR: 'Rs.',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED',
  SAR: 'SAR',
  INR: '₹',
  CAD: 'C$',
  AUD: 'A$',
}

export function currencySymbol(code: string) {
  return CURRENCY_SYMBOLS[code] || code
}

/** amount is in MINOR units (cents/paisa) */
export function fmtMoney(amountMinor: number, currency = 'PKR'): string {
  const value = (amountMinor || 0) / 100
  const hasFraction = Math.abs(amountMinor || 0) % 100 !== 0
  return `${currencySymbol(currency)} ${value.toLocaleString(undefined, {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`
}

export function parseMoney(str: string): number {
  const n = parseFloat(String(str).replace(/[^0-9.\-]/g, ''))
  if (isNaN(n)) return 0
  return Math.round(n * 100)
}

export function moneyToInput(amountMinor: number): string {
  return ((amountMinor || 0) / 100).toFixed(2)
}

/* =============== CALCULATION ENGINE =============== */

export interface LineCalc {
  gross: number
  discount: number
  net: number
  tax: number
  total: number
}

export function calcLine(item: LineItem): LineCalc {
  const gross = Math.round((item.qty || 0) * (item.unitPrice || 0))
  let discount = 0
  if (item.discountType === 'percent') discount = Math.round(gross * (item.discountValue || 0) / 100)
  else if (item.discountType === 'fixed') discount = Math.round(item.discountValue || 0)
  discount = Math.max(0, Math.min(discount, gross))
  const netAfterDiscount = gross - discount
  let tax = 0
  let net = netAfterDiscount
  if (item.taxMode === 'exclusive') {
    tax = Math.round(netAfterDiscount * (item.taxRate || 0) / 100)
  } else if (item.taxMode === 'inclusive') {
    const base = netAfterDiscount / (1 + (item.taxRate || 0) / 100)
    tax = Math.round(netAfterDiscount - base)
    net = Math.round(base)
  }
  const total = item.taxMode === 'inclusive' ? netAfterDiscount : netAfterDiscount + tax
  return { gross, discount, net, tax, total }
}

export interface InvoiceTotals {
  subtotal: number
  itemDiscounts: number
  taxTotal: number
  invoiceDiscountAmount: number
  additionalCharges: number
  grandTotal: number
  totalPaid: number
  balance: number
}

export function calcInvoice(inv: Invoice): InvoiceTotals {
  let subtotal = 0
  let itemDiscounts = 0
  let taxTotal = 0
  for (const item of inv.items) {
    const c = calcLine(item)
    subtotal += c.net
    itemDiscounts += c.discount
    taxTotal += c.tax
  }
  const preDiscount = subtotal + taxTotal
  let invoiceDiscountAmount = 0
  if (inv.invoiceDiscountType === 'percent') {
    invoiceDiscountAmount = Math.round(subtotal * (inv.invoiceDiscountValue || 0) / 100)
  } else if (inv.invoiceDiscountType === 'fixed') {
    invoiceDiscountAmount = Math.round(inv.invoiceDiscountValue || 0)
  }
  invoiceDiscountAmount = Math.max(0, Math.min(invoiceDiscountAmount, preDiscount))
  const additionalCharges = inv.additionalCharges.reduce((s, c) => s + Math.round(c.amount || 0), 0)
  const grandTotal = preDiscount - invoiceDiscountAmount + additionalCharges
  const totalPaid = inv.payments.reduce((s, p) => s + Math.round(p.amount || 0), 0)
  const balance = grandTotal - totalPaid
  return { subtotal, itemDiscounts, taxTotal, invoiceDiscountAmount, additionalCharges, grandTotal, totalPaid, balance }
}

export function computeStatus(inv: Invoice): Invoice['status'] {
  if (inv.status === 'cancelled') return 'cancelled'
  if (inv.status === 'draft') return 'draft'
  const t = calcInvoice(inv)
  if (t.balance <= 0) return 'paid'
  const overdue = isPastDue(inv.dueDate)
  if (t.totalPaid > 0) return overdue ? 'overdue' : 'partial'
  if (overdue) return 'overdue'
  return (inv.status as string) === 'sent' ? 'unpaid' : inv.status
}

export function statusLabel(s: string) {
  const map: Record<string, string> = {
    draft: 'Draft', sent: 'Unpaid', unpaid: 'Unpaid', partial: 'Partially Paid', paid: 'Paid',
    overdue: 'Overdue', cancelled: 'Cancelled',
  }
  return map[s] || s
}

export function statusColor(s: string) {
  const map: Record<string, string> = {
    draft: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
    unpaid: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    partial: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    paid: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    overdue: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
    cancelled: 'bg-slate-200 text-slate-500 line-through dark:bg-slate-700 dark:text-slate-500',
  }
  return map[s] || 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
}

export function formatInvoiceNumber(prefix: string, seq: number, yearFormat: 'full' | 'short'): string {
  const year = new Date().getFullYear()
  const y = yearFormat === 'full' ? String(year) : String(year).slice(2)
  const padded = String(seq).padStart(4, '0')
  return `${prefix}-${y}-${padded}`
}

export function parseCSV(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"'
        index++
      } else if (char === '"') {
        quoted = false
      } else {
        field += char
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index++
      row.push(field)
      if (row.some(value => value.trim() !== '')) rows.push(row)
      row = []
      field = ''
    } else {
      field += char
    }
  }

  row.push(field)
  if (row.some(value => value.trim() !== '')) rows.push(row)
  return rows
}

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  const content = rows
    .map(r => r.map(c => {
      const s = String(c ?? '')
      return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
    }).join(','))
    .join('\n')
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}