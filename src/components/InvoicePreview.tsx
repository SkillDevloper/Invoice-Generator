import React from "react";
import { Invoice } from "../types";
import {
  calcInvoice,
  calcLine,
  computeStatus,
  fmtDate,
  fmtMoney,
} from "../lib/utils";

interface Common {
  invoice: Invoice;
  accent: string;
}

function useDocMeta(invoice: Invoice) {
  const t = calcInvoice(invoice);
  return { t, biz: invoice.businessSnapshot, cust: invoice.customerSnapshot };
}

function displayStatus(invoice: Invoice) {
  const status = computeStatus(invoice);
  return status;
}

/* ---------------- Shared bits ---------------- */
type TableVariant = "plain" | "tinted" | "zebra";

function accentTint(accent: string) {
  return /^#[0-9a-f]{6}$/i.test(accent)
    ? `${accent}18`
    : "rgba(79, 70, 229, 0.09)";
}

function ItemsTable({
  invoice,
  accent,
  variant = "tinted",
  compact = false,
}: Common & { variant?: TableVariant; compact?: boolean }) {
  const cellPadding = compact ? "py-1.5" : "py-2.5";
  const groups = Array.from(
    invoice.items.reduce((itemsByCategory, item) => {
      const category = item.category?.trim() || "";
      const group = itemsByCategory.get(category) || [];
      group.push(item);
      itemsByCategory.set(category, group);
      return itemsByCategory;
    }, new Map<string, Invoice["items"]>()),
    ([category, items]) => ({ category, items }),
  );
  return (
    <table
      className={`w-full border-collapse ${compact ? "text-xs" : "text-sm"}`}
    >
      <thead className="break-inside-avoid">
        <tr
          style={{
            backgroundColor:
              variant === "plain" ? "transparent" : accentTint(accent),
            borderTop: `1px solid ${accent}`,
            borderBottom: `1px solid ${accent}`,
          }}
        >
          <th
            className={`text-left ${cellPadding} pr-2 font-semibold`}
            style={{ color: accent }}
          >
            Item
          </th>
          <th
            className={`text-right ${cellPadding} px-2 font-semibold whitespace-nowrap`}
            style={{ color: accent }}
          >
            Qty
          </th>
          <th
            className={`text-right ${cellPadding} px-2 font-semibold whitespace-nowrap`}
            style={{ color: accent }}
          >
            Rate
          </th>
          <th
            className={`text-right ${cellPadding} pl-2 font-semibold whitespace-nowrap`}
            style={{ color: accent }}
          >
            Amount
          </th>
        </tr>
      </thead>
      <tbody>
        {invoice.items.length === 0 ? (
          <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
            <td
              colSpan={4}
              className={`${cellPadding} text-center text-slate-500`}
            >
              No items
            </td>
          </tr>
        ) : (
          groups.flatMap(({ category, items }) => [
            ...(category
              ? [
                  <tr
                    key={`category-${category}`}
                    style={{ backgroundColor: accentTint(accent) }}
                  >
                    <th
                      colSpan={4}
                      className="px-2 py-1 text-left text-xs font-bold uppercase tracking-wide"
                      style={{ color: accent }}
                    >
                      {category}
                    </th>
                  </tr>,
                ]
              : []),
            ...items.map((item) => {
              const line = calcLine(item);
              const adjustments = [
                item.taxMode === "exempt"
                  ? "Tax exempt"
                  : item.taxRate > 0
                    ? `${item.taxMode === "inclusive" ? "Includes" : "Plus"} ${item.taxRate}% tax`
                    : "0% tax",
                item.discountType === "percent"
                  ? `-${item.discountValue}% discount`
                  : item.discountType === "fixed" && item.discountValue > 0
                    ? `-${fmtMoney(item.discountValue, invoice.currency)} discount`
                    : "",
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <tr
                  key={item.id}
                  className="align-top"
                  style={{
                    backgroundColor:
                      variant === "zebra" ? "#f8fafc" : undefined,
                    borderBottom: "1px solid #e2e8f0",
                    breakInside: "avoid",
                  }}
                >
                  <td className={`${cellPadding} pr-2 min-w-0`}>
                    <div className="font-semibold break-words">
                      {item.name || "—"}
                    </div>
                    {item.description && (
                      <div className="text-xs text-slate-600 whitespace-pre-wrap break-words">
                        {item.description}
                      </div>
                    )}
                    {item.code && (
                      <div className="text-[10px] text-slate-500 break-words">
                        Code: {item.code}
                      </div>
                    )}
                  </td>
                  <td
                    className={`${cellPadding} px-2 text-right whitespace-nowrap`}
                  >
                    {item.qty} {item.unit}
                  </td>
                  <td
                    className={`${cellPadding} px-2 text-right whitespace-nowrap`}
                  >
                    {fmtMoney(item.unitPrice, invoice.currency)}
                  </td>
                  <td
                    className={`${cellPadding} pl-2 text-right whitespace-nowrap font-medium`}
                  >
                    {fmtMoney(line.total, invoice.currency)}
                    {adjustments && (
                      <div className="text-[10px] leading-4 font-normal text-slate-500 whitespace-normal">
                        {adjustments}
                      </div>
                    )}
                  </td>
                </tr>
              );
            }),
          ])
        )}
      </tbody>
    </table>
  );
}

function TotalsBlock({
  invoice,
  accent,
  variant = "plain",
  showBankDetails = true,
}: Common & {
  variant?: "plain" | "card" | "elegant";
  showBankDetails?: boolean;
}) {
  const totals = calcInvoice(invoice);
  const discountLabel =
    invoice.invoiceDiscountType === "percent"
      ? `Discount (${invoice.invoiceDiscountValue}%${invoice.invoiceDiscountReason ? ` · ${invoice.invoiceDiscountReason}` : ""})`
      : `Discount${invoice.invoiceDiscountReason ? ` · ${invoice.invoiceDiscountReason}` : ""}`;
  return (
    <div className="flex justify-end mt-5">
      <div
        className={`w-full max-w-[320px] text-sm space-y-1 ${variant === "card" ? "rounded-lg border p-3" : ""}`}
        style={
          variant === "card"
            ? { backgroundColor: accentTint(accent), borderColor: accent }
            : undefined
        }
      >
        <Row
          label="Sub Total"
          value={fmtMoney(totals.subtotal, invoice.currency)}
        />
        {totals.taxTotal > 0 && (
          <Row
            label="Tax"
            value={fmtMoney(totals.taxTotal, invoice.currency)}
          />
        )}
        {totals.invoiceDiscountAmount > 0 && (
          <Row
            label={discountLabel}
            value={`- ${fmtMoney(totals.invoiceDiscountAmount, invoice.currency)}`}
          />
        )}
        {invoice.additionalCharges.map((charge) => (
          <Row
            key={charge.id}
            label={charge.label}
            value={fmtMoney(charge.amount, invoice.currency)}
          />
        ))}
        <div
          className="flex justify-between border-t pt-2 mt-2 font-bold"
          style={{ borderColor: accent }}
        >
          <span>Net Total</span>
          <span>{fmtMoney(totals.grandTotal, invoice.currency)}</span>
        </div>
        {totals.totalPaid > 0 && (
          <Row
            label="Amount Paid"
            value={`- ${fmtMoney(totals.totalPaid, invoice.currency)}`}
          />
        )}
        <div
          className={`flex justify-between items-center border-t pt-2 mt-1 font-bold ${variant === "elegant" ? "text-base" : "text-lg"}`}
          style={{ color: accent, borderColor: accent }}
        >
          <span>Balance Due</span>
          <span>{fmtMoney(totals.balance, invoice.currency)}</span>
        </div>
        {showBankDetails && (
          <div className="pt-2">
            <BankDetails invoice={invoice} />
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-slate-700">
      <span className="break-words">{label}</span>
      <span className="text-right whitespace-nowrap">{value}</span>
    </div>
  );
}

function Banner({ invoice }: Common) {
  const { biz } = useDocMeta(invoice);
  return biz.banner ? (
    <img
      src={biz.banner}
      alt="Business banner"
      crossOrigin="anonymous"
      className="mb-4 w-full rounded object-cover"
      style={{ maxHeight: "60mm", objectFit: "cover" }}
    />
  ) : null;
}

function Logo({
  invoice,
  className = "h-16",
}: {
  invoice: Invoice;
  className?: string;
}) {
  const { biz } = useDocMeta(invoice);
  return (
    <img
      src={biz.logo || "/logo.png"}
      alt={`${biz.name} logo`}
      crossOrigin="anonymous"
      className={`${className} object-contain`}
    />
  );
}

function BusinessDetails({
  invoice,
  centered = false,
  light = false,
}: {
  invoice: Invoice;
  centered?: boolean;
  light?: boolean;
}) {
  const { biz } = useDocMeta(invoice);
  const address = [
    biz.address,
    [biz.city, biz.state, biz.postalCode].filter(Boolean).join(" "),
    biz.country,
  ]
    .filter(Boolean)
    .join(", ");
  const taxIds = [biz.ntn && `NTN: ${biz.ntn}`, biz.strn && `STRN: ${biz.strn}`]
    .filter(Boolean)
    .join(" · ");
  return (
    <div
      className={`text-xs ${light ? "text-white" : "text-slate-600"} leading-relaxed break-words ${centered ? "text-center" : ""}`}
    >
      {biz.contactPerson && <div>{biz.contactPerson}</div>}
      {address && <div className="whitespace-pre-line">{address}</div>}
      {[biz.email, biz.phone, biz.website].filter(Boolean).length > 0 && (
        <div>
          {[biz.email, biz.phone, biz.website].filter(Boolean).join(" · ")}
        </div>
      )}
      {taxIds && <div>{taxIds}</div>}
    </div>
  );
}

function BillTo({
  invoice,
  accent,
  boxed = false,
  compact = false,
}: Common & { boxed?: boolean; compact?: boolean }) {
  const { cust } = useDocMeta(invoice);
  const customerAddress = [cust.city, cust.country].filter(Boolean).join(", ");
  return (
    <section
      className={`break-inside-avoid min-w-0 ${boxed ? "rounded border p-3" : "border-l-4 pl-3"} ${compact ? "text-xs" : "text-sm"}`}
      style={boxed ? { borderColor: accent } : { borderColor: accent }}
    >
      <div
        className="mb-1 text-[10px] font-bold uppercase tracking-wider"
        style={{ color: accent }}
      >
        Bill To
      </div>
      <div className="font-semibold break-words">{cust.name || "—"}</div>
      {cust.company && cust.company !== cust.name && (
        <div className="break-words">{cust.company}</div>
      )}
      {cust.email && <div className="break-words">{cust.email}</div>}
      {cust.phone && <div>{cust.phone}</div>}
      {cust.billingAddress && (
        <div className="whitespace-pre-line break-words">
          {cust.billingAddress}
        </div>
      )}
      {customerAddress && <div>{customerAddress}</div>}
      {cust.shippingAddress && (
        <div className="mt-1 whitespace-pre-line break-words">
          <span className="font-medium">Ship to:</span> {cust.shippingAddress}
        </div>
      )}
      {cust.taxId && <div className="mt-1 text-xs">Tax ID: {cust.taxId}</div>}
      {cust.reference && (
        <div className="text-xs">Customer Ref: {cust.reference}</div>
      )}
      {cust.notes && (
        <div className="mt-1 whitespace-pre-line break-words text-xs">
          {cust.notes}
        </div>
      )}
    </section>
  );
}

function InvoiceDetails({
  invoice,
  accent,
  boxed = false,
  compact = false,
}: Common & { boxed?: boolean; compact?: boolean }) {
  const rows = [
    ["Invoice", invoice.number],
    ["Issue Date", fmtDate(invoice.issueDate)],
    ["Due Date", fmtDate(invoice.dueDate)],
    ["Status", displayStatus(invoice).toUpperCase()],
    ["Reference", invoice.reference],
    ["Project", invoice.project],
    ["Payment Terms", invoice.paymentTerms],
    ["Payment Method", invoice.paymentMethod],
    ["Currency", invoice.currency],
  ].filter((row): row is [string, string] => Boolean(row[1]));
  return (
    <section
      className={`break-inside-avoid min-w-0 ${boxed ? "rounded border p-3" : ""} ${compact ? "text-[11px]" : "text-xs"}`}
      style={boxed ? { borderColor: accent } : undefined}
    >
      <div
        className="mb-1 text-[10px] font-bold uppercase tracking-wider"
        style={{ color: accent }}
      >
        Invoice Details
      </div>
      <div className="space-y-0.5">
        {rows.map(([label, value]) => (
          <Row key={label} label={label} value={value} />
        ))}
      </div>
    </section>
  );
}

function NotesAndTerms({ invoice }: Common) {
  return invoice.notes || invoice.terms ? (
    <div className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
      {invoice.notes && (
        <section className="break-inside-avoid min-w-0">
          <div className="mb-1 font-bold">Note:</div>
          <div className="max-w-prose whitespace-pre-line break-words">
            {invoice.notes}
          </div>
        </section>
      )}
      {invoice.terms && (
        <section className="break-inside-avoid min-w-0">
          <div className="mb-1 font-bold">Terms &amp; Conditions:</div>
          <div className="max-w-prose whitespace-pre-line break-words">
            {invoice.terms}
          </div>
        </section>
      )}
    </div>
  ) : null;
}

function BankDetails({
  invoice,
  boxed = false,
}: {
  invoice: Invoice;
  boxed?: boolean;
}) {
  const { biz } = useDocMeta(invoice);
  const hasBank =
    biz.bankName ||
    biz.accountTitle ||
    biz.accountNumber ||
    biz.paymentInstructions;
  return hasBank ? (
    <section
      className={`break-inside-avoid text-xs ${boxed ? "rounded border border-slate-200 p-3" : ""}`}
    >
      <div className="mb-1 font-bold">Bank &amp; Payment Details</div>
      {biz.bankName && <div>Bank: {biz.bankName}</div>}
      {biz.accountTitle && <div>Account Title: {biz.accountTitle}</div>}
      {biz.accountNumber && (
        <div className="break-words">Account: {biz.accountNumber}</div>
      )}
      {biz.paymentInstructions && (
        <div className="mt-1 whitespace-pre-line break-words">
          {biz.paymentInstructions}
        </div>
      )}
    </section>
  ) : null;
}

function Signature({
  invoice,
  accent,
  centered = false,
  large = false,
  imageStyle,
}: Common & {
  centered?: boolean;
  large?: boolean;
  imageStyle?: React.CSSProperties;
}) {
  const { biz } = useDocMeta(invoice);
  return (
    <div
      className={`break-inside-avoid ${large ? "w-64" : "w-48"} ${centered ? "mx-auto text-center" : "ml-auto text-center"}`}
    >
      <img
        src={biz.signature || "/signature.png"}
        alt="Signature"
        crossOrigin="anonymous"
        className="max-w-full object-contain"
        style={
          imageStyle ?? {
            transform: "rotate(25deg)",
            margin: "auto auto -20px",
          }
        }
      />
      <div className="border-t pt-1 text-xs" style={{ borderColor: accent }}>
        <span className="font-bold">{biz.contactPerson || biz.name}</span>
      </div>
    </div>
  );
}

function Footer({
  invoice,
  accent,
  thankYou = true,
  strip = false,
  centeredSignature = false,
  elegant = false,
}: Common & {
  thankYou?: boolean;
  strip?: boolean;
  centeredSignature?: boolean;
  elegant?: boolean;
}) {
  const { biz } = useDocMeta(invoice);
  return (
    <footer
      className={`mt-auto pt-6 ${strip ? "invoice-footer-strip -mx-[15mm] px-[15mm] py-3" : ""}`}
      style={strip ? { backgroundColor: accent, color: "#ffffff" } : undefined}
    >
      {thankYou && (
        <div
          className={`mb-4 text-center font-bold ${elegant ? "font-serif text-sm italic normal-case" : "text-[10px] uppercase"} ${strip ? "text-white" : ""}`}
          style={
            strip
              ? { letterSpacing: elegant ? "0.02em" : "0.16em" }
              : { color: accent, letterSpacing: elegant ? "0.02em" : "0.16em" }
          }
        >
          THANK YOU FOR YOUR BUSINESS
        </div>
      )}
      <div
        className={`flex items-end justify-between gap-4 ${centeredSignature ? "justify-center" : ""}`}
      >
        {!centeredSignature && (
          <div
            className={`text-[10px] break-words ${strip ? "text-white/90" : "text-slate-500"}`}
          >
            {[biz.website, biz.email].filter(Boolean).join(" · ")}
          </div>
        )}
        <Signature
          invoice={invoice}
          accent={strip ? "#ffffff" : accent}
          centered={centeredSignature}
        />
      </div>
    </footer>
  );
}

function PaymentHistory({ invoice }: Common) {
  const payments = [...invoice.payments].slice(-3).reverse();
  return payments.length ? (
    <section className="mt-5 break-inside-avoid">
      <div className="mb-2 text-[10px] font-bold uppercase tracking-wide">
        Recent Payments
      </div>
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-300 text-left">
            <th className="py-1 pr-2">Date</th>
            <th className="py-1 pr-2">Method</th>
            <th className="py-1 pr-2">Reference</th>
            <th className="py-1 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((payment) => (
            <tr key={payment.id} className="border-b border-slate-200">
              <td className="py-1 pr-2">{fmtDate(payment.date)}</td>
              <td className="py-1 pr-2">{payment.method}</td>
              <td className="py-1 pr-2 break-words">
                {payment.reference || "—"}
              </td>
              <td className="py-1 text-right whitespace-nowrap">
                {fmtMoney(payment.amount, invoice.currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  ) : null;
}

function PaymentSummary({ invoice, accent }: Common) {
  const totals = calcInvoice(invoice);
  return (
    <section
      className="break-inside-avoid rounded border p-3 text-xs"
      style={{ borderColor: accent, backgroundColor: accentTint(accent) }}
    >
      <div
        className="mb-2 font-bold uppercase tracking-wide"
        style={{ color: accent }}
      >
        Payment Summary
      </div>
      <Row
        label="Net Total"
        value={fmtMoney(totals.grandTotal, invoice.currency)}
      />
      <Row
        label="Amount Paid"
        value={`- ${fmtMoney(totals.totalPaid, invoice.currency)}`}
      />
      <div
        className="mt-1 flex justify-between border-t pt-1 font-bold"
        style={{ borderColor: accent, color: accent }}
      >
        <span>Balance Due</span>
        <span>{fmtMoney(totals.balance, invoice.currency)}</span>
      </div>
    </section>
  );
}

function StatusStamp({ invoice }: { invoice: Invoice }) {
  const status = displayStatus(invoice);
  const source =
    status === "paid"
      ? "/Paid_in_full.png"
      : status === "partial"
        ? "/Partially%20Paid.png"
        : status === "overdue"
          ? "/overdue_stemp.png"
          : status === "unpaid"
            ? "/unpaid_stemp.png"
            : null;
  return source ? (
    <img
      src={source}
      alt={
        status === "paid"
          ? "Paid in full"
          : status === "partial"
            ? "Partially paid"
            : ""
      }
      aria-hidden={status !== "paid" && status !== "partial"}
      crossOrigin="anonymous"
      className="pointer-events-none absolute left-1/2 top-1/2 z-10 w-[58%] -translate-x-1/2 -translate-y-1/2 opacity-70"
    />
  ) : null;
}

function Root({
  children,
  invoice,
  className = "",
}: {
  children: React.ReactNode;
  invoice: Invoice;
  className?: string;
}) {
  return (
    <div
      className={`invoice-template-root relative flex flex-col ${className}`}
      style={{ minHeight: "267mm" }}
    >
      {children}
      <StatusStamp invoice={invoice} />
    </div>
  );
}

/* ---------------- Template: Classic ---------------- */
function ClassicLayout({ invoice, accent }: Common) {
  const { biz } = useDocMeta(invoice);
  return (
    <Root invoice={invoice}>
      <Banner invoice={invoice} accent={accent} />
      <header
        className="mb-5 flex items-start justify-between gap-6 border-b pb-4"
        style={{ borderColor: accent }}
      >
        <div className="flex min-w-0 items-start gap-3">
          <Logo invoice={invoice} />
          <div className="min-w-0">
            <h1
              className="text-2xl font-bold break-words"
              style={{ color: accent }}
            >
              {biz.name}
            </h1>
            <BusinessDetails invoice={invoice} />
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-3xl font-black" style={{ color: accent }}>
            {invoice.documentType.toUpperCase()}
          </div>
          <div className="font-mono text-sm">{invoice.number}</div>
          <div className="mt-1 text-xs">
            {displayStatus(invoice).toUpperCase()}
          </div>
        </div>
      </header>
      <div className="mb-5 grid grid-cols-2 gap-6">
        <BillTo invoice={invoice} accent={accent} />
        <InvoiceDetails invoice={invoice} accent={accent} />
      </div>
      <ItemsTable invoice={invoice} accent={accent} variant="plain" />
      <TotalsBlock invoice={invoice} accent={accent} />
      <NotesAndTerms invoice={invoice} accent={accent} />
      <Footer invoice={invoice} accent={accent} />
    </Root>
  );
}

/* ---------------- Template: Modern ---------------- */
function ModernLayout({ invoice, accent }: Common) {
  const { biz, cust } = useDocMeta(invoice);
  return (
    <Root invoice={invoice}>
      <Banner invoice={invoice} accent={accent} />
      <header className="mb-6 flex items-center justify-between gap-6">
        <div className="flex min-w-0 items-start gap-3">
          <Logo invoice={invoice} className="h-14" />
          <div className="min-w-0">
            <div className="text-xl font-bold break-words">{biz.name}</div>
            <BusinessDetails invoice={invoice} />
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div
            className="inline-block rounded px-3 py-1 text-xs font-bold text-white"
            style={{ backgroundColor: accent }}
          >
            {invoice.documentType.toUpperCase()}
          </div>
          <div className="mt-2 font-mono text-sm">{invoice.number}</div>
          <div className="mt-1 text-xs">
            {displayStatus(invoice).toUpperCase()}
          </div>
        </div>
      </header>
      <div className="mb-6 grid grid-cols-2 gap-6 text-sm">
        <BillTo invoice={invoice} accent={accent} />
        <InvoiceDetails invoice={invoice} accent={accent} />
      </div>
      <ItemsTable invoice={invoice} accent={accent} variant="tinted" />
      <TotalsBlock invoice={invoice} accent={accent} variant="card" />
      <NotesAndTerms invoice={invoice} accent={accent} />
      <Footer invoice={invoice} accent={accent} strip />
    </Root>
  );
}

/* ---------------- Template: Minimal ---------------- */
function MinimalLayout({ invoice, accent }: Common) {
  return (
    <Root invoice={invoice}>
      <Banner invoice={invoice} accent={accent} />
      <header className="mb-8 flex items-start justify-between gap-6 border-b border-slate-200 pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <Logo invoice={invoice} className="h-12" />
          <div className="min-w-0">
            <div className="text-lg font-semibold">
              {invoice.businessSnapshot.name}
            </div>
            <BusinessDetails invoice={invoice} />
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-4xl font-light" style={{ color: accent }}>
            {invoice.documentType === "invoice"
              ? "Invoice"
              : invoice.documentType}
          </div>
          <div className="font-mono text-xs">{invoice.number}</div>
          <div className="mt-1 text-[10px]">
            {displayStatus(invoice).toUpperCase()}
          </div>
        </div>
      </header>
      <div className="mb-8 grid grid-cols-3 gap-5 text-xs">
        <BillTo invoice={invoice} accent={accent} compact />
        <section className="break-inside-avoid border-l border-slate-200 pl-4">
          <div className="mb-1 text-[10px] uppercase tracking-wide text-slate-500">
            Issued / Due
          </div>
          <div>
            <span className="font-medium">Issued:</span>{" "}
            {fmtDate(invoice.issueDate)}
          </div>
          <div>
            <span className="font-medium">Due:</span> {fmtDate(invoice.dueDate)}
          </div>
        </section>
        <div className="border-l border-slate-200 pl-4">
          <InvoiceDetails invoice={invoice} accent={accent} compact />
        </div>
      </div>
      <ItemsTable invoice={invoice} accent={accent} variant="plain" />
      <TotalsBlock invoice={invoice} accent={accent} variant="elegant" />
      <NotesAndTerms invoice={invoice} accent={accent} />
      <Footer invoice={invoice} accent={accent} thankYou={false} />
    </Root>
  );
}

/* ---------------- Template: Professional ---------------- */
function ProfessionalLayout({ invoice, accent }: Common) {
  const totals = calcInvoice(invoice);
  return (
    <Root invoice={invoice}>
      <Banner invoice={invoice} accent={accent} />
      <header
        className="mb-5 flex items-start justify-between gap-6 border-b pb-4"
        style={{ borderColor: accent }}
      >
        <div className="flex min-w-0 items-start gap-3">
          <Logo invoice={invoice} />
          <div className="min-w-0">
            <h1 className="text-xl font-bold break-words">
              {invoice.businessSnapshot.name}
            </h1>
            <BusinessDetails invoice={invoice} />
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-3xl font-bold" style={{ color: accent }}>
            {invoice.documentType.toUpperCase()}
          </div>
          <div className="font-mono text-sm">{invoice.number}</div>
          <div className="mt-1 text-xs">
            {displayStatus(invoice).toUpperCase()}
          </div>
        </div>
      </header>
      <div className="mb-5 grid grid-cols-[1.2fr_0.8fr] gap-6">
        <BillTo invoice={invoice} accent={accent} />
        <div className="space-y-3">
          <InvoiceDetails invoice={invoice} accent={accent} compact />
          <div
            className="rounded-lg border p-3 text-right"
            style={{ borderColor: accent, backgroundColor: accentTint(accent) }}
          >
            <div
              className="text-[10px] font-bold uppercase tracking-wide"
              style={{ color: accent }}
            >
              Balance Due
            </div>
            <div className="text-xl font-bold" style={{ color: accent }}>
              {fmtMoney(totals.balance, invoice.currency)}
            </div>
          </div>
          <BankDetails invoice={invoice} />
        </div>
      </div>
      <ItemsTable invoice={invoice} accent={accent} variant="tinted" />
      <TotalsBlock invoice={invoice} accent={accent} showBankDetails={false} />
      <PaymentHistory invoice={invoice} accent={accent} />
      <NotesAndTerms invoice={invoice} accent={accent} />
      <Footer invoice={invoice} accent={accent} centeredSignature />
    </Root>
  );
}

/* ---------------- Template: Elegant ---------------- */
function ElegantLayout({ invoice, accent }: Common) {
  return (
    <Root
      invoice={invoice}
      className={invoice.fontFamily === "sans" ? "font-serif" : ""}
    >
      <Banner invoice={invoice} accent={accent} />
      <header className="mb-6 text-center">
        <div className="mb-2 flex justify-center">
          <Logo invoice={invoice} className="h-16" />
        </div>
        <h1 className="text-2xl font-semibold">
          {invoice.businessSnapshot.name}
        </h1>
        <div
          className="mx-auto my-3 h-px w-2/5"
          style={{ backgroundColor: accent }}
        />
        <BusinessDetails invoice={invoice} centered />
        <div className="mt-4 font-mono text-xs">
          {invoice.documentType.toUpperCase()} · {invoice.number} ·{" "}
          {fmtDate(invoice.issueDate)}
        </div>
        <div className="mt-1 text-xs">
          Status: {displayStatus(invoice).toUpperCase()}
        </div>
      </header>
      <div className="mb-6 grid grid-cols-2 gap-6">
        <BillTo invoice={invoice} accent={accent} compact />
        <div className="border-l border-slate-200 pl-5">
          <InvoiceDetails invoice={invoice} accent={accent} compact />
        </div>
      </div>
      <div
        className="mx-auto mb-4 h-px w-2/5"
        style={{ backgroundColor: accent }}
      />
      <ItemsTable invoice={invoice} accent={accent} variant="plain" />
      <TotalsBlock invoice={invoice} accent={accent} variant="elegant" />
      <NotesAndTerms invoice={invoice} accent={accent} />
      <Footer invoice={invoice} accent={accent} centeredSignature elegant />
    </Root>
  );
}

/* ---------------- Template: Corporate ---------------- */
function CorporateLayout({ invoice, accent }: Common) {
  return (
    <Root invoice={invoice}>
      <Banner invoice={invoice} accent={accent} />
      <header
        className="mb-5 flex items-center justify-between gap-4 px-4 py-3 text-white"
        style={{ backgroundColor: accent }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Logo invoice={invoice} className="h-12 max-w-20" />
          <div className="min-w-0">
            <div className="text-lg font-bold break-words">
              {invoice.businessSnapshot.name}
            </div>
            <BusinessDetails invoice={invoice} light />
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-xs font-bold uppercase">
            {invoice.documentType}
          </div>
          <div className="font-mono text-sm">{invoice.number}</div>
          <div className="text-[10px]">
            {displayStatus(invoice).toUpperCase()}
          </div>
        </div>
      </header>
      <div className="mb-5 grid grid-cols-2 gap-3">
        <BillTo invoice={invoice} accent={accent} boxed compact />
        <InvoiceDetails invoice={invoice} accent={accent} boxed compact />
      </div>
      <ItemsTable invoice={invoice} accent={accent} variant="zebra" compact />
      <div className="mt-4 grid grid-cols-2 items-start gap-4">
        <PaymentSummary invoice={invoice} accent={accent} />
        <TotalsBlock
          invoice={invoice}
          accent={accent}
          showBankDetails={false}
        />
      </div>
      <div className="mt-2 max-w-[calc(50%-0.5rem)]">
        <BankDetails invoice={invoice} boxed />
      </div>
      <PaymentHistory invoice={invoice} accent={accent} />
      <NotesAndTerms invoice={invoice} accent={accent} />
      <Footer invoice={invoice} accent={accent} strip />
    </Root>
  );
}

/* ---------------- Template: FYP Project ---------------- */
function FypProjectLayout({ invoice, accent }: Common) {
  const { biz, cust } = useDocMeta(invoice);
  const totals = calcInvoice(invoice);
  const referenceDate = (value: string) => {
    if (!value) return "—";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
  };
  const money = (amount: number) => fmtMoney(amount, "PKR");
  const customerId = cust.reference || cust.taxId;

  return (
    <Root invoice={invoice}>
      <img
        src="/banner_top.jpg"
        alt=""
        aria-hidden="true"
        crossOrigin="anonymous"
        className="fyp-template-image fyp-template-header -mx-[15mm] -mt-[15mm] mb-5 block w-[210mm] max-w-none"
      />

      <header className="mb-4 grid grid-cols-[0.85fr_1.15fr] items-center gap-5">
        <div className="flex min-h-28 items-center justify-start">
          <Logo invoice={invoice} className="max-h-28 max-w-full" />
        </div>
        <div className="text-right">
          <h1
            className="break-words text-3xl font-bold"
            style={{ color: accent }}
          >
            {biz.name}
          </h1>
          <div className="font-mono text-lg text-slate-500">
            {invoice.number}
          </div>
        </div>
      </header>

      <div className="mb-4 grid grid-cols-2 gap-8 text-sm">
        <section className="min-w-0 leading-relaxed">
          <div className="font-bold">{biz.contactPerson || biz.name}</div>
          {biz.phone && <div>{biz.phone}</div>}
          {biz.email && <div className="break-words">{biz.email}</div>}
          {biz.website && (
            <div className="break-words text-xs text-slate-500">
              {biz.website}
            </div>
          )}
          {[
            biz.address,
            [biz.city, biz.state, biz.postalCode].filter(Boolean).join(" "),
            biz.country,
          ].filter(Boolean).length > 0 && (
            <div className="mt-1 text-xs text-slate-500">
              {[
                biz.address,
                [biz.city, biz.state, biz.postalCode].filter(Boolean).join(" "),
                biz.country,
              ]
                .filter(Boolean)
                .join(", ")}
            </div>
          )}
          {(biz.ntn || biz.strn) && (
            <div className="text-xs text-slate-500">
              {[biz.ntn && `NTN: ${biz.ntn}`, biz.strn && `STRN: ${biz.strn}`]
                .filter(Boolean)
                .join(" · ")}
            </div>
          )}

          <div className="mt-4 leading-relaxed">
            <div className="mb-2 text-slate-500">Bill To:</div>
            <div className="font-bold">Name: {cust.name || "—"}</div>
            {cust.company && cust.company !== cust.name && (
              <div>{cust.company}</div>
            )}
            {customerId && (
              <div>
                {cust.reference ? "ID" : "Customer ID"}: {customerId}
              </div>
            )}
            {cust.phone && <div>Contact: {cust.phone}</div>}
            {cust.email && (
              <div className="break-words">Email: {cust.email}</div>
            )}
            {cust.billingAddress && (
              <div className="whitespace-pre-line break-words">
                {cust.billingAddress}
              </div>
            )}
            {[cust.city, cust.country].filter(Boolean).length > 0 && (
              <div>{[cust.city, cust.country].filter(Boolean).join(", ")}</div>
            )}
            {cust.shippingAddress && (
              <div className="mt-1 whitespace-pre-line break-words">
                Ship to: {cust.shippingAddress}
              </div>
            )}
            {cust.notes && (
              <div className="mt-1 whitespace-pre-line break-words text-xs">
                {cust.notes}
              </div>
            )}
          </div>
        </section>
        <section className="space-y-3">
          <div className="flex justify-between gap-5">
            <span className="text-slate-500">Date:</span>
            <span className="text-right">
              {referenceDate(invoice.issueDate)}
            </span>
          </div>
          {invoice.paymentTerms && (
            <div className="flex justify-between gap-5">
              <span className="shrink-0 text-slate-500">Payment Terms:</span>
              <span className="max-w-[60%] text-right break-words">
                {invoice.paymentTerms}
              </span>
            </div>
          )}
          {invoice.paymentMethod && (
            <div className="flex justify-between gap-5">
              <span className="shrink-0 text-slate-500">Payment Method:</span>
              <span className="max-w-[60%] text-right break-words">
                {invoice.paymentMethod}
              </span>
            </div>
          )}
          {invoice.reference && (
            <div className="flex justify-between gap-5">
              <span className="shrink-0 text-slate-500">Reference:</span>
              <span className="max-w-[60%] text-right break-words">
                {invoice.reference}
              </span>
            </div>
          )}
          <div className="pt-5">
            <div className="flex justify-between gap-5">
              <span className="text-slate-500">Status:</span>
              <span className="text-right">
                {displayStatus(invoice).toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between gap-5">
              <span className="text-slate-500">Due Date:</span>
              <span className="text-right">
                {referenceDate(invoice.dueDate)}
              </span>
            </div>
            <div
              className="mt-5 flex justify-between gap-5 rounded px-3 py-2 font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              <span>Balance Due:</span>
              <span className="text-right">{money(totals.balance)}</span>
            </div>
            <div className="mt-2">
              <BankDetails invoice={invoice} />
            </div>
          </div>
        </section>
      </div>

      <div>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr
              className="text-left text-white font-bold"
              style={{ backgroundColor: accent }}
            >
              <th className="py-2 px-4 font-semibold">Item</th>
              <th className="w-[12%] px-4 py-2 text-right font-semibold">
                Quantity
              </th>
              <th className="w-[20%] px-4 py-2 text-right font-semibold">
                Rate
              </th>
              <th className="w-[20%] px-4 py-2 text-right font-semibold">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.length === 0 ? (
              <tr className="border-b border-slate-200">
                <td colSpan={4} className="py-3 text-center text-slate-500">
                  No items
                </td>
              </tr>
            ) : (
              Array.from(
                invoice.items.reduce((itemsByCategory, item) => {
                  const category = item.category?.trim() || "";
                  const group = itemsByCategory.get(category) || [];
                  group.push(item);
                  itemsByCategory.set(category, group);
                  return itemsByCategory;
                }, new Map<string, Invoice["items"]>()),
                ([category, items]) => ({ category, items }),
              ).flatMap(({ category, items }) => [
                ...(category
                  ? [
                      <tr
                        key={`category-${category}`}
                        style={{ backgroundColor: `${accent}18` }}
                      >
                        <th
                          colSpan={4}
                          className="px-3 py-1 text-left text-xs font-bold uppercase tracking-wide"
                          style={{ color: accent }}
                        >
                          {category}
                        </th>
                      </tr>,
                    ]
                  : []),
                ...items.map((item) => {
                  const line = calcLine(item);
                  const lineDetails = [
                    item.description,
                    item.code && `Code: ${item.code}`,
                    item.taxMode === "exempt"
                      ? "Tax exempt"
                      : item.taxRate > 0
                        ? `${item.taxRate}% tax`
                        : "",
                    item.discountType === "percent"
                      ? `-${item.discountValue}% discount`
                      : item.discountType === "fixed" && item.discountValue > 0
                        ? `-${money(item.discountValue)} discount`
                        : "",
                  ].filter(Boolean);
                  return (
                    <tr
                      key={item.id}
                      className="align-top border-b border-slate-200"
                      style={{ breakInside: "avoid" }}
                    >
                      <td className="py-1.5 pr-3">
                        <div className="font-semibold">{item.name || "—"}</div>
                        {lineDetails.length > 0 && (
                          <div className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-600">
                            {lineDetails.join(" · ")}
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-right align-top whitespace-nowrap">
                        {item.qty}
                        {item.unit && item.unit !== "unit"
                          ? ` ${item.unit}`
                          : ""}
                      </td>
                      <td className="px-2 py-1.5 text-right align-top whitespace-nowrap">
                        {money(item.unitPrice)}
                      </td>
                      <td className="py-1.5 pl-2 text-right align-top whitespace-nowrap">
                        {money(line.total)}
                      </td>
                    </tr>
                  );
                }),
              ])
            )}
          </tbody>
        </table>
      </div>

      <section className="mt-4 ml-auto w-full max-w-[320px] space-y-1 text-sm">
        <div className="flex justify-between gap-4">
          <span>Sub Total:</span>
          <span className="whitespace-nowrap">{money(totals.subtotal)}</span>
        </div>
        {totals.taxTotal > 0 && (
          <div className="flex justify-between gap-4">
            <span>Tax:</span>
            <span className="whitespace-nowrap">{money(totals.taxTotal)}</span>
          </div>
        )}
        {totals.invoiceDiscountAmount > 0 && (
          <div className="flex justify-between gap-4">
            <span>
              Discount
              {invoice.invoiceDiscountType === "percent"
                ? ` (${invoice.invoiceDiscountValue}%)`
                : ""}
              {invoice.invoiceDiscountReason
                ? ` · ${invoice.invoiceDiscountReason}`
                : ""}
              :
            </span>
            <span className="whitespace-nowrap">
              - {money(totals.invoiceDiscountAmount)}
            </span>
          </div>
        )}
        {invoice.additionalCharges.map((charge) => (
          <div key={charge.id} className="flex justify-between gap-4">
            <span className="break-words">{charge.label}:</span>
            <span className="whitespace-nowrap">{money(charge.amount)}</span>
          </div>
        ))}
        <div className="flex justify-between gap-4 pt-2 font-bold">
          <span>Total:</span>
          <span className="whitespace-nowrap">{money(totals.grandTotal)}</span>
        </div>
        {totals.totalPaid > 0 && (
          <div className="flex justify-between gap-4">
            <span>Amount Paid:</span>
            <span className="whitespace-nowrap">{money(totals.totalPaid)}</span>
          </div>
        )}
        {/* <BankDetails invoice={invoice} /> */}
      </section>

      <div className="mt-4 space-y-3 text-xs leading-relaxed">
        {invoice.notes && (
          <section className="break-inside-avoid">
            <h2 className="mb-1 font-bold" style={{ color: accent }}>
              Notes:
            </h2>
            <div className="whitespace-pre-line break-words">
              {invoice.notes}
            </div>
          </section>
        )}
        {invoice.terms && (
          <section className="break-inside-avoid">
            <h2 className="mb-1 font-bold" style={{ color: accent }}>
              Terms &amp; Conditions:
            </h2>
            <div className="whitespace-pre-line break-words">
              {invoice.terms}
            </div>
          </section>
        )}
      </div>

      <footer className="mt-auto pt-4">
        <div className="mb-2 flex items-end justify-between gap-6">
          <div
            className="font-bold uppercase tracking-wide"
            style={{ color: accent }}
          >
            THANK YOU FOR YOUR BUSINESS
          </div>
          <Signature
            invoice={invoice}
            accent={accent}
            large
            imageStyle={{
              height: "7rem",
              maxWidth: "100%",
              objectFit: "contain",
              transform: "rotate(25deg)",
              margin: "auto auto -12px",
            }}
          />
        </div>
        <img
          src="/banner_bottom.jpg"
          alt=""
          aria-hidden="true"
          crossOrigin="anonymous"
          className="fyp-template-image fyp-template-footer -mx-[15mm] -mb-[15mm] mt-5 block w-[210mm] max-w-none"
        />
      </footer>
    </Root>
  );
}

export const InvoicePreview = React.forwardRef<
  HTMLDivElement,
  { invoice: Invoice; className?: string }
>(function InvoicePreview({ invoice, className }, ref) {
  const accent = invoice.accentColor || "#4f46e5";
  const fontMap: Record<string, string> = {
    sans: "ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
    serif: 'Georgia, Cambria, "Times New Roman", serif',
    mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
  };
  const family = fontMap[invoice.fontFamily] || fontMap.sans;
  const template = invoice.template || "classic";
  return (
    <div
      ref={ref}
      className={`invoice-doc bg-white text-slate-900 print-area ${className || ""}`}
      style={{
        width: "210mm",
        minHeight: "297mm",
        padding: "15mm",
        fontFamily: family,
      }}
    >
      {template === "modern" ? (
        <ModernLayout invoice={invoice} accent={accent} />
      ) : template === "minimal" ? (
        <MinimalLayout invoice={invoice} accent={accent} />
      ) : template === "professional" ? (
        <ProfessionalLayout invoice={invoice} accent={accent} />
      ) : template === "elegant" ? (
        <ElegantLayout invoice={invoice} accent={accent} />
      ) : template === "corporate" ? (
        <CorporateLayout invoice={invoice} accent={accent} />
      ) : template === "fyp-project" ? (
        <FypProjectLayout invoice={invoice} accent={accent} />
      ) : (
        <ClassicLayout invoice={invoice} accent={accent} />
      )}
    </div>
  );
});
