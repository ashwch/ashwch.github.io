// First-party anonymous event tracker for ashwch.com (/t -> Mixpanel with ip=0).
(() => {
  if (location.hostname !== 'ashwch.com') return;

  let anon = null;
  try {
    anon = localStorage.getItem('ashwch-anon');
    if (!anon) {
      anon = crypto.randomUUID();
      localStorage.setItem('ashwch-anon', anon);
    }
  } catch {
    anon = 'no-storage-' + Math.random().toString(36).slice(2, 10);
  }

  const queue = [];
  let timer = null;

  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!queue.length) return;
    const body = JSON.stringify({ id: anon, events: queue.splice(0, 20) });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/t', new Blob([body], { type: 'application/json' }));
      } else {
        fetch('/t', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
      }
    } catch {}
  };

  const track = (name, props = {}) => {
    queue.push({ name, props, t: Date.now() });
    if (!timer) timer = setTimeout(flush, 600);
  };

  const refHost = (() => {
    try {
      return document.referrer ? new URL(document.referrer).hostname : 'direct';
    } catch {
      return 'direct';
    }
  })();

  const width = innerWidth < 600 ? 'phone' : innerWidth < 1000 ? 'tablet' : 'desktop';
  track('page_view', {
    path: location.pathname,
    title: (document.title || '').slice(0, 120),
    from: refHost,
    width,
  });

  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || !a.host || a.host === location.host) return;
    track('outbound_click', {
      host: a.host.replace(/^www\./, ''),
      to_path: (a.pathname || '/').slice(0, 120),
      from_path: location.pathname,
    });
  });

  let deepest = 0;
  let shownFor = 0;
  let shownAt = document.hidden ? 0 : Date.now();
  let left = false;

  const updateDepth = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    deepest = Math.max(deepest, h > 0 ? Math.min(100, Math.round((scrollY / h) * 100)) : 100);
  };
  addEventListener('scroll', updateDepth, { passive: true });
  updateDepth();

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      shownAt = Date.now();
      return;
    }
    shownFor += shownAt ? Date.now() - shownAt : 0;
    shownAt = 0;
    if (!left) {
      left = true;
      track('page_leave', {
        path: location.pathname,
        seconds: Math.round(shownFor / 1000),
        depth: Math.round(deepest / 25) * 25,
      });
    }
    flush();
  });
  addEventListener('pagehide', flush);
})();
