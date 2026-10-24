import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { AppData, Business, Customer, Invoice, Product, AppSettings } from '../types'
import { loadData, saveData, seedData } from '../lib/storage'
import { formatInvoiceNumber, uid } from '../lib/utils'

interface Ctx {
  data: AppData
  business: Business
  customers: Customer[]
  products: Product[]
  categories: string[]
  invoices: Invoice[]
  settings: AppSettings
  updateBusiness: (b: Business) => void
  updateSettings: (s: AppSettings) => void
  replaceAllData: (data: AppData) => void
  saveInvoice: (inv: Invoice) => void
  deleteInvoice: (id: string) => void
  saveCustomer: (c: Customer) => void
  deleteCustomer: (id: string) => void
  saveProduct: (p: Product) => void
  deleteProduct: (id: string) => void
  saveCategories: (categories: string[], renamed?: Record<string, string>) => void
  moveProduct: (id: string, category: string, beforeId?: string) => void
  peekNextInvoiceNumber: () => string
  consumeNextInvoiceNumber: () => string
  resetAll: () => Promise<void>
}

const AppCtx = createContext<Ctx>(null!)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData())

  useEffect(() => { saveData(data) }, [data])

  const value = useMemo<Ctx>(() => ({
    data,
    business: data.business,
    customers: data.customers,
    products: data.products,
    categories: data.categories || [],
    invoices: data.invoices,
    settings: data.settings,
    updateBusiness: (b) => setData(d => ({
      ...d,
      business: b,
      invoices: d.invoices.map(invoice => ({ ...invoice, businessSnapshot: b })),
    })),
    updateSettings: (s) => setData(d => ({ ...d, settings: s })),
    replaceAllData: (next) => setData(next),
    saveInvoice: (inv) => setData(d => {
      const exists = d.invoices.some(i => i.id === inv.id)
      const invoices = exists
        ? d.invoices.map(i => i.id === inv.id ? inv : i)
        : [...d.invoices, inv]
      return { ...d, invoices }
    }),
    deleteInvoice: (id) => setData(d => ({ ...d, invoices: d.invoices.filter(i => i.id !== id) })),
    saveCustomer: (c) => setData(d => {
      const exists = d.customers.some(x => x.id === c.id)
      return {
        ...d,
        customers: exists ? d.customers.map(x => x.id === c.id ? c : x) : [...d.customers, c],
      }
    }),
    deleteCustomer: (id) => setData(d => ({ ...d, customers: d.customers.filter(c => c.id !== id) })),
    saveProduct: (p) => setData(d => {
      const exists = d.products.some(x => x.id === p.id)
      return {
        ...d,
        products: exists ? d.products.map(x => x.id === p.id ? p : x) : [...d.products, p],
      }
    }),
    deleteProduct: (id) => setData(d => ({ ...d, products: d.products.filter(p => p.id !== id) })),
    saveCategories: (categories, renamed = {}) => setData(d => {
      const nextCategories = Array.from(new Set(categories.map(category => category.trim()).filter(Boolean)))
      const validCategories = new Set(nextCategories)
      const fallback = nextCategories[0] || 'Uncategorized'
      return {
        ...d,
        categories: nextCategories,
        products: d.products.map(product => ({
          ...product,
          category: renamed[product.category || ''] || (validCategories.has(product.category || '') ? product.category : fallback),
        })),
        invoices: d.invoices.map(invoice => ({
          ...invoice,
          items: invoice.items.map(item => item.category
            ? { ...item, category: renamed[item.category] || (validCategories.has(item.category) ? item.category : fallback) }
            : item),
        })),
      }
    }),
    moveProduct: (id, category, beforeId) => setData(d => {
      const moving = d.products.find(product => product.id === id)
      if (!moving) return d
      const remaining = d.products.filter(product => product.id !== id)
      const updated = { ...moving, category }
      const targetIndex = beforeId ? remaining.findIndex(product => product.id === beforeId) : -1
      remaining.splice(targetIndex < 0 ? remaining.length : targetIndex, 0, updated)
      return { ...d, products: remaining }
    }),
    peekNextInvoiceNumber: () => formatInvoiceNumber(data.settings.invoicePrefix, data.settings.invoiceSequence, data.settings.invoiceYearFormat),
    consumeNextInvoiceNumber: () => {
      const num = formatInvoiceNumber(data.settings.invoicePrefix, data.settings.invoiceSequence, data.settings.invoiceYearFormat)
      setData(d => ({ ...d, settings: { ...d.settings, invoiceSequence: d.settings.invoiceSequence + 1 } }))
      return num
    },
    resetAll: async () => {
      const defaults = seedData()
      localStorage.clear()
      sessionStorage.clear()
      if ('caches' in window) {
        const cacheNames = await window.caches.keys()
        await Promise.all(cacheNames.map(name => window.caches.delete(name)))
      }
      saveData({ ...defaults, customers: [], products: [], categories: [], invoices: [] })
      window.location.replace('/')
    },
  }), [data])

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}

export const useApp = () => useContext(AppCtx)

export function newBlankInvoice(
  business: Business,
  customer: Customer | undefined,
  settings: AppSettings,
  number: string
): Invoice {
  const today = new Date().toISOString().slice(0, 10)
  const due = new Date(); due.setDate(due.getDate() + settings.defaultPaymentTermsDays)
  const blankCustomer: Customer = customer || {
    id: '', name: '', email: '', currency: settings.defaultCurrency, createdAt: new Date().toISOString(),
  }
  return {
    id: uid(),
    number,
    documentType: 'invoice',
    status: 'draft',
    issueDate: today,
    dueDate: due.toISOString().slice(0, 10),
    currency: settings.defaultCurrency,
    customerId: customer?.id,
    customerSnapshot: blankCustomer,
    businessSnapshot: business,
    items: [{
      id: uid(), name: '', description: '', qty: 1, unit: 'unit', unitPrice: 0,
      discountType: 'none', discountValue: 0, taxMode: settings.defaultTaxMode, taxRate: settings.defaultTaxRate,
    }],
    invoiceDiscountType: 'none',
    invoiceDiscountValue: 0,
    additionalCharges: [],
    notes: settings.defaultNotes,
    terms: settings.defaultTerms,
    template: settings.defaultTemplate,
    accentColor: settings.defaultAccent,
    fontFamily: 'sans',
    payments: [],
    events: [{ id: uid(), timestamp: new Date().toISOString(), type: 'created', description: 'Invoice created' }],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}