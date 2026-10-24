export type InvoiceStatus =
  | "draft"
  | "unpaid"
  | "partial"
  | "paid"
  | "overdue"
  | "cancelled";
export type DocumentType = "invoice" | "quote" | "proforma";
export type TaxMode = "exclusive" | "inclusive" | "exempt";
export type DiscountType = "none" | "percent" | "fixed";

export interface Business {
  id: string;
  name: string;
  logo?: string;
  signature?: string;
  banner?: string;
  contactPerson?: string;
  email: string;
  phone: string;
  website?: string;
  address: string;
  city: string;
  state?: string;
  postalCode?: string;
  country: string;
  ntn?: string;
  strn?: string;
  bankName?: string;
  accountTitle?: string;
  accountNumber?: string;
  paymentInstructions?: string;
  defaultCurrency: string;
  defaultTerms: string;
}

export interface Customer {
  id: string;
  name: string;
  company?: string;
  email: string;
  phone?: string;
  billingAddress?: string;
  shippingAddress?: string;
  city?: string;
  country?: string;
  taxId?: string;
  reference?: string;
  notes?: string;
  currency: string;
  paymentTerms?: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  category?: string;
  sku?: string;
  description?: string;
  unitPrice: number; // minor units
  unit: string;
  taxRate: number;
  active: boolean;
}

export interface LineItem {
  id: string;
  productId?: string;
  category?: string;
  name: string;
  description?: string;
  code?: string;
  qty: number;
  unit: string;
  unitPrice: number; // minor units
  discountType: DiscountType;
  discountValue: number;
  taxMode: TaxMode;
  taxRate: number;
}

export interface AdditionalCharge {
  id: string;
  label: string;
  amount: number; // minor units
}

export interface Payment {
  id: string;
  date: string;
  amount: number;
  method: string;
  reference?: string;
  notes?: string;
}

export interface InvoiceEvent {
  id: string;
  timestamp: string;
  type: string;
  description: string;
}

export interface Invoice {
  id: string;
  number: string;
  documentType: DocumentType;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  currency: string;
  reference?: string;
  project?: string;
  paymentTerms?: string;
  paymentMethod?: string;
  customerId?: string;
  customerSnapshot: Customer;
  businessSnapshot: Business;
  items: LineItem[];
  invoiceDiscountType: DiscountType;
  invoiceDiscountValue: number;
  invoiceDiscountReason?: string;
  additionalCharges: AdditionalCharge[];
  notes?: string;
  terms?: string;
  template: string;
  accentColor: string;
  fontFamily: string;
  payments: Payment[];
  events: InvoiceEvent[];
  createdAt: string;
  updatedAt: string;
  unpaidAt?: string;
}

export interface AppSettings {
  invoicePrefix: string;
  invoiceSequence: number;
  invoiceYearFormat: "full" | "short";
  defaultTemplate: string;
  defaultAccent: string;
  defaultCurrency: string;
  defaultTerms: string;
  defaultNotes: string;
  defaultTaxRate: number;
  defaultTaxMode: TaxMode;
  defaultPaymentTermsDays: number;
}

export interface AppData {
  business: Business;
  customers: Customer[];
  products: Product[];
  categories: string[];
  invoices: Invoice[];
  settings: AppSettings;
}
