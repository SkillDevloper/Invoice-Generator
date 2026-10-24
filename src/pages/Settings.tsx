import React, { useRef, useState } from "react";
import { Download, Save, Upload } from "lucide-react";
import { useApp } from "../context/AppContext";
import { AppData, Business, AppSettings } from "../types";
import { Button, Card, Input, Select, Textarea } from "../components/ui";

function isAppData(value: unknown): value is AppData {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<AppData>;
  return Boolean(
    candidate.business && typeof candidate.business.id === "string" &&
    typeof candidate.business.name === "string" &&
    candidate.settings && typeof candidate.settings.invoicePrefix === "string" &&
    Array.isArray(candidate.customers) &&
    Array.isArray(candidate.products) &&
    Array.isArray(candidate.invoices)
  );
}

export default function Settings() {
  const { data, business, settings, updateBusiness, updateSettings, replaceAllData, resetAll } = useApp();
  const [b, setB] = useState<Business>(business);
  const [s, setS] = useState<AppSettings>(settings);
  const [saved, setSaved] = useState(false);
  const [dataMessage, setDataMessage] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const saveAll = () => {
    updateBusiness(b);
    updateSettings(s);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const readFile = (file: File, cb: (dataUrl: string) => void) => {
    if (file.size > 2_000_000) {
      alert("File must be under 2MB");
      return;
    }
    if (!/^image\//.test(file.type)) {
      alert("Only image files allowed");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => cb(reader.result as string);
    reader.readAsDataURL(file);
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `invoice-generator-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setDataMessage("Backup exported.");
  };

  const importData = async (file?: File) => {
    if (!file) return;
    try {
      const imported: unknown = JSON.parse(await file.text());
      if (!isAppData(imported)) {
        throw new Error("This file is not a valid invoice app backup.");
      }
      if (!confirm("Importing this backup will replace all current customers, products, invoices, and settings. Continue?")) return;
      replaceAllData(imported);
      setB(imported.business);
      setS(imported.settings);
      setDataMessage("Backup imported successfully.");
    } catch (error) {
      setDataMessage(error instanceof Error ? error.message : "Could not import this backup.");
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 text-slate-900 dark:text-slate-100">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Settings</h1>
        <Button onClick={saveAll}>
          <Save size={16} /> Save All
        </Button>
      </div>
      {saved && (
        <div className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 dark:bg-emerald-900/30 dark:border-emerald-700 dark:text-emerald-300 rounded-lg p-3">
          Settings saved.
        </div>
      )}

      <Card className="p-5">
        <h2 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Business Profile</h2>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Business Name"
            value={b.name}
            onChange={(e) => setB({ ...b, name: e.target.value })}
          />
          <Input
            label="Contact Person"
            value={b.contactPerson || ""}
            onChange={(e) => setB({ ...b, contactPerson: e.target.value })}
          />
          <Input
            label="Email"
            value={b.email}
            onChange={(e) => setB({ ...b, email: e.target.value })}
          />
          <Input
            label="Phone"
            value={b.phone}
            onChange={(e) => setB({ ...b, phone: e.target.value })}
          />
          <Input
            label="Website"
            value={b.website || ""}
            onChange={(e) => setB({ ...b, website: e.target.value })}
          />
          <Input
            label="Country"
            value={b.country}
            onChange={(e) => setB({ ...b, country: e.target.value })}
          />
          <Input
            label="City"
            value={b.city}
            onChange={(e) => setB({ ...b, city: e.target.value })}
          />
          <Input
            label="State"
            value={b.state || ""}
            onChange={(e) => setB({ ...b, state: e.target.value })}
          />
          <Input
            label="Postal Code"
            value={b.postalCode || ""}
            onChange={(e) => setB({ ...b, postalCode: e.target.value })}
          />
          <Input
            label="NTN"
            value={b.ntn || ""}
            onChange={(e) => setB({ ...b, ntn: e.target.value })}
          />
          <Input
            label="STRN"
            value={b.strn || ""}
            onChange={(e) => setB({ ...b, strn: e.target.value })}
          />
          <Input
            label="Bank Name"
            value={b.bankName || ""}
            onChange={(e) => setB({ ...b, bankName: e.target.value })}
          />
          <Input
            label="Account Title"
            value={b.accountTitle || ""}
            onChange={(e) => setB({ ...b, accountTitle: e.target.value })}
          />
          <Input
            label="Account Number / IBAN"
            value={b.accountNumber || ""}
            onChange={(e) => setB({ ...b, accountNumber: e.target.value })}
          />
        </div>
        <div className="mt-3">
          <Textarea
            label="Address"
            rows={2}
            value={b.address}
            onChange={(e) => setB({ ...b, address: e.target.value })}
          />
        </div>
        <div className="mt-3">
          <Textarea
            label="Payment Instructions"
            rows={2}
            value={b.paymentInstructions || ""}
            onChange={(e) =>
              setB({ ...b, paymentInstructions: e.target.value })
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-3 mt-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Logo
            </label>
            {b.logo && (
              <img
                src={b.logo}
                className="h-16 mb-2 object-contain bg-slate-100 dark:bg-slate-700 rounded"
              />
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                e.target.files &&
                readFile(e.target.files[0], (url) => setB({ ...b, logo: url }))
              }
              className="text-sm"
            />
            {b.logo && (
              <button
                onClick={() => setB({ ...b, logo: undefined })}
                className="text-xs text-red-600 dark:text-red-400 mt-1"
              >
                Remove logo
              </button>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Signature
            </label>
            {b.signature && (
              <img
                src={b.signature}
                className="h-16 mb-2 object-contain bg-slate-100 dark:bg-slate-700 rounded"
              />
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                e.target.files &&
                readFile(e.target.files[0], (url) =>
                  setB({ ...b, signature: url }),
                )
              }
              className="text-sm"
            />
            {b.signature && (
              <button
                onClick={() => setB({ ...b, signature: undefined })}
                className="text-xs text-red-600 dark:text-red-400 mt-1"
              >
                Remove signature
              </button>
            )}
          </div>
        </div>
        {/* Banner upload */}
        <div className="mt-3">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Banner Image
          </label>
          {b.banner && (
            <img
              src={b.banner}
              className="w-full max-h-32 object-cover rounded mb-2 bg-slate-100 dark:bg-slate-700"
            />
          )}
          <input
            type="file"
            accept="image/*"
            onChange={(e) =>
              e.target.files &&
              readFile(e.target.files[0], (url) => setB({ ...b, banner: url }))
            }
            className="text-sm"
          />
          {b.banner && (
            <button
              onClick={() => setB({ ...b, banner: undefined })}
              className="text-xs text-red-600 dark:text-red-400 mt-1 block"
            >
              Remove banner
            </button>
          )}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Invoice Settings</h2>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Invoice Prefix"
            value={s.invoicePrefix}
            onChange={(e) => setS({ ...s, invoicePrefix: e.target.value })}
          />
          <Input
            label="Next Number"
            type="number"
            value={s.invoiceSequence}
            onChange={(e) =>
              setS({ ...s, invoiceSequence: parseInt(e.target.value) || 1 })
            }
          />
          <Select
            label="Year Format"
            value={s.invoiceYearFormat}
            onChange={(e) =>
              setS({
                ...s,
                invoiceYearFormat: e.target.value as "full" | "short",
              })
            }
          >
            <option value="full">Full (2026)</option>
            <option value="short">Short (26)</option>
          </Select>
          <Select
            label="Default Template"
            value={s.defaultTemplate}
            onChange={(e) => setS({ ...s, defaultTemplate: e.target.value })}
          >
            <option value="classic">Classic</option>
            <option value="modern">Modern</option>
            <option value="minimal">Minimal</option>
            <option value="professional">Professional</option>
            <option value="elegant">Elegant</option>
            <option value="corporate">Corporate</option>
            <option value="fyp-project">FYP Project</option>
          </Select>
          <Input
            label="Default Payment Terms (days)"
            type="number"
            value={s.defaultPaymentTermsDays}
            onChange={(e) =>
              setS({
                ...s,
                defaultPaymentTermsDays: parseInt(e.target.value) || 15,
              })
            }
          />
          <Input
            label="Default Tax %"
            type="number"
            step="0.01"
            value={s.defaultTaxRate}
            onChange={(e) =>
              setS({ ...s, defaultTaxRate: parseFloat(e.target.value) || 0 })
            }
          />
          <Select
            label="Default Tax Mode"
            value={s.defaultTaxMode}
            onChange={(e) =>
              setS({ ...s, defaultTaxMode: e.target.value as any })
            }
          >
            <option value="exclusive">Exclusive</option>
            <option value="inclusive">Inclusive</option>
          </Select>
          <Input
            label="Default Currency"
            value={s.defaultCurrency}
            onChange={(e) => setS({ ...s, defaultCurrency: e.target.value })}
          />
        </div>
        <div className="mt-3">
          <Textarea
            label="Default Notes"
            rows={2}
            value={s.defaultNotes}
            onChange={(e) => setS({ ...s, defaultNotes: e.target.value })}
          />
        </div>
        <div className="mt-3">
          <Textarea
            label="Default Terms &amp; Conditions"
            rows={3}
            value={s.defaultTerms}
            onChange={(e) => setS({ ...s, defaultTerms: e.target.value })}
          />
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Data Management</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-3">
          Export a JSON backup or restore one. Importing replaces the current
          customers, products, invoices, and settings.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportData}><Download size={16} /> Export Backup</Button>
          <Button variant="outline" onClick={() => fileInput.current?.click()}><Upload size={16} /> Import Backup</Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              void importData(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
          <Button variant="danger" onClick={() => {
            if (confirm("Erase all invoices, customers, products, settings, and local cache? This cannot be undone.")) void resetAll();
          }}>Reset All Data</Button>
        </div>
        {dataMessage && <p className="mt-3 text-sm text-slate-600 dark:text-slate-300" role="status">{dataMessage}</p>}
      </Card>
    </div>
  );
}
