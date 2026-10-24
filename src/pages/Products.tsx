import React, { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Product } from '../types'
import { fmtMoney, moneyToInput, parseMoney, uid } from '../lib/utils'
import { Button, Card, ConfirmDialog, EmptyState, Input, Modal, Select } from '../components/ui'

export default function Products() {
  const { products, saveProduct, deleteProduct } = useApp()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const [delId, setDelId] = useState<string | null>(null)

  const filtered = useMemo(() => products.filter(p =>
    p.name.toLowerCase().includes(q.toLowerCase()) || (p.sku || '').toLowerCase().includes(q.toLowerCase())
  ), [products, q])

  const createNew = () => setEditing({
    id: uid(), name: '', unitPrice: 0, unit: 'unit', taxRate: 17, active: true,
  })

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Products &amp; Services</h1>
        <Button onClick={createNew}><Plus size={16} /> Add Product</Button>
      </div>

      <Card className="p-4">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search products or SKU…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? <EmptyState title="No products found" action={<Button onClick={createNew}><Plus size={16} /> Add Product</Button>} /> : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
              <th className="py-2.5 px-4 font-medium">Name</th>
              <th className="py-2.5 px-4 font-medium">SKU</th>
              <th className="py-2.5 px-4 font-medium text-right">Price</th>
              <th className="py-2.5 px-4 font-medium">Unit</th>
              <th className="py-2.5 px-4 font-medium text-right">Tax</th>
              <th className="py-2.5 px-4 font-medium">Status</th>
              <th className="py-2.5 px-4 font-medium">Actions</th>
            </tr></thead>
            <tbody>
              {filtered.map(p => (
                <tr key={p.id} className="text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50">
                  <td className="py-2.5 px-4 font-medium">{p.name}</td>
                  <td className="py-2.5 px-4 font-mono text-xs">{p.sku || '—'}</td>
                  <td className="py-2.5 px-4 text-right">{fmtMoney(p.unitPrice)}</td>
                  <td className="py-2.5 px-4">{p.unit}</td>
                  <td className="py-2.5 px-4 text-right">{p.taxRate}%</td>
                  <td className="py-2.5 px-4">{p.active ? <span className="text-emerald-600">Active</span> : <span className="text-slate-400 dark:text-slate-500">Archived</span>}</td>
                  <td className="py-2.5 px-4 flex gap-2">
                    <button onClick={() => setEditing(p)} className="text-indigo-600 hover:underline text-xs">Edit</button>
                    <button onClick={() => setDelId(p.id)} className="text-red-600 hover:underline text-xs">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {editing && <ProductModal product={editing} onClose={() => setEditing(null)} onSave={p => { saveProduct(p); setEditing(null) }} />}
      <ConfirmDialog open={!!delId} onClose={() => setDelId(null)} onConfirm={() => delId && deleteProduct(delId)} title="Delete product" message="Archiving is safer than deleting — existing invoices keep their snapshot data." />
    </div>
  )
}

function ProductModal({ product, onClose, onSave }: { product: Product; onClose: () => void; onSave: (p: Product) => void }) {
  const [p, setP] = useState(product)
  const set = (patch: Partial<Product>) => setP(x => ({ ...x, ...patch }))
  return (
    <Modal open onClose={onClose} title={product.name ? 'Edit Product' : 'New Product'} footer={
      <><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => onSave(p)}>Save</Button></>
    }>
      <div className="grid grid-cols-2 gap-3">
        <Input label="Name" value={p.name} onChange={e => set({ name: e.target.value })} />
        <Input label="SKU / Code" value={p.sku || ''} onChange={e => set({ sku: e.target.value })} />
        <Input label="Unit Price" type="number" step="0.01" value={moneyToInput(p.unitPrice)} onChange={e => set({ unitPrice: parseMoney(e.target.value) })} />
        <Input label="Unit" value={p.unit} onChange={e => set({ unit: e.target.value })} />
        <Input label="Tax Rate %" type="number" step="0.01" value={p.taxRate} onChange={e => set({ taxRate: parseFloat(e.target.value) || 0 })} />
        <Select label="Status" value={p.active ? 'active' : 'archived'} onChange={e => set({ active: e.target.value === 'active' })}>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </Select>
        <div className="col-span-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Description</label>
          <textarea rows={3} value={p.description || ''} onChange={e => set({ description: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500" />
        </div>
      </div>
    </Modal>
  )
}