// One listener covers every <img>: a broken image becomes a neutral placeholder.
const FALLBACK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#e1f0ee"/><path d="M0 3 1.5 1l1 1.200.500-.5 1 1.3z" fill="#0d5960"/></svg>')

export default defineNuxtPlugin(() => {
  document.addEventListener('error', ({ target }) => {
    if (target instanceof HTMLImageElement && target.src !== FALLBACK) target.src = FALLBACK
  }, true)
})
