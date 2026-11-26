# Invoice Generator

A browser-based invoice management application built with React, TypeScript, Vite, and Tailwind CSS. It supports customer and product records, invoice editing, seven invoice templates, dark mode, local JSON backups, PDF export, and browser printing.

The app is local-first: its business data is stored in the current browser's `localStorage`. There is no backend, account system, or cloud synchronization.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Requirements](#requirements)
- [Getting Started](#getting-started)
- [Available Commands](#available-commands)
- [Pages and Routes](#pages-and-routes)
- [Invoice Workflow](#invoice-workflow)
- [Templates](#templates)
- [Calculations and Currency](#calculations-and-currency)
- [PDF Export and Printing](#pdf-export-and-printing)
- [Business Branding](#business-branding)
- [Data, Backups, and Reset](#data-backups-and-reset)
- [Dark Mode](#dark-mode)
- [Project Structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)

## Features

- Dashboard with invoice totals, status counts, charts, recent invoices, and top customers.
- Create, edit, duplicate, search, filter, export, and view invoices.
- Record payments and review payment history and invoice activity.
- Manage customers and products/services.
- Import and export customer and invoice CSV files from their list pages.
- Add invoice items from the product catalog.
- Apply per-item taxes and discounts, invoice-level discounts, and additional charges.
- Track draft, unpaid, partially paid, paid, overdue, and cancelled invoices.
- Switch among seven invoice designs, including a reference-style FYP Project template.
- Download invoices as PDFs or print them on A4 paper.
- Customize business information, logo, signature, banner, invoice numbering, currency, tax defaults, and terms.
- Export and import a complete JSON data backup.
- Toggle dark mode; the preference is stored in the browser.

## Screenshots

| Dashboard | Invoices |
| :---: | :---: |
| ![Dashboard](Images/Dashboard.png) | ![Invoices](Images/Invoices.png) |

| Reports | Settings |
| :---: | :---: |
| ![Reports](Images/Reports.png) | ![Setting](Images/Setting.png) |

## Technology

- React 18 and TypeScript
- Vite 5
- Tailwind CSS 3
- React Router 6
- Recharts
- html2canvas and jsPDF
- Lucide React icons

## Requirements

- Node.js 18 or newer
- npm

## Getting Started

From the project root:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Available Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Run the TypeScript project build, then create the production bundle in `dist/`. |
| `npm run preview` | Serve the production bundle locally after building. |

## Pages and Routes

| Route | Page |
| --- | --- |
| `/` | Dashboard |
| `/invoices` | Invoice list, search, filters, and CSV import/export |
| `/invoices/new` | Create an invoice |
| `/invoices/:id` | Invoice preview, PDF/print actions, payment recording, and template selection |
| `/invoices/:id/edit` | Edit an invoice |
| `/customers` | Customer management and CSV import/export |
| `/products` | Product and service catalog |
| `/reports` | Invoice and outstanding-balance reports |
| `/settings` | Business profile, invoice defaults, backups, and reset |

## Invoice Workflow

1. Add business details and optional branding under **Settings**.
2. Add customers and products/services, or create them while editing an invoice.
3. Select **New Invoice**, choose a customer, and add invoice items.
4. Choose one of the seven templates. The editor preview updates as invoice fields change.
5. Save a draft or mark the invoice unpaid. Open an invoice to change its template, record payments, download a PDF, or print it.

The invoice editor's template selection is saved with the invoice when the invoice is saved. The invoice detail page has a template selector that saves the selection immediately.

## CSV Import and Export

Use **Export CSV** or **Import CSV** on the Invoices and Customers pages. Imports append records; rows with missing required names/numbers or duplicate customer identities/invoice numbers are skipped and summarized on screen. Importing a CSV does not replace the rest of the app data.

- Customer CSV imports accept a `Name` column and map other recognized columns such as company, email, phone, addresses, tax ID, reference, notes, currency, and payment terms. Older customer exports with only name, company, email, phone, city, and country are supported.
- New invoice CSV exports include invoice/customer fields and JSON columns for the customer snapshot, line items, additional charges, and payments. Reimporting those files restores detailed invoice records.
- Older invoice CSV exports that contain only totals are also accepted. Because they lack line-item details, imported rows become a single summary line; subtotal, tax, total, and paid amounts are used to reconstruct the invoice totals as closely as possible.
- Existing invoice numbers and duplicate customer identities are not imported again. A missing customer referenced by an invoice CSV is created from the available customer data.
- For a complete application restore, use **Settings → Data Management → Import Backup** with a JSON backup instead of list-level CSV imports.

## Templates

The invoice editor and Settings provide these templates:

1. Classic
2. Modern
3. Minimal
4. Professional
5. Elegant
6. Corporate
7. FYP Project

The FYP Project template uses the branding images in `public/` for its top and bottom banners. It displays the status stamp that corresponds to the calculated invoice status. Other templates use the shared logo and signature assets as fallbacks; business-specific logo/signature uploads override those defaults.

## Calculations and Currency

Amounts are stored in minor currency units (for example, paisa or cents). The calculation utilities handle line totals, tax modes, item discounts, invoice discounts, additional charges, payments, and outstanding balances.

- Exclusive tax is added to the taxable amount.
- Inclusive tax is included in the line amount and separated for reporting.
- Exempt items do not add tax.
- Percentage and fixed discounts are supported for items and invoices.
- Whole amounts display without trailing decimals, such as `Rs. 24,000`; amounts with cents/paisa retain two decimal places.

Invoice status is derived from the saved status, due date, payments, and calculated balance. A legacy `sent` status is presented as **Unpaid**.

## PDF Export and Printing

- PDF export captures the invoice preview DOM with html2canvas and creates an A4 portrait PDF with jsPDF.
- PDF pages are sliced from the rendered document so content can flow to additional pages when necessary.
- Browser printing uses the print stylesheet in `src/index.css`, with A4 paper and 10 mm page margins.
- Navigation, editor controls, and other elements marked `no-print` are hidden during browser printing.
- The invoice paper has a fixed A4 proportion and can be scrolled horizontally in narrow preview areas.

For best results, use image files smaller than 2 MB, check long descriptions and terms in the preview, and enable background graphics in the browser print dialog if accent-colored areas are not printed.

## Business Branding

Business branding is configured on the **Settings** page:

- Logo, signature, and banner image uploads accept image files up to 2 MB.
- Uploaded files are stored as data URLs in the local business record.
- The public directory contains default assets:

```text
public/
  banner_bottom.jpg
  banner_top.jpg
  logo.png
  overdue_stemp.png
  Paid_stemp.png
  signature.png
  unpaid_stemp.png
```

The app can use uploaded logo/signature values in place of the shared default logo and signature. FYP Project uses the public top and bottom banner assets.

## Data, Backups, and Reset

- The current application data is stored under the `invoice_app_v1` key in `localStorage`.
- A first launch without saved data creates sample customers, products, and invoices.
- **Settings → Data Management → Export Backup** downloads the complete application data as JSON.
- **Import Backup** validates the basic data shape, asks for confirmation, and replaces current data with the selected backup.
- **Reset All Data** clears local and session storage and available CacheStorage, then writes a clean default business/settings record with empty invoice, customer, and product lists.
- Data is scoped to the current browser and origin. Clearing browser site data or using a different browser/profile removes or hides that browser's records.

Keep exported backup files somewhere safe. Importing a backup replaces the current records.

## Dark Mode

Use the sun/moon control in the application header to switch themes. The selected theme is stored in `localStorage` under `theme`. If no preference has been saved, the application follows the operating system's color-scheme preference.

Invoice paper remains white for preview, PDF, and print readability.

## Project Structure

```text
.
├── public/                 Static branding and status images
├── src/
│   ├── components/         Shared layout, UI controls, and invoice templates
│   ├── context/            Application data context and invoice creation
│   ├── lib/                Storage, calculations, formatting, PDF, and print helpers
│   ├── pages/              Dashboard and application pages
│   ├── App.tsx             Route definitions
│   ├── index.css           Tailwind entry point and print styles
│   ├── main.tsx            React application entry point
│   └── types.ts            Application data types
├── index.html              HTML shell and initial theme setup
├── package.json            Dependencies and npm scripts
├── postcss.config.js       PostCSS configuration
├── tailwind.config.js      Tailwind content and dark-mode configuration
├── tsconfig.json           TypeScript project configuration
└── vite.config.ts          Vite configuration
```

`Backup/` is a separate archived copy and is not the active Vite source tree. Run commands from the repository root, not inside `Backup/`.

## Troubleshooting

**The app starts with demo data**  
The app seeds sample data when `invoice_app_v1` is absent. Use **Reset All Data** for an empty records list with default business/settings, or import a JSON backup.

**Business updates do not appear in an invoice**  
Save the Business Profile with **Save All**. Saved business profile changes propagate to existing invoice business snapshots.

**An image does not appear**  
Use a supported image file under 2 MB and confirm it is saved in Settings. Public defaults must be located in the `public/` folder with the filenames shown above.

**A PDF or printout has unexpected pagination**  
Check the invoice preview for long content and confirm the print dialog is set to A4 portrait. Browser printing and PDF capture are separate output paths and may paginate differently for unusually long invoices.

**The theme does not match the operating system**  
A saved `theme` preference takes priority. Resetting app data clears that preference; otherwise use the header toggle to choose a theme explicitly.

## Limitations

- There is no server-side database, authentication, multi-user support, or automatic cloud backup.
- Records and uploaded business images remain in the current browser's local storage.
- Browser printing depends on the browser's print engine and print-dialog options.
- The app has build scripts but no automated test script configured in `package.json`.