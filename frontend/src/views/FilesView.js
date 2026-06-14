import { api } from '../api/client.js'
import { formatBytes, formatDate, esc } from '../utils.js'

export class FilesView {
  constructor({ onFilesChange }) {
    this._onFilesChange = onFilesChange
    this.files = []
  }

  render() {
    this._el = document.createElement('div')
    this._el.className = 'panel'
    this._el.innerHTML = `
      <div class="panel-header">
        <h2>My Documents</h2>
        <label class="btn-primary upload-label">
          Upload File
          <input type="file" id="file-input" accept=".pdf,.txt,.docx" hidden />
        </label>
      </div>
      <div class="progress-bar hidden" id="upload-progress">
        <div class="progress-fill"></div>
        <span class="progress-text">Uploading and ingesting...</span>
      </div>
      <p class="error hidden" id="upload-error"></p>
      <div id="files-list"></div>
    `

    this._el.querySelector('#file-input').addEventListener('change', async (e) => {
      const file = e.target.files[0]
      if (!file) return
      e.target.value = ''
      this._setError('')
      this._setProgress(true)
      try {
        await api.files.upload(file)
        await this.reload()
      } catch (err) {
        this._setError(err.message)
      } finally {
        this._setProgress(false)
      }
    })

    this.reload()
    return this._el
  }

  async reload() {
    try {
      this.files = await api.files.list()
      this._renderList()
      this._onFilesChange(this.files)
    } catch {
      this._setError('Failed to load files')
    }
  }

  _renderList() {
    const list = this._el.querySelector('#files-list')
    if (this.files.length === 0) {
      list.innerHTML = '<p class="empty-state">No documents yet. Upload a PDF, TXT, or DOCX file.</p>'
      return
    }

    list.innerHTML = this.files.map(f => `
      <div class="file-item">
        <div class="file-info">
          <div class="file-name">${esc(f.filename)}</div>
          <div class="file-meta">${formatBytes(f.fileSizeBytes)} &bull; ${f.chunkCount} chunks &bull; ${formatDate(f.createdAt)}</div>
        </div>
        <button class="btn-delete" data-id="${f.id}">Delete</button>
      </div>
    `).join('')

    list.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', () => this._deleteFile(btn.dataset.id))
    })
  }

  async _deleteFile(fileId) {
    if (!confirm('Delete this file and all its data?')) return
    try {
      await api.files.delete(fileId)
      await this.reload()
    } catch (err) {
      this._setError(err.message)
    }
  }

  _setProgress(on) {
    this._el.querySelector('#upload-progress').classList.toggle('hidden', !on)
  }

  _setError(msg) {
    const el = this._el.querySelector('#upload-error')
    el.textContent = msg
    el.classList.toggle('hidden', !msg)
  }
}
