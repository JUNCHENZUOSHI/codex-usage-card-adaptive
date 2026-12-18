(() => {
  'use strict';
  if (window.__codexWebUsageCard) return;
  window.__codexWebUsageCard = true;

  const usageUrl = 'https://chatgpt.com/settings/usage';
  const endpoints = ['/backend-api/wham/usage', '/backend-api/codex/usage'];
  const refreshMs = 60_000;
  const host = document.createElement('aside');
  host.id = 'codex-web-usage-card';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host { all: initial; position: fixed; left: 82px; right: auto; bottom: 22px; z-index: 2147483000;
      color: #f2f4f3; font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    * { box-sizing: border-box; }
    .card { width: 160px; min-height: 28px; padding: 0; border: 0; background: transparent; box-shadow: none; }
    header { display: none; }
    strong { display: none; }
    button { display: none; }
    button:hover, button:focus-visible, a:focus-visible { outline: 1px solid #75c9a4; }
    .meters { display: flex; gap: 7px; align-items: center; min-height: 18px; }
    .meter { flex: 0 0 auto; min-width: 0; display: flex; align-items: center; gap: 4px; }
    .ring { --color: #43d58a; --value: 0; width: 16px; height: 16px; flex: 0 0 16px;
      border-radius: 50%; background: conic-gradient(var(--color) calc(var(--value) * 1%), #55605a 0);
      display: grid; place-items: center; }
    .ring::after { content: ''; width: 11px; height: 11px; border-radius: 50%; background: #242827; }
    .meter:nth-child(2) .ring { --color: #31b7bd; }
    .copy { display: flex; flex-direction: column; min-width: 0; }
    .label { color: #bfc8c4; font-size: 9px; line-height: 10px; white-space: nowrap; }
    .percent { font-size: 14px; line-height: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .status { display: none; }
    .popup { display: none; position: fixed; width: 300px; padding: 14px 16px; border: 1px solid #555b59; border-radius: 14px; background: #2b2b2b; color: #f2f4f3; box-shadow: 0 12px 32px #0008; z-index: 2; }
    :host(:hover) .popup, :host(:focus-within) .popup { display: block; }
    .popup-title { font-size: 15px; font-weight: 700; margin-bottom: 14px; }
    .popup-windows { display: flex; gap: 28px; }
    .popup-window { flex: 1; min-width: 0; }
    .popup-label { color: #c4cbc8; font-size: 12px; }
    .popup-percent { color: #f2f4f3; font-size: 28px; line-height: 32px; font-weight: 700; margin: 4px 0; }
    .popup-window:nth-child(1) .popup-percent { color: #43d58a; }
    .popup-window:nth-child(2) .popup-percent { color: #31b7bd; }
    .popup-reset, .popup-credit { color: #bfc8c4; font-size: 11px; white-space: nowrap; }
    .popup-divider { height: 1px; background: #505452; margin: 14px 0 10px; }
    .popup-credit + .popup-credit { margin-top: 6px; }
    a { color: #b8d3fb; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .collapsed .meters, .collapsed .status { display: none; }
    .collapsed header { margin: 0; }
    .collapsed .card { width: auto; padding: 6px 9px; }
    @media (max-width: 520px) { :host { left: 70px; bottom: 18px; } }
  </style><div class="card" tabindex="0"><header><strong>剩余额度</strong><div><button class="refresh" type="button" aria-label="刷新额度" title="刷新额度">↻</button><button class="toggle" type="button" aria-label="收起额度卡片" title="收起">−</button></div></header><div class="meters"></div><div class="status"></div></div><div class="popup" role="dialog" aria-label="Plus 剩余额度"><div class="popup-title">Plus 剩余额度</div><div class="popup-windows"></div><div class="popup-divider"></div><div class="popup-credit reset-count"></div><div class="popup-credit reset-expiry"></div></div>`;
  const card = root.querySelector('.card');
  const meters = root.querySelector('.meters');
  const status = root.querySelector('.status');
  const popup = root.querySelector('.popup');
  const popupWindows = root.querySelector('.popup-windows');
  let loading = false;
  let pageBody = null;

  const num = value => Number.isFinite(Number(value)) ? Number(value) : null;
  const clamp = value => Math.max(0, Math.min(100, Math.round(value)));
  const windowData = (value, label) => {
    if (!value || typeof value !== 'object') return null;
    const used = num(value.used_percent ?? value.usedPercent);
    if (used === null || used < 0 || used > 100) return null;
    const seconds = num(value.limit_window_seconds ?? value.window_duration_secs ?? value.windowDurationSecs ?? (num(value.windowDurationMins) === null ? null : Number(value.windowDurationMins) * 60));
    return { label, remaining: clamp(100 - used), seconds, resetsAt: num(value.reset_at ?? value.resets_at ?? value.resetsAt) };
  };
  const findWindows = data => {
    const candidates = [data?.rate_limit, data?.rate_limits, data?.rateLimits, data?.rate_limits?.codex,
      data?.rateLimitsByLimitId?.codex, data];
    for (const item of candidates) {
      if (!item || typeof item !== 'object') continue;
      const primary = windowData(item.primary_window ?? item.primaryWindow ?? item.primary, '5 小时');
      const secondary = windowData(item.secondary_window ?? item.secondaryWindow ?? item.secondary, '每周');
      const windows = [primary, secondary].filter(Boolean);
      if (windows.length) return windows;
    }
    return [];
  };
  const resetText = seconds => {
    if (!seconds) return '';
    const ms = seconds < 1e12 ? seconds * 1000 : seconds;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? '' : ` · ${date.toLocaleString('zh-CN', {month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})} 重置`;
  };
  const dateText = value => {
    const n = num(value); if (!n) return '';
    const date = new Date(n < 1e12 ? n * 1000 : n);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
  };
  const renderPopup = (body, windows) => {
    popupWindows.replaceChildren();
    for (const item of windows) {
      const column = document.createElement('div'); column.className = 'popup-window';
      const label = document.createElement('div'); label.className = 'popup-label'; label.textContent = item.label;
      const percent = document.createElement('div'); percent.className = 'popup-percent'; percent.textContent = item.unavailable ? '—' : `${item.remaining}%`;
      const reset = document.createElement('div'); reset.className = 'popup-reset';
      reset.textContent = item.resetsAt ? `${dateText(item.resetsAt)} 重置` : '重置时间暂不可用';
      column.append(label,percent,reset); popupWindows.append(column);
    }
    const source = body?.reset_credits ?? body?.resetCredits ?? body?.rate_limit_reset_credits ?? body?.credits ?? {};
    const count = num(source.available ?? source.available_count ?? source.count ?? source.remaining);
    const expiry = dateText(source.next_expiry ?? source.nextExpiry ?? source.expires_at ?? source.expiresAt);
    root.querySelector('.reset-count').textContent = `重置卡：${count === null ? '暂无数据' : `${count} 张可用`}`;
    root.querySelector('.reset-expiry').textContent = `最近到期：${expiry || '暂无数据'}`;
  };
  const showStatus = (message, link = true) => {
    status.replaceChildren(document.createTextNode(message));
    if (link) {
      status.append(document.createTextNode(' · '));
      const a = document.createElement('a');
      a.href = usageUrl;
      a.textContent = '查看官方用量';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      status.append(a);
    }
  };
  const render = windows => {
    meters.replaceChildren();
    const visibleWindows = windows.length ? windows : [
      { label: '5 小时', remaining: 0, unavailable: true },
      { label: '每周', remaining: 0, unavailable: true }
    ];
    for (const item of visibleWindows) {
      const meter = document.createElement('div');
      meter.className = 'meter';
      meter.setAttribute('role','meter');
      meter.setAttribute('aria-label', `${item.label}剩余额度`);
      meter.setAttribute('aria-valuemin','0');
      meter.setAttribute('aria-valuemax','100');
      meter.setAttribute('aria-valuenow',String(item.remaining));
      meter.title = item.unavailable ? '额度暂不可用，请打开官方用量页面' : `${item.label}剩余 ${item.remaining}%${resetText(item.resetsAt)}`;
      const ring = document.createElement('span'); ring.className = 'ring';
      ring.style.setProperty('--value',item.remaining);
      const copy = document.createElement('span'); copy.className = 'copy';
      const label = document.createElement('span'); label.className = 'label'; label.textContent = item.label;
      const percent = document.createElement('span'); percent.className = 'percent'; percent.textContent = item.unavailable ? '—' : `${item.remaining}%`;
      copy.append(label,percent); meter.append(ring,copy); meters.append(meter);
    }
  };
  const refresh = async () => {
    if (loading || !host.isConnected) return;
    loading = true;
    showStatus('正在读取');
    try {
      let body = pageBody;
      let lastError = '';
      for (const endpoint of endpoints) {
        let response = await fetch(endpoint, { credentials: 'include', cache: 'no-store' });
        if (!response.ok) {
          response = await fetch(endpoint, {
            credentials: 'include', cache: 'no-store',
            headers: { accept: 'application/json', 'OpenAI-Beta': 'codex-1', originator: 'codex_cli_rs' }
          });
        }
        if (!response.ok) { lastError = `HTTP ${response.status}`; continue; }
        body = await response.json();
        if (findWindows(body).length) break;
      }
      if (!body) throw new Error(lastError || 'usage unavailable');
      const windows = findWindows(body);
      render(windows);
      renderPopup(body, windows.length ? windows : [{label:'5h额度',unavailable:true},{label:'周额度',unavailable:true}]);
      showStatus(windows.length ? `更新于 ${new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}` : '当前账户暂无可读取的额度');
    } catch {
      render([]);
      showStatus('读取失败或需要登录');
    } finally { loading = false; }
  };
  document.addEventListener('codex-usage-response', event => {
    pageBody = event.detail;
    if (host.isConnected) {
      const windows = findWindows(pageBody);
      if (windows.length) {
        render(windows);
        renderPopup(pageBody, windows);
        showStatus(`更新于 ${new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}`);
      }
    }
  });
  const place = () => {
    const isChatgpt = location.hostname === 'chatgpt.com' && !/^\/(auth|login|logout)(\/|$)/.test(location.pathname);
    if (!isChatgpt) { host.remove(); return; }
    if (!host.isConnected) document.documentElement.append(host);
    const controls = [...document.querySelectorAll('button,[role="button"]')]
      .map(el => ({ el, rect: el.getBoundingClientRect() }))
      .filter(({ rect }) => rect.width >= 28 && rect.width <= 72 && rect.height >= 28 && rect.height <= 72 &&
        rect.bottom > innerHeight - 180 && rect.right <= innerWidth + 1 && rect.left >= -1)
      .sort((a, b) => b.rect.right - a.rect.right);
    const arrow = controls[0]?.rect;
    if (arrow) {
      const width = host.offsetWidth || 160;
      const height = host.offsetHeight || 28;
      host.style.left = `${Math.max(8, Math.round(arrow.left - width - 8))}px`;
      host.style.right = 'auto';
      host.style.bottom = 'auto';
      host.style.top = `${Math.round(arrow.top + (arrow.height - height) / 2)}px`;
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let anchor = null;
    let fallback = null;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue?.trim() || '';
      if (/^(Brantley H|Plus)$/.test(text)) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (rect.width && rect.height && rect.bottom > innerHeight - 180) {
          if (text === 'Brantley H') anchor = rect;
          else if (!fallback) fallback = rect;
        }
      }
    }
    anchor ||= fallback;
    if (anchor && controls.length) {
      const rowArrow = controls.slice().sort((a, b) =>
        Math.abs((a.rect.top + a.rect.height / 2) - (anchor.top + anchor.height / 2)) -
        Math.abs((b.rect.top + b.rect.height / 2) - (anchor.top + anchor.height / 2)))[0].rect;
      const width = host.offsetWidth || 160;
      const height = host.offsetHeight || 28;
      host.style.left = `${Math.max(8, Math.round(rowArrow.left - width - 8))}px`;
      host.style.right = 'auto';
      host.style.bottom = 'auto';
      host.style.top = `${Math.round(rowArrow.top + (rowArrow.height - height) / 2)}px`;
    }
    if (!arrow && anchor) {
      const height = host.offsetHeight || 30;
      host.style.left = `${Math.max(8, Math.round(anchor.right + 10))}px`;
      host.style.right = 'auto';
      host.style.bottom = 'auto';
      host.style.top = `${Math.round(anchor.top + (anchor.height - height) / 2)}px`;
    }
    const hostRect = host.getBoundingClientRect();
    const popupWidth = popup.offsetWidth || 300;
    const popupHeight = popup.offsetHeight || 190;
    popup.style.left = `${Math.max(8, Math.round(hostRect.left - 20))}px`;
    popup.style.top = `${Math.max(8, Math.round(hostRect.top - popupHeight - 8))}px`;
    if (!host.dataset.started) { host.dataset.started = 'true'; refresh(); }
  };
  root.querySelector('.refresh').addEventListener('click', refresh);
  root.querySelector('.toggle').addEventListener('click', event => {
    card.classList.toggle('collapsed');
    const collapsed = card.classList.contains('collapsed');
    event.currentTarget.textContent = collapsed ? '+' : '−';
    event.currentTarget.setAttribute('aria-label', collapsed ? '展开额度卡片' : '收起额度卡片');
  });
  place();
  setInterval(() => { place(); if (host.isConnected && !document.hidden) refresh(); }, refreshMs);
  setInterval(place, 1500);
})();
