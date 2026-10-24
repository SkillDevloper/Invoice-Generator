import { AppData, Business, Customer, Invoice, Product, LineItem, AppSettings } from '../types'
import { todayISO, addDays, uid } from './utils'

const KEY = 'invoice_app_v1'

function defaultBusiness(): Business {
  return {
    id: uid(),
    name: 'Your Business Name',
    contactPerson: '',
    email: 'hello@yourbusiness.com',
    phone: '+92 300 0000000',
    website: 'www.yourbusiness.com',
    address: '123 Business Street',
    city: 'Karachi',
    state: 'Sindh',
    postalCode: '74000',
    country: 'Pakistan',
    ntn: '',
    strn: '',
    bankName: 'Meezan Bank',
    accountTitle: 'Your Business Name',
    accountNumber: 'PK00MEZN0000000000000000',
    paymentInstructions: 'Please pay via bank transfer and share the receipt.',
    defaultCurrency: 'PKR',
    defaultTerms: 'Payment due within 15 days. Late payments may incur additional charges. Goods once sold are not returnable unless defective.',
  }
}

function defaultSettings(): AppSettings {
  return {
    invoicePrefix: 'INV',
    invoiceSequence: 1,
    invoiceYearFormat: 'full',
    defaultTemplate: 'classic',
    defaultAccent: '#4f46e5',
    defaultCurrency: 'PKR',
    defaultTerms: 'Payment due within 15 days. Late payments may incur additional charges.',
    defaultNotes: 'Thank you for your business!',
    defaultTaxRate: 17,
    defaultTaxMode: 'exclusive',
    defaultPaymentTermsDays: 15,
  }
}

function defaultCustomers(): Customer[] {
  return [
    {
      id: uid(), name: 'Acme Corporation', company: 'Acme Corporation',
      email: 'accounts@acme.com', phone: '+92 21 111 2222',
      billingAddress: '1 Corporate Ave', city: 'Karachi', country: 'Pakistan',
      currency: 'PKR', createdAt: new Date().toISOString(),
    },
    {
      id: uid(), name: 'TechFlow Solutions', company: 'TechFlow Solutions Pvt Ltd',
      email: 'billing@techflow.io', phone: '+92 42 111 3333',
      billingAddress: '12 Software Park', city: 'Lahore', country: 'Pakistan',
      currency: 'PKR', createdAt: new Date().toISOString(),
    },
    {
      id: uid(), name: 'Global Traders', company: 'Global Traders LLC',
      email: 'info@globaltraders.com', phone: '+971 4 555 6666',
      billingAddress: 'Office 501, Business Bay', city: 'Dubai', country: 'UAE',
      currency: 'PKR', createdAt: new Date().toISOString(),
    },
  ]
}

function defaultProducts(): Product[] {
  return [
    { id: uid(), name: 'Consulting Services', category: 'Services', sku: 'CON-001', description: 'Professional consulting hours', unitPrice: 1500000, unit: 'hour', taxRate: 17, active: true },
    { id: uid(), name: 'Web Development', category: 'Services', sku: 'WEB-001', description: 'Custom website development', unitPrice: 5000000, unit: 'project', taxRate: 17, active: true },
    { id: uid(), name: 'Annual Maintenance', category: 'Services', sku: 'MNT-001', description: 'Annual support & maintenance', unitPrice: 2400000, unit: 'year', taxRate: 17, active: true },
  ]
}

function mkItem(name: string, qty: number, unitPrice: number, taxRate = 17): LineItem {
  return {
    id: uid(), name, description: '', qty, unit: 'unit', unitPrice,
    discountType: 'none', discountValue: 0, taxMode: 'exclusive', taxRate,
  }
}

function defaultInvoices(biz: Business, custs: Customer[], products: Product[], settings: AppSettings): Invoice[] {
  const mk = (
    seq: number, cust: Customer, items: LineItem[], daysAgo: number,
    status: Invoice['status'], payments: Invoice['payments'] = []
  ): Invoice => {
    const issue = addDays(todayISO(), -daysAgo)
    const due = addDays(issue, settings.defaultPaymentTermsDays)
    return {
      id: uid(),
      number: `INV-${new Date(issue).getFullYear()}-${String(seq).padStart(4, '0')}`,
      documentType: 'invoice',
      status,
      issueDate: issue,
      dueDate: due,
      currency: settings.defaultCurrency,
      customerId: cust.id,
      customerSnapshot: cust,
      businessSnapshot: biz,
      items,
      invoiceDiscountType: 'none',
      invoiceDiscountValue: 0,
      additionalCharges: [],
      notes: settings.defaultNotes,
      terms: settings.defaultTerms,
      template: settings.defaultTemplate,
      accentColor: settings.defaultAccent,
      fontFamily: 'sans',
      payments,
      events: [
        { id: uid(), timestamp: new Date().toISOString(), type: 'created', description: 'Invoice created' },
      ],
      createdAt: issue,
      updatedAt: issue,
      unpaidAt: status !== 'draft' ? issue : undefined,
    }
  }

  return [
    mk(1, custs[0], [mkItem('Consulting Services', 10, products[0].unitPrice)], 40, 'paid', [
      { id: uid(), date: addDays(todayISO(), -30), amount: 17550000, method: 'Bank Transfer', reference: 'TXN-001' },
    ]),
    mk(2, custs[1], [mkItem('Web Development', 1, products[1].unitPrice)], 15, 'partial', [
      { id: uid(), date: addDays(todayISO(), -5), amount: 2000000, method: 'Bank Transfer' },
    ]),
    mk(3, custs[2], [mkItem('Annual Maintenance', 1, products[2].unitPrice)], 5, 'unpaid'),
    mk(4, custs[0], [mkItem('Consulting Services', 5, products[0].unitPrice)], 60, 'overdue'),
  ]
}

export function seedData(): AppData {
  const business = defaultBusiness()
  const settings = defaultSettings()
  const customers = defaultCustomers()
  const products = defaultProducts()
  const invoices = defaultInvoices(business, customers, products, settings)
  return { business, customers, products, categories: ['Services'], invoices, settings }
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      const seeded = seedData()
      saveData(seeded)
      return seeded
    }
    const parsed = JSON.parse(raw) as AppData
    // sanity fallback
    if (!parsed.business || !parsed.settings) throw new Error('bad shape')
    return {
      ...parsed,
      categories: Array.isArray(parsed.categories)
        ? parsed.categories
        : Array.from(new Set((parsed.products || []).map(product => product.category).filter((category): category is string => Boolean(category)))),
      products: (parsed.products || []).map(product => ({
        ...product,
        category: product.category || 'Uncategorized',
      })),
    }
  } catch {
    const seeded = seedData()
    saveData(seeded)
    return seeded
  }
}

export function saveData(data: AppData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch (e) {
    console.error('save failed', e)
  }
}

export function clearData() {
  localStorage.removeItem(KEY)
}