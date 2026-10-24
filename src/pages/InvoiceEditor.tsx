import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Save, Download, Printer, Send, Share2, Plus, Trash2, Copy, ChevronUp, ChevronDown, Eye, ArrowLeft, FolderTree, Pencil
} from 'lucide-react'
import { useApp, newBlankInvoice } from '../context/AppContext'
import { Invoice, LineItem, Product } from '../types'
import {
  calcInvoice, fmtMoney, moneyToInput, parseMoney, uid, computeStatus, addDays, todayISO
} from '../lib/utils'
import { InvoicePreview } from '../components/InvoicePreview'
import { Button, Card, Input, Select, Textarea, Modal } from '../components/ui'
import { downloadInvoicePdf, printInvoice, shareInvoicePdf } from '../lib/pdf'
import { Customer } from '../types'
import { CategoryManagerModal } from '../components/CategoryManagerModal'
import { ProductFormModal } from '../components/ProductFormModal'

const TEMPLATES = ['classic', 'modern', 'minimal', 'professional', 'elegant', 'corporate', 'fyp-project']

export default function InvoiceEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const { invoices, business, customers, products, categories, settings, saveInvoice, saveProduct, saveCategories, peekNextInvoiceNumber, consumeNextInvoiceNumber } = useApp()
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [tab, setTab] = useState<'edit' | 'preview'>('edit')
  const [busy, setBusy] = useState(false)
  const previewRef = useRef<HTMLDivElement>(null)
  const [custModal, setCustModal] = useState(false)
  const [manageCategories, setManageCategories] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const categoryNames = Array.from(new Set([
    'Uncategorized',
    ...categories,
    ...products.map(product => product.category || 'Uncategorized'),
  ]))

  useEffect(() => {
    if (id) {
      const found = invoices.find(i => i.id === id)
      if (found) { setInvoice(structuredClone(found)); return }
    }
    // new
    const number = peekNextInvoiceNumber()
    const inv = newBlankInvoice(business, customers[0], settings, number)
    setInvoice(inv)
  }, [id])

  if (!invoice) return null

  const update = (patch: Partial<Invoice>) => setInvoice(i => i ? { ...i, ...patch, updatedAt: new Date().toISOString() } : i)
  const updItem = (iid: string, patch: Partial<LineItem>) => setInvoice(i => i ? {
    ...i, items: i.items.map(x => x.id === iid ? { ...x, ...patch } : x), updatedAt: new Date().toISOString()
  } : i)
  const removeItem = (iid: string) => setInvoice(i => i ? { ...i, items: i.items.filter(x => x.id !== iid) } : i)
  const addItem = () => setInvoice(i => i ? {
    ...i, items: [...i.items, {
      id: uid(), name: '', description: '', qty: 1, unit: 'unit', unitPrice: 0,
      discountType: 'none', discountValue: 0, taxMode: i.items[0]?.taxMode || 'exclusive',
      taxRate: i.items[0]?.taxRate ?? settings.defaultTaxRate,
    }]
  } : i)
  const dupItem = (iid: string) => setInvoice(i => i ? {
    ...i, items: i.items.flatMap(x => x.id === iid ? [x, { ...x, id: uid() }] : [x])
  } : i)
  const moveItem = (iid: string, dir: -1 | 1) => setInvoice(i => {
    if (!i) return i
    const idx = i.items.findIndex(x => x.id === iid)
    const tgt = idx + dir
    if (tgt < 0 || tgt >= i.items.length) return i
    const arr = [...i.items]
    ;[arr[idx], arr[tgt]] = [arr[tgt], arr[idx]]
    return { ...i, items: arr }
  })

  const selectCustomer = (cid: string) => {
    const c = customers.find(x => x.id === cid)
    if (!c) return
    update({ customerId: c.id, customerSnapshot: c })
  }

  const addFromProduct = (pid: string) => {
    const p = products.find(x => x.id === pid)
    if (!p) return
    setInvoice(i => i ? {
      ...i, items: [...i.items, {
        id: uid(), productId: p.id, category: p.category || 'Uncategorized',
        name: p.name, description: p.description || '', code: p.sku || '',
        qty: 1, unit: p.unit, unitPrice: p.unitPrice, discountType: 'none', discountValue: 0,
        taxMode: settings.defaultTaxMode, taxRate: p.taxRate,
      }]
    } : i)
  }

  const save = (status: Invoice['status']) => {
    if (!invoice) return
    let inv = { ...invoice }
    if (!id) inv.number = consumeNextInvoiceNumber()
    inv.status = status
    if (status === 'unpaid') inv.unpaidAt = new Date().toISOString()
    inv.updatedAt = new Date().toISOString()
    inv.events = [...inv.events, {
      id: uid(), timestamp: new Date().toISOString(), type: status,
      description: status === 'draft' ? 'Saved as draft' : 'Marked as unpaid',
    }]
    saveInvoice(inv)
    nav(`/invoices/${inv.id}`)
  }

  const downloadPdf = async () => {
    if (!previewRef.current) return
    setBusy(true)
    try {
      await downloadInvoicePdf(
        previewRef.current,
        `${invoice.customerSnapshot.name} - ${invoice.number}.pdf`,
        invoice.customerSnapshot.name,
      )
    }
    catch (e) { alert('PDF generation failed. Please try again.') }
    finally { setBusy(false) }
  }

  const sharePdf = async () => {
    if (!previewRef.current) return
    setBusy(true)
    try {
      const shared = await shareInvoicePdf(
        previewRef.current,
        `${invoice.customerSnapshot.name} - ${invoice.number}.pdf`,
        invoice.customerSnapshot.name,
      )
      if (!shared) {
        alert('This browser cannot share files directly. The invoice PDF has been downloaded so you can attach it to a message.')
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        alert('Invoice sharing failed. Please try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  const printPdf = async () => {
    if (!previewRef.current) return
    try {
      await printInvoice(previewRef.current, invoice.customerSnapshot.name)
    } catch {
      alert('Print preparation failed. Please try again.')
    }
  }

  const t = calcInvoice(invoice)

  return (
    <div className="max-w-[1600px] mx-auto text-slate-900 dark:text-slate-100">
      {/* Toolbar */}
      <div className="no-print sticky top-0 z-20 -mx-4 md:-mx-6 px-4 md:px-6 py-3 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-2">
        <button onClick={() => nav(-1)} className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700 mr-1"><ArrowLeft size={18} /></button>
        <div className="font-semibold text-lg">{id ? 'Edit Invoice' : 'New Invoice'} <span className="text-slate-400 font-normal text-sm ml-2 font-mono">{invoice.number}</span></div>
        <div className="ml-auto flex flex-wrap gap-2">
          <div className="md:hidden flex rounded-lg bg-slate-100 dark:bg-slate-700 p-1">
            <button onClick={() => setTab('edit')} className={`px-3 py-1 text-sm rounded ${tab === 'edit' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow font-medium' : 'text-slate-700 dark:text-slate-300'}`}>Edit</button>
            <button onClick={() => setTab('preview')} className={`px-3 py-1 text-sm rounded ${tab === 'preview' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow font-medium' : 'text-slate-700 dark:text-slate-300'}`}>Preview</button>
          </div>
          <Button variant="secondary" onClick={() => save('draft')}><Save size={16} /> Save Draft</Button>
          <Button variant="outline" onClick={downloadPdf} disabled={busy}><Download size={16} /> {busy ? 'Generating…' : 'Download PDF'}</Button>
          <Button variant="outline" onClick={sharePdf} disabled={busy}><Share2 size={16} /> Share</Button>
          <Button variant="outline" onClick={printPdf}><Printer size={16} /> Print</Button>
          <Button onClick={() => save('unpaid')}><Send size={16} /> Save &amp; Mark as unpaid</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        {/* Editor Column */}
        <div className={`space-y-4 ${tab === 'preview' ? 'hidden md:block' : ''}`}>
          <Card className="p-4">
            <h3 className="font-semibold mb-3">Invoice Details</h3>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Invoice #" value={invoice.number} onChange={e => update({ number: e.target.value })} />
              <Select label="Currency" value={invoice.currency} onChange={e => update({ currency: e.target.value })}>
                {['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'INR', 'CAD', 'AUD'].map(c => <option key={c} value={c}>{c}</option>)}
              </Select>
              <Input label="Issue Date" type="date" value={invoice.issueDate} onChange={e => update({ issueDate: e.target.value })} />
              <Input label="Due Date" type="date" value={invoice.dueDate} onChange={e => update({ dueDate: e.target.value })} />
              <Input label="Reference / PO" value={invoice.reference || ''} onChange={e => update({ reference: e.target.value })} placeholder="e.g. PO-1234" />
              <Input label="Project" value={invoice.project || ''} onChange={e => update({ project: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <Input label="Payment Terms" value={invoice.paymentTerms || ''} onChange={e => update({ paymentTerms: e.target.value })} placeholder="e.g. Net 15" />
              <Select label="Payment Method" value={invoice.paymentMethod || ''} onChange={e => update({ paymentMethod: e.target.value || undefined })}>
                <option value="">Select payment method</option>
                {['Bank Transfer', 'Cash', 'Card', 'Cheque', 'Online Payment', 'Other'].map(method => <option key={method} value={method}>{method}</option>)}
              </Select>
              <Select label="Template" value={invoice.template} onChange={e => update({ template: e.target.value })}>
                {TEMPLATES.map(t => <option key={t} value={t}>{t === 'fyp-project' ? 'FYP Project' : t[0].toUpperCase() + t.slice(1)}</option>)}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Accent Color</label>
                <input type="color" value={invoice.accentColor} onChange={e => update({ accentColor: e.target.value })}
                  className="w-full h-10 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 cursor-pointer" />
              </div>
              <Select label="Font" value={invoice.fontFamily} onChange={e => update({ fontFamily: e.target.value })}>
                <option value="sans">Sans Serif</option>
                <option value="serif">Serif</option>
                <option value="mono">Monospace</option>
              </Select>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Customer</h3>
              <Button size="sm" variant="ghost" onClick={() => setCustModal(true)}>+ New Customer</Button>
            </div>
            <Select value={invoice.customerId || ''} onChange={e => selectCustomer(e.target.value)}>
              <option value="">— Select customer —</option>
              {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <Input label="Customer Name" value={invoice.customerSnapshot.name} onChange={e => update({ customerSnapshot: { ...invoice.customerSnapshot, name: e.target.value } })} />
              <Input label="Email" value={invoice.customerSnapshot.email} onChange={e => update({ customerSnapshot: { ...invoice.customerSnapshot, email: e.target.value } })} />
              <Input label="Address" value={invoice.customerSnapshot.billingAddress || ''} onChange={e => update({ customerSnapshot: { ...invoice.customerSnapshot, billingAddress: e.target.value } })} />
              <Input label="City / Country" value={invoice.customerSnapshot.city || ''} onChange={e => update({ customerSnapshot: { ...invoice.customerSnapshot, city: e.target.value } })} />
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">Line Items</h3>
              <div className="flex gap-2">
                <Select value="" onChange={e => { if (e.target.value) addFromProduct(e.target.value); e.target.value = '' }}>
                  <option value="">Add from catalog…</option>
                  {categoryNames.map(category => {
                    const categoryProducts = products.filter(product => product.active && (product.category || 'Uncategorized') === category)
                    return categoryProducts.length ? (
                      <optgroup key={category} label={category}>
                        {categoryProducts.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
                      </optgroup>
                    ) : null
                  })}
                </Select>
                <Button size="sm" variant="outline" onClick={() => setManageCategories(true)} title="Manage product categories"><FolderTree size={14} /></Button>
                <Button size="sm" onClick={addItem}><Plus size={14} /> Add Item</Button>
              </div>
            </div>

            <div className="space-y-3">
              {invoice.items.map((it, idx) => (
                <div key={it.id} className="border border-slate-200 dark:border-slate-700 rounded-lg p-3 bg-slate-50/50 dark:bg-slate-900">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Item #{idx + 1}</span>
                    <div className="flex gap-1">
                      <button onClick={() => moveItem(it.id, -1)} className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded" title="Move up"><ChevronUp size={14} /></button>
                      <button onClick={() => moveItem(it.id, 1)} className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded" title="Move down"><ChevronDown size={14} /></button>
                      <button onClick={() => dupItem(it.id)} className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded" title="Duplicate"><Copy size={14} /></button>
                      <button onClick={() => removeItem(it.id)} className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded text-red-600" title="Remove"><Trash2 size={14} /></button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input placeholder="Item name" value={it.name} onChange={e => updItem(it.id, { name: e.target.value })} />
                    <Input placeholder="Code / SKU" value={it.code || ''} onChange={e => updItem(it.id, { code: e.target.value })} />
                  </div>
                  <div className="mt-2 flex items-end gap-2">
                    <Select label="Category" value={it.category || ''} onChange={e => updItem(it.id, { category: e.target.value || undefined })}>
                      <option value="">No category</option>
                      {Array.from(new Set([...categoryNames, ...(it.category ? [it.category] : [])])).map(category => <option key={category} value={category}>{category}</option>)}
                    </Select>
                    {it.productId && products.some(product => product.id === it.productId) && (
                      <Button size="sm" variant="outline" onClick={() => setEditingProduct(products.find(product => product.id === it.productId) || null)}>
                        <Pencil size={14} /> Edit catalog item
                      </Button>
                    )}
                  </div>
                  <Textarea placeholder="Description" rows={2} className="mt-2" value={it.description || ''} onChange={e => updItem(it.id, { description: e.target.value })} />
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
                    <Input label="Qty" type="number" step="0.01" value={it.qty} onChange={e => updItem(it.id, { qty: parseFloat(e.target.value) || 0 })} />
                    <Input label="Unit" value={it.unit} onChange={e => updItem(it.id, { unit: e.target.value })} />
                    <Input label="Unit Price" type="number" step="0.01" value={moneyToInput(it.unitPrice)} onChange={e => updItem(it.id, { unitPrice: parseMoney(e.target.value) })} />
                    <Select label="Tax Mode" value={it.taxMode} onChange={e => updItem(it.id, { taxMode: e.target.value as any })}>
                      <option value="exclusive">Exclusive</option>
                      <option value="inclusive">Inclusive</option>
                      <option value="exempt">Exempt</option>
                    </Select>
                    <Input label="Tax %" type="number" step="0.01" value={it.taxRate} onChange={e => updItem(it.id, { taxRate: parseFloat(e.target.value) || 0 })} disabled={it.taxMode === 'exempt'} />
                    <Select label="Discount Type" value={it.discountType} onChange={e => updItem(it.id, { discountType: e.target.value as any })}>
                      <option value="none">None</option>
                      <option value="percent">Percent %</option>
                      <option value="fixed">Fixed</option>
                    </Select>
                    <Input label={it.discountType === 'percent' ? 'Disc %' : 'Disc'} type="number" step="0.01" value={it.discountType === 'percent' ? it.discountValue : moneyToInput(it.discountValue)}
                      onChange={e => updItem(it.id, { discountValue: it.discountType === 'percent' ? (parseFloat(e.target.value) || 0) : parseMoney(e.target.value) })} disabled={it.discountType === 'none'} />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="font-semibold mb-3">Discount &amp; Charges</h3>
            <div className="grid grid-cols-2 gap-3">
              <Select label="Invoice Discount Type" value={invoice.invoiceDiscountType} onChange={e => update({ invoiceDiscountType: e.target.value as any })}>
                <option value="none">None</option>
                <option value="percent">Percent %</option>
                <option value="fixed">Fixed</option>
              </Select>
              <Input label={invoice.invoiceDiscountType === 'percent' ? 'Discount %' : 'Discount amount'}
                type="number" step="0.01"
                value={invoice.invoiceDiscountType === 'percent' ? invoice.invoiceDiscountValue : moneyToInput(invoice.invoiceDiscountValue)}
                onChange={e => update({ invoiceDiscountValue: invoice.invoiceDiscountType === 'percent' ? (parseFloat(e.target.value) || 0) : parseMoney(e.target.value) })}
                disabled={invoice.invoiceDiscountType === 'none'} />
            </div>
            <div className="mt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Additional Charges</span>
                <Button size="sm" variant="ghost" onClick={() => update({ additionalCharges: [...invoice.additionalCharges, { id: uid(), label: 'Shipping', amount: 0 }] })}><Plus size={14} /> Add</Button>
              </div>
              {invoice.additionalCharges.map(ch => (
                <div key={ch.id} className="flex gap-2 mt-2">
                  <Input value={ch.label} onChange={e => update({ additionalCharges: invoice.additionalCharges.map(x => x.id === ch.id ? { ...x, label: e.target.value } : x) })} />
                  <Input type="number" step="0.01" value={moneyToInput(ch.amount)}
                    onChange={e => update({ additionalCharges: invoice.additionalCharges.map(x => x.id === ch.id ? { ...x, amount: parseMoney(e.target.value) } : x) })} />
                  <Button variant="ghost" onClick={() => update({ additionalCharges: invoice.additionalCharges.filter(x => x.id !== ch.id) })}><Trash2 size={14} /></Button>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="font-semibold mb-3">Notes &amp; Terms</h3>
            <Textarea label="Notes" rows={2} value={invoice.notes || ''} onChange={e => update({ notes: e.target.value })} />
            <Textarea label="Terms &amp; Conditions" rows={3} className="mt-3" value={invoice.terms || ''} onChange={e => update({ terms: e.target.value })} />
          </Card>
        </div>

        {/* Preview Column */}
        <div className={`${tab === 'edit' ? 'hidden md:block' : ''}`}>
          <div className="no-print flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><Eye size={16} /> Live Preview</div>
            <div className="text-sm text-slate-500 dark:text-slate-400">Total: <span className="font-semibold text-slate-900 dark:text-slate-100">{fmtMoney(t.grandTotal, invoice.currency)}</span></div>
          </div>
          <div className="overflow-auto max-h-[calc(100vh-140px)] bg-slate-100 dark:bg-slate-900 rounded-xl p-4">
            <InvoicePreview ref={previewRef} invoice={invoice} />
          </div>
        </div>
      </div>

      <NewCustomerModal
        open={custModal}
        onClose={() => setCustModal(false)}
        onCreate={(c) => {
          // will be handled by customer form submit (writes via saveCustomer in modal)
          update({ customerId: c.id, customerSnapshot: c })
        }}
      />
      {manageCategories && <CategoryManagerModal categories={categoryNames} onClose={() => setManageCategories(false)} onSave={(next, renamed) => {
        saveCategories(next, renamed)
        setInvoice(current => current ? {
          ...current,
          items: current.items.map(item => item.category
            ? { ...item, category: renamed[item.category] || (next.includes(item.category) ? item.category : next[0]) }
            : item),
        } : current)
        setManageCategories(false)
      }} />}
      {editingProduct && <ProductFormModal
        product={editingProduct}
        categories={categoryNames}
        onClose={() => setEditingProduct(null)}
        onSave={product => {
          saveProduct(product)
          setInvoice(current => current ? {
            ...current,
            updatedAt: new Date().toISOString(),
            items: current.items.map(item => item.productId === product.id ? {
              ...item,
              category: product.category || 'Uncategorized',
              name: product.name,
              description: product.description || '',
              code: product.sku || '',
              unit: product.unit,
              unitPrice: product.unitPrice,
              taxRate: product.taxRate,
            } : item),
          } : current)
          setEditingProduct(null)
        }}
      />}
    </div>
  )
}

function NewCustomerModal({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (c: Customer) => void }) {
  const { saveCustomer } = useApp()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const submit = () => {
    if (!name) return
    const c: Customer = {
      id: uid(), name, email, billingAddress: address, currency: 'PKR',
      createdAt: new Date().toISOString(),
    }
    saveCustomer(c)
    onCreate(c)
    setName(''); setEmail(''); setAddress('')
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title="New Customer" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit}>Create</Button>
      </>
    }>
      <div className="space-y-3">
        <Input label="Name" value={name} onChange={e => setName(e.target.value)} />
        <Input label="Email" value={email} onChange={e => setEmail(e.target.value)} />
        <Input label="Address" value={address} onChange={e => setAddress(e.target.value)} />
      </div>
    </Modal>
  )
}