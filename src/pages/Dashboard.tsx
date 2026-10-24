import React, { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FileText, DollarSign, Wallet, AlertTriangle, Plus } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
  PieChart, Pie, Cell
} from 'recharts'
import { useApp } from '../context/AppContext'
import { calcInvoice, computeStatus, fmtDate, fmtMoney, statusColor, statusLabel } from '../lib/utils'
import { Badge, Button, Card, EmptyState } from '../components/ui'

export default function Dashboard() {
  const { invoices, customers } = useApp()
  const nav = useNavigate()

  const rows = useMemo(() => invoices.map(inv => ({
    inv, t: calcInvoice(inv), status: computeStatus(inv),
  })), [invoices])

  const totals = useMemo(() => {
    let invoiced = 0, paid = 0, balance = 0, overdue = 0
    for (const r of rows) {
      if (r.status === 'cancelled' || r.status === 'draft') continue
      invoiced += r.t.grandTotal
      paid += r.t.totalPaid
      balance += r.t.balance
      if (r.status === 'overdue') overdue += r.t.balance
    }
    return { invoiced, paid, balance, overdue }
  }, [rows])

  const counts = useMemo(() => {
    const c = { total: invoices.length, paid: 0, unpaid: 0, draft: 0, overdue: 0 }
    for (const r of rows) {
      if (r.status === 'paid') c.paid++
      else if (r.status === 'draft') c.draft++
      else if (r.status === 'overdue') c.overdue++
      else c.unpaid++
    }
    return c
  }, [invoices, rows])

  const monthlyData = useMemo(() => {
    const buckets: Record<string, { month: string; invoiced: number; received: number }> = {}
    for (const r of rows) {
      if (r.inv.status === 'draft' || r.inv.status === 'cancelled') continue
      const d = new Date(r.inv.issueDate)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' })
      if (!buckets[key]) buckets[key] = { month: label, invoiced: 0, received: 0 }
      buckets[key].invoiced += r.t.grandTotal / 100
      buckets[key].received += r.t.totalPaid / 100
    }
    return Object.entries(buckets).sort(([a], [b]) => a.localeCompare(b)).slice(-8).map(([, v]) => v)
  }, [rows])

  const statusData = useMemo(() => {
    const m: Record<string, number> = {}
    for (const r of rows) m[r.status] = (m[r.status] || 0) + 1
    return Object.entries(m).map(([name, value]) => ({ name: statusLabel(name), value, key: name }))
  }, [rows])

  const topCustomers = useMemo(() => {
    const m: Record<string, number> = {}
    for (const r of rows) {
      if (r.inv.status === 'draft' || r.inv.status === 'cancelled') continue
      m[r.inv.customerSnapshot.name] = (m[r.inv.customerSnapshot.name] || 0) + r.t.grandTotal
    }
    return Object.entries(m).sort(([, a], [, b]) => b - a).slice(0, 5)
  }, [rows])

  const recent = useMemo(() =>
    [...rows].sort((a, b) => b.inv.updatedAt.localeCompare(a.inv.updatedAt)).slice(0, 6),
    [rows])

  const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#64748b', '#a855f7']

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Overview of your invoicing business.</p>
        </div>
        <Button onClick={() => nav('/invoices/new')}><Plus size={16} /> Create New Invoice</Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<DollarSign />} label="Total Invoiced" value={fmtMoney(totals.invoiced)} tone="indigo" />
        <StatCard icon={<Wallet />} label="Amount Received" value={fmtMoney(totals.paid)} tone="emerald" />
        <StatCard icon={<FileText />} label="Outstanding" value={fmtMoney(totals.balance)} tone="amber" />
        <StatCard icon={<AlertTriangle />} label="Overdue" value={fmtMoney(totals.overdue)} tone="red" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <MiniStat label="Total Invoices" value={counts.total} />
        <MiniStat label="Paid" value={counts.paid} tone="text-emerald-600" />
        <MiniStat label="Unpaid / Partial" value={counts.unpaid} tone="text-amber-600" />
        <MiniStat label="Drafts" value={counts.draft} tone="text-slate-500 dark:text-slate-400" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 p-5">
          <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Monthly Invoiced vs. Received</h3>
          {monthlyData.length === 0 ? (
            <EmptyState title="No data yet" description="Create your first invoice to see analytics." />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-20" />
                <XAxis dataKey="month" fontSize={12} tick={{ fill: 'currentColor' }} className="text-slate-500 dark:text-slate-400" />
                <YAxis fontSize={12} tick={{ fill: 'currentColor' }} className="text-slate-500 dark:text-slate-400" />
                <Tooltip
                  formatter={(v: number) => `Rs. ${v.toLocaleString()}`}
                  contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, color: '#f1f5f9', fontSize: 12 }}
                  labelStyle={{ color: '#e2e8f0' }}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                <Bar dataKey="invoiced" fill="#6366f1" name="Invoiced" radius={[4, 4, 0, 0]} />
                <Bar dataKey="received" fill="#22c55e" name="Received" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Invoice Status Distribution</h3>
          {statusData.length === 0 ? (
            <EmptyState title="No invoices" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={90} paddingAngle={2}>
                  {statusData.map((s, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#1e293b" />)}
                </Pie>
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, color: '#f1f5f9', fontSize: 12 }} labelStyle={{ color: '#e2e8f0' }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Recent + Top customers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">Recent Invoices</h3>
            <Link to="/invoices" className="text-sm text-indigo-600 hover:underline">View all</Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="No invoices yet" description="Create your first invoice." action={<Button onClick={() => nav('/invoices/new')}><Plus size={16} /> New Invoice</Button>} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <th className="py-2.5 px-4 font-medium">Invoice</th>
                    <th className="py-2.5 px-4 font-medium">Customer</th>
                    <th className="py-2.5 px-4 font-medium">Total</th>
                    <th className="py-2.5 px-4 font-medium">Balance</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map(r => (
                    <tr key={r.inv.id} className="text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer" onClick={() => nav(`/invoices/${r.inv.id}`)}>
                      <td className="py-2.5 px-4 font-mono text-xs">{r.inv.number}</td>
                      <td className="py-2.5 px-4">{r.inv.customerSnapshot.name}</td>
                      <td className="py-2.5 px-4">{fmtMoney(r.t.grandTotal, r.inv.currency)}</td>
                      <td className="py-2.5 px-4">{fmtMoney(r.t.balance, r.inv.currency)}</td>
                      <td className="py-2.5 px-4"><Badge className={statusColor(r.status)}>{statusLabel(r.status)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">Top Customers</h3>
          {topCustomers.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">No data.</p> : (
            <div className="space-y-3">
              {topCustomers.map(([name, amt]) => (
                <div key={name} className="flex justify-between text-sm">
                  <span className="truncate pr-2">{name}</span>
                  <span className="font-medium whitespace-nowrap">{fmtMoney(amt)}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 text-sm text-slate-500 dark:text-slate-400">
            {customers.length} customer{customers.length !== 1 ? 's' : ''} · {invoices.length} invoice{invoices.length !== 1 ? 's' : ''}
          </div>
        </Card>
      </div>
    </div>
  )
}

function StatCard({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: 'indigo' | 'emerald' | 'amber' | 'red' }) {
  const tones = {
    indigo: 'bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600',
    emerald: 'bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600',
    amber: 'bg-amber-50 dark:bg-amber-900/40 text-amber-600',
    red: 'bg-red-50 dark:bg-red-900/40 text-red-600',
  }
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">{label}</div>
          <div className="text-xl font-bold mt-1 text-slate-900 dark:text-slate-100">{value}</div>
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${tones[tone]}`}>{icon}</div>
      </div>
    </Card>
  )
}

function MiniStat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`text-xl font-bold mt-1 ${tone || 'text-slate-900 dark:text-slate-100'}`}>{value}</div>
    </Card>
  )
}