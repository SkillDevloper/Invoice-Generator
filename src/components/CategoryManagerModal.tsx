import React, { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button, Input, Modal } from './ui'

interface CategoryEntry {
  id: string
  original: string | null
  name: string
}

export function CategoryManagerModal({
  categories,
  onClose,
  onSave,
}: {
  categories: string[]
  onClose: () => void
  onSave: (categories: string[], renamed: Record<string, string>) => void
}) {
  const [values, setValues] = useState<CategoryEntry[]>(() =>
    categories.map((name, index) => ({ id: `category-${index}`, original: name, name })),
  )
  const [newCategory, setNewCategory] = useState('')
  const [error, setError] = useState('')

  const save = () => {
    const normalized = values.map(category => category.name.trim()).filter(Boolean)
    if (newCategory.trim()) normalized.push(newCategory.trim())
    const unique = Array.from(new Set(normalized))
    if (unique.length === 0) {
      setError('Keep at least one category.')
      return
    }
    if (unique.length !== normalized.length) {
      setError('Category names must be unique.')
      return
    }
    const renamed = Object.fromEntries(values
      .filter(category => category.original && category.name.trim() && category.original !== category.name.trim())
      .map(category => [category.original as string, category.name.trim()]))
    onSave(unique, renamed)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Manage Categories"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save Categories</Button></>}
    >
      <div className="space-y-3">
        {values.map((category, index) => (
          <div key={category.id} className="flex items-center gap-2">
            <Input
              aria-label={`Category ${index + 1}`}
              value={category.name}
              onChange={event => setValues(current => current.map((value, i) => i === index ? { ...value, name: event.target.value } : value))}
            />
            <Button
              variant="ghost"
              aria-label={`Remove ${category.name} category`}
              onClick={() => setValues(current => current.filter((_, i) => i !== index))}
            >
              <Trash2 size={16} />
            </Button>
          </div>
        ))}
        <div className="flex gap-2">
          <Input
            label="Add category"
            value={newCategory}
            onChange={event => setNewCategory(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') {
                event.preventDefault()
                if (newCategory.trim()) {
                  setValues(current => [...current, { id: `new-${Date.now()}`, original: null, name: newCategory.trim() }])
                  setNewCategory('')
                }
              }
            }}
          />
          <Button
            className="self-end"
            variant="secondary"
            aria-label="Add category"
            onClick={() => {
              if (newCategory.trim()) {
                setValues(current => [...current, { id: `new-${Date.now()}`, original: null, name: newCategory.trim() }])
                setNewCategory('')
              }
            }}
          >
            <Plus size={16} />
          </Button>
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  )
}
