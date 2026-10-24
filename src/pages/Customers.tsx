import React, { useMemo, useRef, useState } from 'react'
import { Plus, Search, Trash2, Pencil, Upload } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Customer } from '../types'
import { calcInvoice, downloadCSV, fmtMoney, parseCSV, uid } from '../lib/utils'
import { Button, Card, ConfirmDialog, EmptyState, Input, Modal, Textarea } from '../components/ui'

export default function Customers() {
  const { customers, invoices, saveCustomer, deleteCustomer } = useApp()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Customer | null>(null)
  const [delId, setDelId] = useState<string | null>(null)
  const [importMessage, setImportMessage] = useState('')
  const importInput = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() =>
    customers.filter(c =>
      c.name.toLowerCase().includes(q.toLowerCase()) ||
      c.email.toLowerCase().includes(q.toLowerCase())
    ), [customers, q])

  const statsByCustomer = useMemo(() => {
    const map: Record<string, { invoiced: number; paid: number; balance: number; count: number }> = {}
    for (const inv of invoices) {
      const cid = inv.customerId || inv.customerSnapshot.id
      if (!cid) continue
      const t = calcInvoice(inv)
      if (!map[cid]) map[cid] = { invoiced: 0, paid: 0, balance: 0, count: 0 }
      if (inv.status !== 'draft' && inv.status !== 'cancelled') {
        map[cid].invoiced += t.grandTotal
        map[cid].paid += t.totalPaid
        map[cid].balance += t.balance
      }
      map[cid].count++
    }
    return map
  }, [invoices])

  const createNew = () => {
    setEditing({
      id: uid(), name: '', email: '', currency: 'PKR',
      createdAt: new Date().toISOString(),
    })
  }

  const exportCsv = () => {
    const rows = [['Name', 'Company', 'Email', 'Phone', 'Billing Address', 'Shipping Address', 'City', 'Country', 'Tax ID', 'Reference', 'Notes', 'Currency', 'Payment Terms']]
    filtered.forEach(c => rows.push([
      c.name, c.company || '', c.email, c.phone || '', c.billingAddress || '',
      c.shippingAddress || '', c.city || '', c.country || '', c.taxId || '',
      c.reference || '', c.notes || '', c.currency, c.paymentTerms || '',
    ]))
    downloadCSV('customers.csv', rows)
  }

  const importCsv = async (file?: File) => {
    if (!file) return
    try {
      const rows = parseCSV(await file.text())
      if (rows.length < 2) throw new Error('The CSV file has no customer rows.')
      const headers = rows[0].map(value => value.replace(/^\uFEFF/, '').trim().toLowerCase())
      const column = (name: string) => headers.indexOf(name.toLowerCase())
      const nameColumn = column('Name')
      if (nameColumn < 0) throw new Error('The CSV must include a Name column.')
      const get = (row: string[], name: string) => {
        const index = column(name)
        return index >= 0 ? row[index]?.trim() || '' : ''
      }
      const knownCustomers = [...customers]
      let imported = 0
      let skipped = 0

      for (const row of rows.slice(1)) {
        const name = row[nameColumn]?.trim()
        if (!name) {
          skipped++
          continue
        }
        const email = get(row, 'Email')
        const company = get(row, 'Company')
        const duplicate = knownCustomers.some(customer => email
          ? customer.email.toLowerCase() === email.toLowerCase()
          : customer.name.toLowerCase() === name.toLowerCase() && (customer.company || '') === company)
        if (duplicate) {
          skipped++
          continue
        }

        const customer: Customer = {
          id: uid(),
          name,
          company: company || undefined,
          email,
          phone: get(row, 'Phone') || undefined,
          billingAddress: get(row, 'Billing Address') || undefined,
          shippingAddress: get(row, 'Shipping Address') || undefined,
          city: get(row, 'City') || undefined,
          country: get(row, 'Country') || undefined,
          taxId: get(row, 'Tax ID') || undefined,
          reference: get(row, 'Reference') || undefined,
          notes: get(row, 'Notes') || undefined,
          currency: get(row, 'Currency') || 'PKR',
          paymentTerms: get(row, 'Payment Terms') || undefined,
          createdAt: new Date().toISOString(),
        }
        knownCustomers.push(customer)
        saveCustomer(customer)
        imported++
      }

      setImportMessage(`Imported ${imported} customer(s); skipped ${skipped} empty or duplicate row(s).`)
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : 'Could not import this CSV file.')
    }
  }

  const invoiceCountFor = (id: string) => invoices.filter(i => i.customerId === id).length

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Customers</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv}>Export CSV</Button>
          <Button variant="outline" onClick={() => importInput.current?.click()}><Upload size={16} /> Import CSV</Button>
          <Button onClick={createNew}><Plus size={16} /> Add Customer</Button>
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
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search customers…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? <EmptyState title="No customers found" action={<Button onClick={createNew}><Plus size={16} /> Add Customer</Button>} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <th className="py-2.5 px-4 font-medium">Name</th>
                <th className="py-2.5 px-4 font-medium">Email</th>
                <th className="py-2.5 px-4 font-medium">Phone</th>
                <th className="py-2.5 px-4 font-medium text-right">Invoiced</th>
                <th className="py-2.5 px-4 font-medium text-right">Outstanding</th>
                <th className="py-2.5 px-4 font-medium">Invoices</th>
                <th className="py-2.5 px-4 font-medium">Actions</th>
              </tr></thead>
              <tbody>
                {filtered.map(c => {
                  const s = statsByCustomer[c.id] || { invoiced: 0, paid: 0, balance: 0, count: 0 }
                  return (
                    <tr key={c.id} className="text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                      <td className="py-2.5 px-4 font-medium">{c.name}</td>
                      <td className="py-2.5 px-4">{c.email}</td>
                      <td className="py-2.5 px-4">{c.phone || '—'}</td>
                      <td className="py-2.5 px-4 text-right">{fmtMoney(s.invoiced)}</td>
                      <td className="py-2.5 px-4 text-right">{fmtMoney(s.balance)}</td>
                      <td className="py-2.5 px-4">{s.count}</td>
                      <td className="py-2.5 px-4">
                        <div className="flex gap-2">
                          <button onClick={() => setEditing(c)} className="text-indigo-600 hover:underline text-xs">Edit</button>
                          <button onClick={() => setDelId(c.id)} className="text-red-600 hover:underline text-xs">Delete</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && (
        <CustomerFormModal
          customer={editing}
          onClose={() => setEditing(null)}
          onSave={(c) => { saveCustomer(c); setEditing(null) }}
        />
      )}

      <ConfirmDialog
        open={!!delId} onClose={() => setDelId(null)}
        onConfirm={() => {
          if (!delId) return
          if (invoiceCountFor(delId) > 0) {
            alert('This customer has associated invoices. Historical invoice data will be preserved, but the customer record will be removed from the active list.')
          }
          deleteCustomer(delId)
        }}
        title="Delete customer"
        message="Deleting a customer will not delete their invoices (historical data is preserved). Continue?"
      />
    </div>
  )
}

function CustomerFormModal({ customer, onClose, onSave }: { customer: Customer; onClose: () => void; onSave: (c: Customer) => void }) {
  const [c, setC] = useState<Customer>(customer)
  const set = (patch: Partial<Customer>) => setC(x => ({ ...x, ...patch }))
  const submit = () => {
    if (!c.name.trim()) return alert('Customer name is required')
    onSave(c)
  }
  return (
    <Modal open onClose={onClose} title={customer.name ? 'Edit Customer' : 'New Customer'} wide footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Save</Button></>
    }>
      <div className="grid grid-cols-2 gap-3">
        <Input label="Name" value={c.name} onChange={e => set({ name: e.target.value })} />
        <Input label="Company" value={c.company || ''} onChange={e => set({ company: e.target.value })} />
        <Input label="Email" value={c.email} onChange={e => set({ email: e.target.value })} />
        <Input label="Phone" value={c.phone || ''} onChange={e => set({ phone: e.target.value })} />
        <Input label="City" value={c.city || ''} onChange={e => set({ city: e.target.value })} />
        <Input label="Country" value={c.country || ''} onChange={e => set({ country: e.target.value })} />
        <Input label="Tax ID" value={c.taxId || ''} onChange={e => set({ taxId: e.target.value })} />
        <Input label="Customer Reference" value={c.reference || ''} onChange={e => set({ reference: e.target.value })} />
        <div className="col-span-2"><Textarea label="Billing Address" rows={2} value={c.billingAddress || ''} onChange={e => set({ billingAddress: e.target.value })} /></div>
        <div className="col-span-2"><Textarea label="Notes" rows={2} value={c.notes || ''} onChange={e => set({ notes: e.target.value })} /></div>
      </div>
    </Modal>
  )
}