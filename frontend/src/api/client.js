function getCookie(name) {
  let cookieValue = null
  if (document.cookie && document.cookie !== '') {
    const cookies = document.cookie.split(';')
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim()
      if (cookie.substring(0, name.length + 1) === `${name}=`) {
        cookieValue = decodeURIComponent(cookie.substring(name.length + 1))
        break
      }
    }
  }
  return cookieValue
}

async function request(path, { method = 'GET', body, headers } = {}) {
  const opts = {
    method,
    credentials: 'include',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(headers || {}),
    },
  }

  if (body !== undefined) {
    opts.body = JSON.stringify(body)
  }

  const csrftoken = getCookie('csrftoken')
  const needsCsrf = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS' && method !== 'TRACE'
  if (needsCsrf && csrftoken) {
    opts.headers['X-CSRFToken'] = csrftoken
  }

  const res = await fetch(path, opts)
  const contentType = res.headers.get('content-type') || ''
  const isJson = contentType.includes('application/json')
  const data = isJson ? await res.json() : await res.text()

  if (!res.ok) {
    const detail = (data && data.detail) || res.statusText || 'Request failed'
    const err = new Error(detail)
    err.status = res.status
    err.data = data
    throw err
  }

  return data
}

export const api = {
  csrf: () => request('/api/csrf/'),

  me: () => request('/api/auth/me/'),
  register: ({ username, password }) => request('/api/auth/register/', { method: 'POST', body: { username, password } }),
  login: ({ username, password }) => request('/api/auth/login/', { method: 'POST', body: { username, password } }),
  logout: () => request('/api/auth/logout/', { method: 'POST' }),

  listSubscriptions: () => request('/api/subscriptions/'),
  createSubscription: (payload) => request('/api/subscriptions/', { method: 'POST', body: payload }),
  updateSubscription: (id, payload) => request(`/api/subscriptions/${id}/`, { method: 'PUT', body: payload }),
  deleteSubscription: (id) => request(`/api/subscriptions/${id}/`, { method: 'DELETE' }),
  cancelSubscription: (id) => request(`/api/subscriptions/${id}/cancel/`, { method: 'POST' }),

  dashboardStats: () => request('/api/dashboard/stats/'),
}
