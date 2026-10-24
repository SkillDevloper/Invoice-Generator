import React, { useMemo, useState } from 'react'
import { FolderTree, GripVertical, Plus, Search } from 'lucide-react'
import { CategoryManagerModal } from '../components/CategoryManagerModal'
import { ProductFormModal } from '../components/ProductFormModal'
import { useApp } from '../context/AppContext'
import { Product } from '../types'
import { fmtMoney, uid } from '../lib/utils'
import { Button, Card, ConfirmDialog, EmptyState } from '../components/ui'

export default function Products() {
  const { products, categories, saveProduct, deleteProduct, saveCategories, moveProduct } = useApp()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const [delId, setDelId] = useState<string | null>(null)
  const [manageCategories, setManageCategories] = useState(false)
  const [draggedId, setDraggedId] = useState<string | null>(null)

  const categoryNames = useMemo(
    () => Array.from(new Set([...categories, ...products.map(product => product.category || 'Uncategorized')])),
    [categories, products],
  )
  const filteredByCategory = useMemo(() => {
    const search = q.toLowerCase()
    return categoryNames.map(category => ({
      category,
      products: products.filter(product =>
        (product.category || 'Uncategorized') === category &&
        (product.name.toLowerCase().includes(search) || (product.sku || '').toLowerCase().includes(search)),
      ),
    }))
  }, [categoryNames, products, q])

  const createNew = () => setEditing({
    id: uid(), name: '', category: categoryNames[0] || 'Uncategorized',
    unitPrice: 0, unit: 'unit', taxRate: 17, active: true,
  })

  const dropOnCategory = (event: React.DragEvent, category: string) => {
    event.preventDefault()
    const id = draggedId || event.dataTransfer.getData('text/product-id')
    if (id) moveProduct(id, category)
    setDraggedId(null)
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Products &amp; Services</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setManageCategories(true)}><FolderTree size={16} /> Manage Categories</Button>
          <Button onClick={createNew}><Plus size={16} /> Add Product</Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={event => setQ(event.target.value)}
            placeholder="Search products or SKU…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Drag products to move them between categories or reorder within a category.</p>
      </Card>

      {filteredByCategory.every(group => group.products.length === 0) ? (
        <Card><EmptyState title="No products found" action={<Button onClick={createNew}><Plus size={16} /> Add Product</Button>} /></Card>
      ) : filteredByCategory.map(({ category, products: group }) => (
        <Card
          key={category}
          className="overflow-hidden"
          onDragOver={event => event.preventDefault()}
          onDrop={event => dropOnCategory(event, category)}
        >
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">{category}<span className="ml-2 text-xs font-normal text-slate-500">{group.length}</span></h2>
            <Button size="sm" variant="ghost" onClick={() => setEditing({ id: uid(), name: '', category, unitPrice: 0, unit: 'unit', taxRate: 0, active: true })}><Plus size={14} /> Add here</Button>
          </div>
          {group.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="w-10 px-3 py-2" aria-label="Reorder" />
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">SKU</th>
                  <th className="px-3 py-2 text-right font-medium">Price</th>
                  <th className="px-3 py-2 font-medium">Unit</th>
                  <th className="px-3 py-2 text-right font-medium">Tax</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Actions</th>
                </tr></thead>
                <tbody>
                  {group.map(product => (
                    <tr
                      key={product.id}
                      draggable
                      onDragStart={event => {
                        setDraggedId(product.id)
                        event.dataTransfer.setData('text/product-id', product.id)
                        event.dataTransfer.effectAllowed = 'move'
                      }}
                      onDragEnd={() => setDraggedId(null)}
                      onDragOver={event => event.preventDefault()}
                      onDrop={event => {
                        event.preventDefault()
                        event.stopPropagation()
                        const id = draggedId || event.dataTransfer.getData('text/product-id')
                        if (id && id !== product.id) moveProduct(id, category, product.id)
                        setDraggedId(null)
                      }}
                      className={`border-b border-slate-100 text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-700/50 ${draggedId === product.id ? 'opacity-40' : ''}`}
                    >
                      <td className="px-3 py-2 text-slate-400"><GripVertical size={16} /></td>
                      <td className="px-3 py-2 font-medium">{product.name}</td>
                      <td className="px-3 py-2 font-mono text-xs">{product.sku || '—'}</td>
                      <td className="px-3 py-2 text-right">{fmtMoney(product.unitPrice)}</td>
                      <td className="px-3 py-2">{product.unit}</td>
                      <td className="px-3 py-2 text-right">{product.taxRate}%</td>
                      <td className="px-3 py-2">{product.active ? <span className="text-emerald-600">Active</span> : <span className="text-slate-400">Archived</span>}</td>
                      <td className="px-3 py-2">
                        <div className="flex gap-2">
                          <button onClick={() => setEditing(product)} className="text-xs text-indigo-600 hover:underline">Edit</button>
                          <button onClick={() => setDelId(product.id)} className="text-xs text-red-600 hover:underline">Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-center text-sm text-slate-500">Drop products here or add one to this category.</div>
          )}
        </Card>
      ))}

      {editing && <ProductFormModal product={editing} categories={categoryNames} onClose={() => setEditing(null)} onSave={product => { saveProduct(product); setEditing(null) }} />}
      {manageCategories && <CategoryManagerModal categories={categoryNames} onClose={() => setManageCategories(false)} onSave={(next, renamed) => { saveCategories(next, renamed); setManageCategories(false) }} />}
      <ConfirmDialog open={!!delId} onClose={() => setDelId(null)} onConfirm={() => { if (delId) deleteProduct(delId); setDelId(null) }} title="Delete product" message="Archiving is safer than deleting — existing invoices keep their snapshot data." />
    </div>
  )
}
