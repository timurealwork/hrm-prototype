// Browser-only integration. Load this module once from the development entry point.
;(() => {
  const installation = Symbol.for('local-project.figma-capture')
  if (window[installation]) return
  window[installation] = true

  const SCRIPT_URL = 'https://mcp.figma.com/mcp/html-to-design/capture.js'
  const SCRIPT_ATTRIBUTE = 'data-figma-capture-script'
  const LOAD_TIMEOUT_MS = 8000
  let loading = null
  let capturing = false

  function loadOnce() {
    if (typeof window.figma?.captureForDesign === 'function') return Promise.resolve(window.figma)
    return new Promise((resolve, reject) => {
      let script = document.querySelector(`script[${SCRIPT_ATTRIBUTE}="true"]`) ||
        Array.from(document.scripts).find((element) => element.src === SCRIPT_URL)
      const isNew = !script
      if (!script) {
        script = document.createElement('script')
        script.src = SCRIPT_URL
        script.async = true
        script.setAttribute(SCRIPT_ATTRIBUTE, 'true')
      }
      const finish = (error) => {
        window.clearTimeout(timeout)
        window.clearInterval(poll)
        script.removeEventListener('load', onLoad)
        script.removeEventListener('error', onError)
        if (error) {
          script.remove()
          reject(error)
        } else {
          resolve(window.figma)
        }
      }
      const onLoad = () => {
        if (typeof window.figma?.captureForDesign === 'function') finish()
        else finish(new Error('capture.js loaded without captureForDesign.'))
      }
      const onError = () => finish(new Error('Cannot load Figma capture.js. Check Network and CSP.'))
      const timeout = window.setTimeout(() => finish(new Error('Figma capture.js load timed out.')), LOAD_TIMEOUT_MS)
      const poll = window.setInterval(() => {
        if (typeof window.figma?.captureForDesign === 'function') finish()
      }, 50)
      script.addEventListener('load', onLoad, { once: true })
      script.addEventListener('error', onError, { once: true })
      if (isNew) document.head.appendChild(script)
    })
  }

  function ensureScript() {
    if (typeof window.figma?.captureForDesign === 'function') return Promise.resolve(window.figma)
    if (!loading) {
      loading = loadOnce().catch(() => loadOnce()).finally(() => { loading = null })
    }
    return loading
  }

  function captureOptions() {
    const root = document.documentElement
    const selector = root.dataset.figmaCaptureSelector || '#root'
    if (!document.querySelector(selector)) throw new Error(`Capture root ${selector} was not found.`)
    const delayMs = Number(root.dataset.figmaCaptureDelay || 250)
    if (!Number.isFinite(delayMs) || delayMs < 0) throw new Error('Invalid Figma capture delay.')
    if (root.dataset.figmaCaptureUrlSession === 'true') {
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ''))
      const captureId = params.get('figmacapture')
      const endpoint = params.get('figmaendpoint')
      if (Boolean(captureId) !== Boolean(endpoint)) throw new Error('Incomplete Figma capture URL session.')
      if (captureId && endpoint) {
        const sessionSelector = params.get('figmaselector') || selector
        if (!document.querySelector(sessionSelector)) throw new Error(`Capture root ${sessionSelector} was not found.`)
        return { captureId, endpoint, selector: sessionSelector, delayMs }
      }
    }
    return { selector, delayMs }
  }

  async function captureToClipboard(api, options) {
    const clipboard = navigator.clipboard
    if (!clipboard?.write) return api.captureForDesign(options)

    const write = clipboard.write
    const originalProperty = Object.getOwnPropertyDescriptor(clipboard, 'write')
    let resolveCopy
    const copied = new Promise(resolve => { resolveCopy = resolve })
    const observeWrite = function (items) {
      const result = write.call(this, items)
      if (items.some(item => item.types.includes('text/html'))) {
        void result.then(() => resolveCopy({ success: true }), () => {})
      }
      return result
    }

    // Figma keeps its promise pending after copying until the toolbar closes.
    clipboard.write = observeWrite
    try {
      return await Promise.race([api.captureForDesign(options), copied])
    } finally {
      if (clipboard.write === observeWrite) {
        if (originalProperty) Object.defineProperty(clipboard, 'write', originalProperty)
        else delete clipboard.write
      }
    }
  }

  const reportError = (error) => console.warn('[Figma Capture]', error)
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyC' || !event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    if (event.repeat || capturing) return
    capturing = true
    // No load await when the preloaded library is ready: preserve user activation.
    void (async () => {
      const options = captureOptions()
      const api = typeof window.figma?.captureForDesign === 'function' ? window.figma : await ensureScript()
      const root = document.documentElement
      root.setAttribute('data-figma-capturing', '')
      try {
        const result = await (options.endpoint ? api.captureForDesign(options) : captureToClipboard(api, options))
        if (result?.success === false && result.error) throw new Error(result.error)
      } finally {
        root.removeAttribute('data-figma-capturing')
      }
    })().catch(reportError).finally(() => { capturing = false })
  })

  // Preload in development; failed attempts are bounded and can retry on a shortcut.
  void ensureScript().catch(reportError)
})()

export {};
