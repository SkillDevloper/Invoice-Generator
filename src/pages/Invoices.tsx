import React, { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Download, Filter, Upload, Eye } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { InvoicePreview } from '../components/InvoicePreview'
import { downloadInvoicePdf } from '../lib/pdf'
import { calcInvoice, calcLine, computeStatus, downloadCSV, fmtDate, fmtMoney, parseCSV, parseMoney, statusColor, statusLabel, uid } from '../lib/utils'
import { AdditionalCharge, Customer, DiscountType, Invoice, InvoiceStatus, LineItem, Payment, TaxMode } from '../types'
import { Badge, Button, Card, ConfirmDialog, EmptyState, Modal } from '../components/ui'

const PAGE_SIZE = 10

export default function Invoices() {
  const { invoices, customers, business, settings, saveInvoice, saveCustomer, deleteInvoice } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [delId, setDelId] = useState<string | null>(null)
  const [importMessage, setImportMessage] = useState('')
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)
  const importInput = useRef<HTMLInputElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)

  const rows = useMemo(() => invoices.map(inv => ({
    inv, t: calcInvoice(inv), status: computeStatus(inv),
  })), [invoices])

  const filtered = useMemo(() => rows.filter(r => {
    if (status && r.status !== status) return false
    if (q) {
      const s = q.toLowerCase()
      if (!r.inv.number.toLowerCase().includes(s) &&
          !r.inv.customerSnapshot.name.toLowerCase().includes(s) &&
          !(r.inv.customerSnapshot.email || '').toLowerCase().includes(s)) return false
    }
    return true
  }).sort((a, b) => b.inv.updatedAt.localeCompare(a.inv.updatedAt)), [rows, q, status])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  React.useEffect(() => { setPage(1) }, [q, status])

  const exportCsv = () => {
    const header = [
      'Invoice #', 'Customer', 'Customer ID', 'Customer Email', 'Customer JSON',
      'Issue Date', 'Due Date', 'Currency', 'Subtotal', 'Tax', 'Total', 'Paid',
      'Balance', 'Status', 'Reference', 'Project', 'Payment Terms', 'Template',
      'Accent Color', 'Font', 'Invoice Discount Type', 'Invoice Discount Value',
      'Invoice Discount Reason', 'Items JSON', 'Additional Charges JSON',
      'Payments JSON', 'Notes', 'Terms',
    ]
    const body = filtered.map(r => [
      r.inv.number, r.inv.customerSnapshot.name, r.inv.customerId || r.inv.customerSnapshot.id,
      r.inv.customerSnapshot.email, JSON.stringify(r.inv.customerSnapshot),
      r.inv.issueDate, r.inv.dueDate, r.inv.currency,
      (r.t.subtotal / 100).toFixed(2), (r.t.taxTotal / 100).toFixed(2),
      (r.t.grandTotal / 100).toFixed(2), (r.t.totalPaid / 100).toFixed(2),
      (r.t.balance / 100).toFixed(2), statusLabel(r.status), r.inv.reference || '',
      r.inv.project || '', r.inv.paymentTerms || '', r.inv.template, r.inv.accentColor,
      r.inv.fontFamily, r.inv.invoiceDiscountType, r.inv.invoiceDiscountValue,
      r.inv.invoiceDiscountReason || '', JSON.stringify(r.inv.items),
      JSON.stringify(r.inv.additionalCharges), JSON.stringify(r.inv.payments),
      r.inv.notes || '', r.inv.terms || '',
    ])
    downloadCSV('invoices.csv', [header, ...body])
  }

  const downloadPreview = async () => {
    if (!previewInvoice || !previewRef.current) return
    setPreviewBusy(true)
    try {
      await downloadInvoicePdf(
        previewRef.current,
        `${previewInvoice.customerSnapshot.name} - ${previewInvoice.number}.pdf`,
        previewInvoice.customerSnapshot.name,
      )
    } catch {
      alert('PDF generation failed. Please try again.')
    } finally {
      setPreviewBusy(false)
    }
  }

  const importCsv = async (file?: File) => {
    if (!file) return
    try {
      const rows = parseCSV(await file.text())
      if (rows.length < 2) throw new Error('The CSV file has no invoice rows.')
      const headers = rows[0].map(value => value.replace(/^\uFEFF/, '').trim().toLowerCase())
      const column = (name: string) => headers.indexOf(name.toLowerCase())
      const numberColumn = column('Invoice #')
      const customerColumn = column('Customer')
      if (numberColumn < 0 || customerColumn < 0) {
        throw new Error('The CSV must include Invoice # and Customer columns.')
      }
      const get = (row: string[], name: string) => {
        const index = column(name)
        return index >= 0 ? row[index]?.trim() || '' : ''
      }
      const parseJson = <T,>(value: string): T | undefined => {
        if (!value) return undefined
        try {
          return JSON.parse(value) as T
        } catch {
          return undefined
        }
      }
      const validItems = (value: unknown): value is LineItem[] => Array.isArray(value) && value.every(item =>
        Boolean(item && typeof item === 'object' &&
          typeof (item as LineItem).id === 'string' &&
          typeof (item as LineItem).name === 'string' &&
          typeof (item as LineItem).qty === 'number' &&
          typeof (item as LineItem).unitPrice === 'number' &&
          typeof (item as LineItem).unit === 'string')
      )
      const validCustomer = (value: unknown): value is Customer => Boolean(
        value && typeof value === 'object' &&
        typeof (value as Customer).id === 'string' &&
        typeof (value as Customer).name === 'string' &&
        typeof (value as Customer).email === 'string' &&
        typeof (value as Customer).currency === 'string'
      )
      const parseStatus = (value: string): InvoiceStatus => {
        const normalized = value.trim().toLowerCase()
        if (normalized === 'draft') return 'draft'
        if (normalized.includes('cancel')) return 'cancelled'
        if (normalized.includes('overdue')) return 'overdue'
        if (normalized.includes('partial')) return 'partial'
        if (normalized === 'paid') return 'paid'
        return 'unpaid'
      }

      const knownCustomers = [...customers]
      const knownNumbers = new Set(invoices.map(invoice => invoice.number.toLowerCase()))
      let imported = 0
      let skipped = 0
      const today = new Date().toISOString().slice(0, 10)

      for (const row of rows.slice(1)) {
        const number = row[numberColumn]?.trim()
        const customerName = row[customerColumn]?.trim()
        if (!number || !customerName || knownNumbers.has(number.toLowerCase())) {
          skipped++
          continue
        }

        const customerJson = parseJson<Customer>(get(row, 'Customer JSON'))
        const customerId = get(row, 'Customer ID')
        const customerEmail = get(row, 'Customer Email') || customerJson?.email || ''
        let customer = knownCustomers.find(existing =>
          (customerId && existing.id === customerId) ||
          (customerEmail && existing.email.toLowerCase() === customerEmail.toLowerCase()) ||
          existing.name.toLowerCase() === customerName.toLowerCase()
        )
        if (!customer) {
          customer = validCustomer(customerJson) ? customerJson : {
            id: customerId || uid(),
            name: customerName,
            email: customerEmail,
            phone: get(row, 'Customer Phone') || undefined,
            currency: get(row, 'Currency') || 'PKR',
            createdAt: new Date().toISOString(),
          }
          knownCustomers.push(customer)
          saveCustomer(customer)
        }

        const issueDate = get(row, 'Issue Date') || today
        const dueDate = get(row, 'Due Date') || issueDate
        const currency = get(row, 'Currency') || customer.currency || 'PKR'
        const subtotal = parseMoney(get(row, 'Subtotal') || get(row, 'Total'))
        const tax = parseMoney(get(row, 'Tax'))
        const total = parseMoney(get(row, 'Total'))
        const paid = parseMoney(get(row, 'Paid'))
        const itemsFromCsv = parseJson<unknown>(get(row, 'Items JSON'))
        let items: LineItem[]
        let invoiceDiscountType: DiscountType = ['percent', 'fixed'].includes(get(row, 'Invoice Discount Type'))
          ? get(row, 'Invoice Discount Type') as DiscountType
          : 'none'
        let invoiceDiscountValue = Number(get(row, 'Invoice Discount Value')) || 0
        let additionalCharges = parseJson<AdditionalCharge[]>(get(row, 'Additional Charges JSON')) || []

        if (validItems(itemsFromCsv)) {
          items = itemsFromCsv
        } else {
          const summaryItem: LineItem = {
            id: uid(),
            name: 'Imported invoice summary',
            description: 'Original line-item details were not present in this CSV.',
            qty: 1,
            unit: 'unit',
            unitPrice: subtotal || total,
            discountType: 'none',
            discountValue: 0,
            taxMode: tax > 0 ? 'exclusive' : 'exempt',
            taxRate: subtotal > 0 ? (tax / subtotal) * 100 : 0,
          }
          items = [summaryItem]
          const summaryTotal = calcLine(summaryItem).total
          const adjustment = total - summaryTotal
          if (adjustment > 0) additionalCharges = [...additionalCharges, { id: uid(), label: 'Imported adjustment', amount: adjustment }]
          if (adjustment < 0) {
            invoiceDiscountType = 'fixed'
            invoiceDiscountValue = -adjustment
          }
        }

        let payments = parseJson<Payment[]>(get(row, 'Payments JSON')) || []
        if (payments.length === 0 && paid > 0) {
          payments = [{ id: uid(), date: issueDate, amount: paid, method: 'Imported CSV' }]
        }
        const rawStatus = parseStatus(get(row, 'Status'))
        const now = new Date().toISOString()
        const invoice: Invoice = {
          id: uid(),
          number,
          documentType: 'invoice',
          status: rawStatus,
          issueDate,
          dueDate,
          currency,
          reference: get(row, 'Reference') || undefined,
          project: get(row, 'Project') || undefined,
          paymentTerms: get(row, 'Payment Terms') || undefined,
          customerId: customer.id,
          customerSnapshot: validCustomer(customerJson) ? customerJson : customer,
          businessSnapshot: business,
          items,
          invoiceDiscountType,
          invoiceDiscountValue,
          invoiceDiscountReason: get(row, 'Invoice Discount Reason') || undefined,
          additionalCharges,
          notes: get(row, 'Notes') || undefined,
          terms: get(row, 'Terms') || undefined,
          template: get(row, 'Template') || settings.defaultTemplate,
          accentColor: get(row, 'Accent Color') || settings.defaultAccent,
          fontFamily: get(row, 'Font') || 'sans',
          payments,
          events: [{ id: uid(), timestamp: now, type: 'imported', description: 'Imported from CSV' }],
          createdAt: now,
          updatedAt: now,
          unpaidAt: rawStatus !== 'draft' ? issueDate : undefined,
        }
        saveInvoice(invoice)
        knownNumbers.add(number.toLowerCase())
        imported++
      }

      setPage(1)
      setImportMessage(`Imported ${imported} invoice(s); skipped ${skipped} duplicate or invalid row(s).`)
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : 'Could not import this CSV file.')
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Invoices</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv}><Download size={16} /> Export CSV</Button>
          <Button variant="outline" onClick={() => importInput.current?.click()}><Upload size={16} /> Import CSV</Button>
          <Button onClick={() => nav('/invoices/new')}><Plus size={16} /> New Invoice</Button>
          <input
            ref={importInput}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={event => {
              void importCsv(event.currentTarget.files?.[0])
              event.currentTarget.value = ''
            }}
          />
        </div>
      </div>
      {importMessage && <p className="text-sm text-slate-600 dark:text-slate-300" role="status">{importMessage}</p>}

      <Card className="p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search number, customer…"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-slate-400" />
            <select value={status} onChange={e => setStatus(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none">
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="unpaid">unpaid</option>
              <option value="partial">Partially Paid</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {pageRows.length === 0 ? (
          <EmptyState title="No invoices found" description="Try changing filters or create a new invoice."
            action={<Button onClick={() => nav('/invoices/new')}><Plus size={16} /> New Invoice</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2.5 px-4 font-medium">Invoice</th>
                  <th className="py-2.5 px-4 font-medium">Customer</th>
                  <th className="py-2.5 px-4 font-medium">Issue</th>
                  <th className="py-2.5 px-4 font-medium">Due</th>
                  <th className="py-2.5 px-4 font-medium text-right">Total</th>
                  <th className="py-2.5 px-4 font-medium text-right">Paid</th>
                  <th className="py-2.5 px-4 font-medium text-right">Balance</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map(r => (
                  <tr key={r.inv.id} className="text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                    <td className="py-2.5 px-4 font-mono text-xs">{r.inv.number}</td>
                    <td className="py-2.5 px-4">{r.inv.customerSnapshot.name}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">{fmtDate(r.inv.issueDate)}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">{fmtDate(r.inv.dueDate)}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">{fmtMoney(r.t.grandTotal, r.inv.currency)}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">{fmtMoney(r.t.totalPaid, r.inv.currency)}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">{fmtMoney(r.t.balance, r.inv.currency)}</td>
                    <td className="py-2.5 px-4"><Badge className={statusColor(r.status)}>{statusLabel(r.status)}</Badge></td>
                    <td className="py-2.5 px-4">
                      <div className="flex gap-2 whitespace-nowrap">
                        <button onClick={() => setPreviewInvoice(r.inv)} className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"><Eye size={13} /> Preview</button>
                        <button onClick={() => nav(`/invoices/${r.inv.id}`)} className="text-indigo-600 hover:underline text-xs">View</button>
                        <button onClick={() => nav(`/invoices/${r.inv.id}/edit`)} className="text-indigo-600 hover:underline text-xs">Edit</button>
                        <button onClick={() => setDelId(r.inv.id)} className="text-red-600 hover:underline text-xs">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filtered.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-700 text-sm">
            <div className="text-slate-500 dark:text-slate-400">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
              <Button size="sm" variant="outline" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={!!delId}
        onClose={() => setDelId(null)}
        onConfirm={() => delId && deleteInvoice(delId)}
        title="Delete invoice"
        message="This permanently deletes the invoice, its payment history, and activity records. This action cannot be undone."
      />
      {previewInvoice && (
        <Modal
          open
          wide
          onClose={() => setPreviewInvoice(null)}
          title={`Invoice ${previewInvoice.number}`}
          footer={<><Button variant="secondary" onClick={() => setPreviewInvoice(null)}>Close</Button><Button onClick={downloadPreview} disabled={previewBusy}><Download size={16} /> {previewBusy ? 'Generating…' : 'Download PDF'}</Button></>}
        >
          <div className="max-h-[70vh] overflow-auto rounded bg-slate-100 p-3 dark:bg-slate-900">
            <InvoicePreview ref={previewRef} invoice={previewInvoice} />
          </div>
        </Modal>
      )}
    </div>
  )
}