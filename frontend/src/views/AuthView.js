import { api } from '../api/client.js'

export class AuthView {
  constructor({ onLogin }) {
    this._onLogin = onLogin
    this._mode = 'login'
  }

  render() {
    const el = document.createElement('div')
    el.className = 'auth-wrapper'
    el.innerHTML = `
      <div class="card">
        <h1>Document Assistant</h1>
        <p class="subtitle">Upload documents and ask questions</p>
        <div class="tabs">
          <button class="tab active" data-mode="login">Login</button>
          <button class="tab" data-mode="signup">Sign Up</button>
        </div>
        <form id="auth-form">
          <div class="field">
            <label>Email</label>
            <input type="email" id="auth-email" placeholder="you@example.com" required />
          </div>
          <div class="field">
            <label>Password</label>
            <input type="password" id="auth-password" placeholder="Min 8 characters" required />
          </div>
          <button type="submit" class="btn-primary" id="auth-submit">Login</button>
          <p class="error hidden" id="auth-error"></p>
        </form>
      </div>
    `

    el.querySelectorAll('.tab').forEach(btn => {
      btn.addEventListener('click', () => {
        this._mode = btn.dataset.mode
        el.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b === btn))
        el.querySelector('#auth-submit').textContent = this._mode === 'login' ? 'Login' : 'Sign Up'
        this._clearError(el)
      })
    })

    el.querySelector('#auth-form').addEventListener('submit', async (e) => {
      e.preventDefault()
      this._clearError(el)
      const email = el.querySelector('#auth-email').value.trim()
      const password = el.querySelector('#auth-password').value
      const btn = el.querySelector('#auth-submit')
      btn.disabled = true
      btn.textContent = this._mode === 'login' ? 'Logging in...' : 'Signing up...'

      try {
        const data = this._mode === 'login'
          ? await api.auth.login(email, password)
          : await api.auth.signup(email, password)

        localStorage.setItem('rag_token', data.accessToken)
        this._onLogin()
      } catch (err) {
        this._showError(el, err.message)
      } finally {
        btn.disabled = false
        btn.textContent = this._mode === 'login' ? 'Login' : 'Sign Up'
      }
    })

    return el
  }

  _showError(el, msg) {
    const e = el.querySelector('#auth-error')
    e.textContent = msg
    e.classList.remove('hidden')
  }

  _clearError(el) {
    const e = el.querySelector('#auth-error')
    e.textContent = ''
    e.classList.add('hidden')
  }
}
