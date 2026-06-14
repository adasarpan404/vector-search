const BASE = import.meta.env.DEV ? '/api' : '/api'

function getToken() {
  return localStorage.getItem('rag_token')
}

async function request(path, opts = {}) {
  const headers = { ...opts.headers }
  const token = getToken()
  if (token) headers['Authorization'] = `Bearer ${token}`
  if (opts.json) {
    headers['Content-Type'] = 'application/json'
    opts.body = JSON.stringify(opts.json)
    delete opts.json
  }

  const res = await fetch(`${BASE}${path}`, { ...opts, headers })
  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }

  return data
}

export const api = {
  auth: {
    signup: (email, password) => request('/auth/signup', { method: 'POST', json: { email, password } }),
    login: (email, password) => request('/auth/login', { method: 'POST', json: { email, password } }),
    me: () => request('/auth/me'),
  },
  files: {
    list: () => request('/files'),
    upload: (file) => {
      const form = new FormData()
      form.append('file', file)
      return request('/files/upload', { method: 'POST', body: form })
    },
    delete: (fileId) => request(`/files/${fileId}`, { method: 'DELETE' }),
  },
  query: {
    ask: (question, fileIds) => request('/query', { method: 'POST', json: { question, fileIds } }),
  },
}
