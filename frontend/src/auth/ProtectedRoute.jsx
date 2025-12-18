import { Navigate } from 'react-router-dom'

import { useAuth } from './AuthProvider.jsx'

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="container">
        <div className="card">
          <h2>Loading…</h2>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return children
}
