import { AuthView } from './views/AuthView.js'
import { FilesView } from './views/FilesView.js'
import { QueryView } from './views/QueryView.js'

export class App {
  constructor(root) {
    this._root = root
    this._queryView = null
    this._filesView = null
  }

  start() {
    const token = localStorage.getItem('rag_token')
    if (token) {
      this._renderApp()
    } else {
      this._renderAuth()
    }
  }

  _renderAuth() {
    this._root.innerHTML = ''
    const view = new AuthView({ onLogin: () => this._renderApp() })
    this._root.appendChild(view.render())
  }

  _renderApp() {
    this._root.innerHTML = ''
    const shell = document.createElement('div')
    shell.className = 'app-shell'

    // Navbar
    const nav = document.createElement('nav')
    nav.className = 'navbar'
    nav.innerHTML = `
      <span class="nav-brand">Document Assistant</span>
      <div class="nav-actions">
        <button class="nav-tab active" data-view="files">My Files</button>
        <button class="nav-tab" data-view="query">Ask Questions</button>
        <button id="logout-btn" class="btn-ghost">Logout</button>
      </div>
    `
    shell.appendChild(nav)

    // Views
    const content = document.createElement('main')
    shell.appendChild(content)

    this._queryView = new QueryView()
    this._filesView = new FilesView({
      onFilesChange: (files) => this._queryView.setFiles(files),
    })

    const filesEl = this._filesView.render()
    const queryEl = this._queryView.render()
    queryEl.classList.add('hidden')

    content.appendChild(filesEl)
    content.appendChild(queryEl)

    // Tab switching
    nav.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const active = btn.dataset.view
        nav.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b === btn))
        filesEl.classList.toggle('hidden', active !== 'files')
        queryEl.classList.toggle('hidden', active !== 'query')
      })
    })

    nav.querySelector('#logout-btn').addEventListener('click', () => {
      localStorage.removeItem('rag_token')
      this._renderAuth()
    })

    this._root.appendChild(shell)
  }
}
