import React, { useState } from 'react'
import { Product } from '../types'
import { moneyToInput, parseMoney } from '../lib/utils'
import { Button, Input, Modal, Select } from './ui'

export function ProductFormModal({
  product,
  categories,
  onClose,
  onSave,
}: {
  product: Product
  categories: string[]
  onClose: () => void
  onSave: (product: Product) => void
}) {
  const [value, setValue] = useState(product)
  const categoryOptions = Array.from(new Set(['Uncategorized', ...categories, value.category || 'Uncategorized']))
  const set = (patch: Partial<Product>) => setValue(current => ({ ...current, ...patch }))

  return (
    <Modal
      open
      onClose={onClose}
      title={product.name ? 'Edit Product or Service' : 'New Product or Service'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => onSave(value)}>Save</Button></>}
    >
      <div className="grid grid-cols-2 gap-3">
        <Input label="Name" value={value.name} onChange={event => set({ name: event.target.value })} />
        <Input label="SKU / Code" value={value.sku || ''} onChange={event => set({ sku: event.target.value })} />
        <Select label="Category" value={value.category || 'Uncategorized'} onChange={event => set({ category: event.target.value })}>
          {categoryOptions.map(category => <option key={category} value={category}>{category}</option>)}
        </Select>
        <Input label="Unit Price" type="number" step="0.01" value={moneyToInput(value.unitPrice)} onChange={event => set({ unitPrice: parseMoney(event.target.value) })} />
        <Input label="Unit" value={value.unit} onChange={event => set({ unit: event.target.value })} />
        <Input label="Tax Rate %" type="number" step="0.01" value={value.taxRate} onChange={event => set({ taxRate: parseFloat(event.target.value) || 0 })} />
        <Select label="Status" value={value.active ? 'active' : 'archived'} onChange={event => set({ active: event.target.value === 'active' })}>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </Select>
        <label className="col-span-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Description
          <textarea
            rows={3}
            value={value.description || ''}
            onChange={event => set({ description: event.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
      </div>
    </Modal>
  )
}
