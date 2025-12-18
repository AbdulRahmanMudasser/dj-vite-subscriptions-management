import { useEffect, useMemo, useState } from 'react'

import { api } from '../api/client.js'

const paymentMethods = [
  { value: 'card', label: 'Card' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'paypal', label: 'PayPal' },
  { value: 'other', label: 'Other' },
]

function emptyForm() {
  const today = new Date()
  const yyyy = today.getFullYear()
  const mm = String(today.getMonth() + 1).padStart(2, '0')
  const dd = String(today.getDate()).padStart(2, '0')

  return {
    name: '',
    amount: '',
    description: '',
    billing_date: `${yyyy}-${mm}-${dd}`,
    continue_next_month: true,
    payment_method: 'card',
  }
}

export function SubscriptionsPage() {
  const [subs, setSubs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)

  async function refresh() {
    setLoading(true)
    setError(null)
    try {
      const data = await api.listSubscriptions()
      setSubs(data.results)
    } catch (e) {
      setError(e.message || 'Failed to load subscriptions')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  const active = useMemo(() => subs.filter((s) => s.status === 'active'), [subs])
  const canceled = useMemo(() => subs.filter((s) => s.status === 'canceled'), [subs])

  async function onCreate(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)

    try {
      await api.createSubscription({
        ...form,
        amount: Number(form.amount),
      })
      setForm(emptyForm())
      await refresh()
    } catch (err) {
      setError(err.message || 'Failed to create subscription')
    } finally {
      setBusy(false)
    }
  }

  async function onCancel(id) {
    setBusy(true)
    setError(null)
    try {
      await api.cancelSubscription(id)
      await refresh()
    } catch (err) {
      setError(err.message || 'Failed to cancel subscription')
    } finally {
      setBusy(false)
    }
  }

  async function onDelete(id) {
    const ok = window.confirm('Delete this subscription?')
    if (!ok) return

    setBusy(true)
    setError(null)
    try {
      await api.deleteSubscription(id)
      await refresh()
    } catch (err) {
      setError(err.message || 'Failed to delete subscription')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <div className="row">
        <div className="card" style={{ flex: 1 }}>
          <h2>Add subscription</h2>
          {error ? <div className="alert">{error}</div> : null}
          <form className="form" onSubmit={onCreate}>
            <div className="grid2">
              <label className="field">
                <span>Name</span>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
              </label>
              <label className="field">
                <span>Amount</span>
                <input value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} required inputMode="decimal" placeholder="9.99" />
              </label>
            </div>

            <label className="field">
              <span>Description</span>
              <input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Optional" />
            </label>

            <div className="grid2">
              <label className="field">
                <span>Billing date</span>
                <input type="date" value={form.billing_date} onChange={(e) => setForm((f) => ({ ...f, billing_date: e.target.value }))} required />
              </label>
              <label className="field">
                <span>Payment method</span>
                <select value={form.payment_method} onChange={(e) => setForm((f) => ({ ...f, payment_method: e.target.value }))}>
                  {paymentMethods.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="checkbox">
              <input type="checkbox" checked={form.continue_next_month} onChange={(e) => setForm((f) => ({ ...f, continue_next_month: e.target.checked }))} />
              <span>Continue next month</span>
            </label>

            <button className="btn primary" disabled={busy}>Add</button>
          </form>
        </div>

        <div className="card" style={{ width: 320 }}>
          <h2>Summary</h2>
          <div className="metric-row">
            <div className="muted">Active</div>
            <div>{active.length}</div>
          </div>
          <div className="metric-row">
            <div className="muted">Canceled</div>
            <div>{canceled.length}</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Your subscriptions</h2>
        {loading ? (
          <div className="muted">Loading…</div>
        ) : subs.length === 0 ? (
          <div className="muted">No subscriptions yet.</div>
        ) : (
          <div className="table">
            <div className="tr th">
              <div>Name</div>
              <div>Billing date</div>
              <div>Amount</div>
              <div>Status</div>
              <div></div>
            </div>
            {subs.map((s) => (
              <div className="tr" key={s.id}>
                <div>
                  <div style={{ fontWeight: 600 }}>{s.name}</div>
                  <div className="muted" style={{ fontSize: 12 }}>{s.payment_method}</div>
                </div>
                <div>{s.billing_date}</div>
                <div>${s.amount}</div>
                <div>
                  <span className={`badge ${s.status === 'active' ? 'badge-green' : 'badge-gray'}`}>{s.status}</span>
                </div>
                <div className="actions">
                  {s.status === 'active' ? (
                    <button className="btn" disabled={busy} onClick={() => onCancel(s.id)}>Cancel</button>
                  ) : null}
                  <button className="btn danger" disabled={busy} onClick={() => onDelete(s.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
