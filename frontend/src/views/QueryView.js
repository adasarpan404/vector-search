import { api } from '../api/client.js'
import { esc } from '../utils.js'

export class QueryView {
  constructor() {
    this._files = []
  }

  setFiles(files) {
    this._files = files
    if (this._el) this._renderChips()
  }

  render() {
    this._el = document.createElement('div')
    this._el.className = 'panel'
    this._el.innerHTML = `
      <div class="panel-header"><h2>Ask Questions</h2></div>
      <div class="file-filter">
        <p class="filter-label">Filter by files (optional):</p>
        <div id="filter-chips"></div>
      </div>
      <form id="query-form" class="query-form">
        <textarea id="question-input" placeholder="Ask a question about your documents..." rows="3"></textarea>
        <button type="submit" class="btn-primary ask-btn">Ask</button>
      </form>
      <p class="error hidden" id="query-error"></p>
      <div class="answer-box hidden" id="answer-box">
        <div class="answer-header">Answer</div>
        <div class="answer-text" id="answer-text"></div>
        <div class="sources-section hidden" id="sources-section">
          <div class="sources-header">Sources</div>
          <div id="sources-list"></div>
        </div>
      </div>
    `

    this._renderChips()

    this._el.querySelector('#query-form').addEventListener('submit', async (e) => {
      e.preventDefault()
      const question = this._el.querySelector('#question-input').value.trim()
      if (!question) return

      const fileIds = [...this._el.querySelectorAll('#filter-chips input:checked')].map(i => i.value)
      const btn = this._el.querySelector('.ask-btn')
      const answerBox = this._el.querySelector('#answer-box')

      this._setError('')
      answerBox.classList.add('hidden')
      btn.disabled = true
      btn.textContent = 'Thinking...'

      try {
        const data = await api.query.ask(question, fileIds.length ? fileIds : undefined)
        this._renderAnswer(data)
      } catch (err) {
        this._setError(err.message)
      } finally {
        btn.disabled = false
        btn.textContent = 'Ask'
      }
    })

    return this._el
  }

  _renderChips() {
    const container = this._el.querySelector('#filter-chips')
    if (!this._files.length) {
      container.innerHTML = '<span class="empty-chips">No files uploaded yet</span>'
      return
    }
    container.innerHTML = this._files.map(f => `
      <label class="filter-chip">
        <input type="checkbox" value="${f.id}" />
        ${esc(f.filename)}
      </label>
    `).join('')
  }

  _renderAnswer({ answer, sources, chunksUsed }) {
    const box = this._el.querySelector('#answer-box')
    this._el.querySelector('#answer-text').textContent = answer
    box.classList.remove('hidden')

    const section = this._el.querySelector('#sources-section')
    const list = this._el.querySelector('#sources-list')

    if (sources && sources.length > 0) {
      list.innerHTML = sources.map(s => `
        <div class="source-item">
          <div class="source-meta">
            <strong>${esc(s.filename)}</strong>
            <span class="source-badge">chunk ${s.chunkIndex}</span>
            <span class="source-score">score ${s.score.toFixed(3)}</span>
          </div>
          <div class="source-excerpt">${esc(s.excerpt)}${s.excerpt.length >= 200 ? '…' : ''}</div>
        </div>
      `).join('')
      section.classList.remove('hidden')
    } else {
      section.classList.add('hidden')
    }
  }

  _setError(msg) {
    const el = this._el.querySelector('#query-error')
    el.textContent = msg
    el.classList.toggle('hidden', !msg)
  }
}
