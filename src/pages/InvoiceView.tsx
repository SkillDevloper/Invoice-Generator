import React, { useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  Printer,
  Pencil,
  Copy,
  Send,
  Share2,
  DollarSign,
  Trash2,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  calcInvoice,
  computeStatus,
  fmtDate,
  fmtMoney,
  statusColor,
  statusLabel,
  uid,
} from "../lib/utils";
import { InvoicePreview } from "../components/InvoicePreview";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  Select,
} from "../components/ui";
import { downloadInvoicePdf, printInvoice, shareInvoicePdf } from "../lib/pdf";
import { Invoice, Payment } from "../types";

export default function InvoiceView() {
  const { id } = useParams();
  const nav = useNavigate();
  const { invoices, saveInvoice, deleteInvoice } = useApp();
  const inv = invoices.find((i) => i.id === id);
  const [busy, setBusy] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  const totals = useMemo(() => (inv ? calcInvoice(inv) : null), [inv]);
  const status = useMemo(() => (inv ? computeStatus(inv) : "draft"), [inv]);

  if (!inv || !totals) {
    return (
      <div className="p-8 text-center text-slate-500 dark:text-slate-400">
        Invoice not found.{" "}
        <button
          onClick={() => nav("/invoices")}
          className="text-indigo-600 hover:underline"
        >
          Back to invoices
        </button>
      </div>
    );
  }

  const downloadPdf = async () => {
    if (!previewRef.current) return;
    setBusy(true);
    try {
      await downloadInvoicePdf(
        previewRef.current,
        `${inv.customerSnapshot.name} - ${inv.number}.pdf`,
        inv.customerSnapshot.name,
      );
    } catch {
      alert("PDF generation failed.");
    } finally {
      setBusy(false);
    }
  };

  const sharePdf = async () => {
    if (!previewRef.current) return;
    setBusy(true);
    try {
      const shared = await shareInvoicePdf(
        previewRef.current,
        `${inv.customerSnapshot.name} - ${inv.number}.pdf`,
        inv.customerSnapshot.name,
      );
      if (!shared) {
        alert("This browser cannot share files directly. The invoice PDF has been downloaded so you can attach it to a message.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        alert("Invoice sharing failed. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const printPdf = async () => {
    if (!previewRef.current) return;
    try {
      await printInvoice(previewRef.current, inv.customerSnapshot.name);
    } catch {
      alert("Print preparation failed. Please try again.");
    }
  };

  const markunpaid = () => {
    const updated: Invoice = {
      ...inv,
      status: "unpaid",
      unpaidAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    updated.events = [
      ...updated.events,
      {
        id: uid(),
        timestamp: new Date().toISOString(),
        type: "unpaid",
        description: "Marked as unpaid",
      },
    ];
    saveInvoice(updated);
  };

  const duplicate = () => {
    const copy: Invoice = {
      ...structuredClone(inv),
      id: uid(),
      number: inv.number + "-COPY",
      status: "draft",
      payments: [],
      unpaidAt: undefined,
      events: [
        {
          id: uid(),
          timestamp: new Date().toISOString(),
          type: "created",
          description: "Duplicated from " + inv.number,
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    saveInvoice(copy);
    nav(`/invoices/${copy.id}/edit`);
  };

  const recordPayment = (
    amount: number,
    method: string,
    reference: string,
    date: string,
  ) => {
    const payment: Payment = { id: uid(), amount, method, reference, date };
    const updated: Invoice = {
      ...inv,
      payments: [...inv.payments, payment],
      updatedAt: new Date().toISOString(),
    };
    updated.events = [
      ...updated.events,
      {
        id: uid(),
        timestamp: new Date().toISOString(),
        type: "payment",
        description: `Payment of ${fmtMoney(amount, inv.currency)} recorded via ${method}`,
      },
    ];
    const newStatus = computeStatus(updated);
    if (newStatus !== updated.status && updated.status !== "cancelled") {
      updated.status = newStatus === "overdue" ? "unpaid" : newStatus;
    }
    saveInvoice(updated);
    setPayOpen(false);
  };

  const changeTemplate = (template: string) => {
    if (template === inv.template) return;
    saveInvoice({ ...inv, template, updatedAt: new Date().toISOString() });
  };

  return (
    <div className="max-w-[1400px] mx-auto text-slate-900 dark:text-slate-100">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => nav("/invoices")}
            className="p-2 rounded hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{inv.number}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {inv.customerSnapshot.name} · {fmtDate(inv.issueDate, "long")}
            </p>
          </div>
          <Badge className={statusColor(status)}>{statusLabel(status)}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <span>Template</span>
            <select
              aria-label="Invoice template"
              value={inv.template}
              onChange={(event) => changeTemplate(event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="classic">Classic</option>
              <option value="modern">Modern</option>
              <option value="minimal">Minimal</option>
              <option value="professional">Professional</option>
              <option value="elegant">Elegant</option>
              <option value="corporate">Corporate</option>
              <option value="fyp-project">FYP Project</option>
            </select>
          </label>
          <Button
            variant="secondary"
            onClick={() => nav(`/invoices/${inv.id}/edit`)}
          >
            <Pencil size={16} /> Edit
          </Button>
          <Button variant="outline" onClick={duplicate}>
            <Copy size={16} /> Duplicate
          </Button>
          {inv.status === "draft" && (
            <Button variant="outline" onClick={markunpaid}>
              <Send size={16} /> Mark unpaid
            </Button>
          )}
          {totals.balance > 0 && inv.status !== "cancelled" && (
            <Button onClick={() => setPayOpen(true)}>
              <DollarSign size={16} /> Record Payment
            </Button>
          )}
          <Button variant="outline" onClick={downloadPdf} disabled={busy}>
            <Download size={16} /> {busy ? "Generating…" : "PDF"}
          </Button>
          <Button variant="outline" onClick={sharePdf} disabled={busy}>
            <Share2 size={16} /> Share
          </Button>
          <Button variant="outline" onClick={printPdf}>
            <Printer size={16} /> Print
          </Button>
          <Button variant="danger" onClick={() => setDelOpen(true)}>
            <Trash2 size={16} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 overflow-auto bg-slate-100 dark:bg-slate-900 rounded-xl p-4">
          <InvoicePreview ref={previewRef} invoice={inv} />
        </div>

        <div className="no-print space-y-4">
          <Card className="p-4">
            <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Summary</h3>
            <div className="space-y-2 text-sm text-slate-900 dark:text-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Subtotal</span>
                <span>{fmtMoney(totals.subtotal, inv.currency)}</span>
              </div>
              {totals.taxTotal > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Tax</span>
                  <span>{fmtMoney(totals.taxTotal, inv.currency)}</span>
                </div>
              )}
              {totals.invoiceDiscountAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Discount</span>
                  <span>
                    - {fmtMoney(totals.invoiceDiscountAmount, inv.currency)}
                  </span>
                </div>
              )}
              {totals.additionalCharges > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Charges</span>
                  <span>
                    {fmtMoney(totals.additionalCharges, inv.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-2 font-bold">
                <span>Total</span>
                <span>{fmtMoney(totals.grandTotal, inv.currency)}</span>
              </div>
              <div className="flex justify-between text-emerald-600">
                <span>Paid</span>
                <span>{fmtMoney(totals.totalPaid, inv.currency)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Balance Due</span>
                <span>{fmtMoney(totals.balance, inv.currency)}</span>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Payments</h3>
            {inv.payments.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No payments recorded.</p>
            ) : (
              <div className="space-y-2 text-sm">
                {inv.payments.map((p) => (
                  <div
                    key={p.id}
                    className="border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                  >
                    <div className="flex justify-between font-medium">
                      <span>{fmtMoney(p.amount, inv.currency)}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {fmtDate(p.date)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {p.method}
                      {p.reference ? ` · ${p.reference}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Activity Timeline</h3>
            <div className="space-y-2">
              {[...inv.events].reverse().map((e) => (
                <div
                  key={e.id}
                  className="text-xs border-l-2 border-indigo-300 dark:border-indigo-700 pl-3 pb-1"
                >
                  <div className="font-medium text-slate-700 dark:text-slate-300">
                    {e.description}
                  </div>
                  <div className="text-slate-400 dark:text-slate-500">
                    {new Date(e.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <PaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        currency={inv.currency}
        balance={totals.balance}
        onSubmit={recordPayment}
      />

      <ConfirmDialog
        open={delOpen}
        onClose={() => setDelOpen(false)}
        onConfirm={() => {
          deleteInvoice(inv.id);
          nav("/invoices");
        }}
        title="Delete invoice"
        message="This permanently deletes the invoice, its payment history, and activity records. This action cannot be undone."
      />
    </div>
  );
}

function PaymentModal({
  open,
  onClose,
  currency,
  balance,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  balance: number;
  onSubmit: (
    amount: number,
    method: string,
    reference: string,
    date: string,
  ) => void;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Bank Transfer");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [err, setErr] = useState("");

  const submit = () => {
    const n = Math.round(parseFloat(amount) * 100);
    if (!n || n <= 0) {
      setErr("Enter a valid positive amount.");
      return;
    }
    if (n > balance) {
      setErr("Amount exceeds outstanding balance.");
      return;
    }
    onSubmit(n, method, reference, date);
    setAmount("");
    setErr("");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Payment"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>Record Payment</Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="text-sm text-slate-600 dark:text-slate-300">
          Outstanding balance:{" "}
          <span className="font-semibold">{fmtMoney(balance, currency)}</span>
        </div>
        <Input
          label="Amount"
          type="number"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={err}
        />
        <Select
          label="Method"
          value={method}
          onChange={(e) => setMethod(e.target.value)}
        >
          {[
            "Cash",
            "Bank Transfer",
            "Card",
            "Cheque",
            "Online Payment",
            "Other",
          ].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </Select>
        <Input
          label="Reference / Transaction #"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
        <Input
          label="Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
    </Modal>
  );
}
