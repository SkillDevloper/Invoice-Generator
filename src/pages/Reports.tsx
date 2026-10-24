import React, { useMemo } from 'react'
import { Download } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { calcInvoice, computeStatus, downloadCSV, fmtMoney, statusLabel } from '../lib/utils'
import { Button, Card } from '../components/ui'

export default function Reports() {
  const { invoices } = useApp()

  const rows = useMemo(() => invoices.map(inv => ({ inv, t: calcInvoice(inv), status: computeStatus(inv) })), [invoices])

  const currencyGroups = useMemo(() => {
    const g: Record<string, { invoiced: number; paid: number; balance: number; overdue: number }> = {}
    for (const r of rows) {
      if (r.status === 'draft' || r.status === 'cancelled') continue
      const cur = r.inv.currency
      if (!g[cur]) g[cur] = { invoiced: 0, paid: 0, balance: 0, overdue: 0 }
      g[cur].invoiced += r.t.grandTotal
      g[cur].paid += r.t.totalPaid
      g[cur].balance += r.t.balance
      if (r.status === 'overdue') g[cur].overdue += r.t.balance
    }
    return g
  }, [rows])

  const statusSummary = useMemo(() => {
    const m: Record<string, number> = {}
    for (const r of rows) m[r.status] = (m[r.status] || 0) + 1
    return m
  }, [rows])

  const aging = useMemo(() => {
    const buckets = { current: 0, d30: 0, d60: 0, d90plus: 0 }
    for (const r of rows) {
      if (r.status === 'draft' || r.status === 'cancelled' || r.t.balance <= 0) continue
      const days = Math.floor((Date.now() - new Date(r.inv.dueDate).getTime()) / 86400000)
      if (days <= 0) buckets.current += r.t.balance
      else if (days <= 30) buckets.d30 += r.t.balance
      else if (days <= 60) buckets.d60 += r.t.balance
      else buckets.d90plus += r.t.balance
    }
    return buckets
  }, [rows])

  const exportAll = () => {
    const header = ['Invoice', 'Customer', 'Currency', 'Status', 'Total', 'Paid', 'Balance']
    const body = rows.map(r => [r.inv.number, r.inv.customerSnapshot.name, r.inv.currency, statusLabel(r.status), (r.t.grandTotal/100).toFixed(2), (r.t.totalPaid/100).toFixed(2), (r.t.balance/100).toFixed(2)])
    downloadCSV('report.csv', [header, ...body])
  }

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Reports</h1>
        <Button variant="outline" onClick={exportAll}><Download size={16} /> Export Report</Button>
      </div>

      {Object.entries(currencyGroups).map(([cur, g]) => (
        <Card key={cur} className="p-5">
          <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Currency: {cur}</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Metric label="Total Invoiced" value={fmtMoney(g.invoiced, cur)} />
            <Metric label="Received" value={fmtMoney(g.paid, cur)} tone="text-emerald-600" />
            <Metric label="Outstanding" value={fmtMoney(g.balance, cur)} tone="text-amber-600" />
            <Metric label="Overdue" value={fmtMoney(g.overdue, cur)} tone="text-red-600" />
          </div>
        </Card>
      ))}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Invoice Status</h3>
          <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
            {Object.entries(statusSummary).map(([s, n]) => (
              <div key={s} className="flex justify-between"><span>{statusLabel(s)}</span><span className="font-medium text-slate-900 dark:text-slate-100">{n}</span></div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Aging (Outstanding)</h3>
          <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
            <div className="flex justify-between"><span>Current</span><span className="font-medium">{fmtMoney(aging.current)}</span></div>
            <div className="flex justify-between"><span>1–30 days</span><span className="font-medium">{fmtMoney(aging.d30)}</span></div>
            <div className="flex justify-between"><span>31–60 days</span><span className="font-medium">{fmtMoney(aging.d60)}</span></div>
            <div className="flex justify-between"><span>60+ days</span><span className="font-medium text-red-600">{fmtMoney(aging.d90plus)}</span></div>
          </div>
        </Card>
      </div>
    </div>
  )
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide">{label}</div>
      <div className={`text-lg font-bold mt-1 ${tone || 'text-slate-900 dark:text-slate-100'}`}>{value}</div>
    </div>
  )
}