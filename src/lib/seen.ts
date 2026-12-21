// Tells the server that a page was opened, for the visitor numbers on Ryan's desk. Nothing is kept in the browser.
export function seen(from = '') {
  try {
    const body = JSON.stringify({ page: location.pathname.replace(/\/?$/, '/'), from });
    void fetch('/api/seen/', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
  } catch { /* the page matters, the number does not */ }
}
