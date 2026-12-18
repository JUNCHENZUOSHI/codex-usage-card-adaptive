(() => {
  if (window.__codexUsagePageHook) return;
  window.__codexUsagePageHook = true;
  const isUsage = value => {
    try {
      const url = new URL(value, location.href).pathname;
      return url.endsWith('/backend-api/wham/usage') || url.endsWith('/backend-api/codex/usage');
    } catch { return false; }
  };
  const publish = body => {
    if (!body || typeof body !== 'object') return;
    document.dispatchEvent(new CustomEvent('codex-usage-response', { detail: body }));
  };
  const originalFetch = window.fetch;
  window.fetch = async function(input, init) {
    const response = await originalFetch.apply(this, arguments);
    const url = typeof input === 'string' ? input : input?.url;
    if (isUsage(url)) response.clone().json().then(publish).catch(() => {});
    return response;
  };
  const open = XMLHttpRequest.prototype.open;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function(method, url) {
    this.__codexUsageUrl = url;
    return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function() {
    if (isUsage(this.__codexUsageUrl)) {
      this.addEventListener('load', () => {
        try { publish(JSON.parse(this.responseText)); } catch {}
      });
    }
    return send.apply(this, arguments);
  };
})();
