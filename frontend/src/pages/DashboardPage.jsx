import { useEffect, useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { api } from '../api/client.js'

export function DashboardPage() {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const data = await api.dashboardStats()
        if (mounted) setStats(data)
      } catch (e) {
        if (mounted) setError(e.message || 'Failed to load stats')
      }
    })()
    return () => {
      mounted = false
    }
  }, [])

  const chartData = useMemo(() => {
    if (!stats) return []
    return stats.by_payment_method.map((row) => ({
      payment_method: row.payment_method,
      total: Number(row.total),
      count: row.count,
    }))
  }, [stats])

  return (
    <div className="stack">
      <div className="row">
        <div className="card metric">
          <div className="metric-label">Active</div>
          <div className="metric-value">{stats ? stats.active_count : '—'}</div>
        </div>
        <div className="card metric">
          <div className="metric-label">Canceled</div>
          <div className="metric-value">{stats ? stats.canceled_count : '—'}</div>
        </div>
        <div className="card metric">
          <div className="metric-label">Monthly total</div>
          <div className="metric-value">{stats ? `$${stats.active_monthly_total}` : '—'}</div>
        </div>
      </div>

      {error ? <div className="alert">{error}</div> : null}

      <div className="card">
        <h2>Spending by payment method</h2>
        <div style={{ width: '100%', height: 320 }}>
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="payment_method" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="total" fill="#4f46e5" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <h2>Upcoming (next 30 days)</h2>
        {!stats ? (
          <div className="muted">Loading…</div>
        ) : stats.upcoming.length === 0 ? (
          <div className="muted">No upcoming billing dates in the next 30 days.</div>
        ) : (
          <div className="table">
            <div className="tr th">
              <div>Name</div>
              <div>Billing date</div>
              <div>Amount</div>
              <div>Method</div>
            </div>
            {stats.upcoming.map((s) => (
              <div className="tr" key={s.id}>
                <div>{s.name}</div>
                <div>{s.billing_date}</div>
                <div>${s.amount}</div>
                <div className="muted">{s.payment_method}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
