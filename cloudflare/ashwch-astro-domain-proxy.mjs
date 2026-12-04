/**
 * Custom-domain proxy Worker for ashwch.com.
 *
 * PROBLEM
 *   Cloudflare Pages serves our Astro site correctly on its project domain
 *   (ashwch-main-site.pages.dev), but the platform normalises .html routes
 *   on the custom domain.  For example:
 *
 *     /pages/about.html  →  308 redirect to /pages/about
 *     /writing.html      →  308 redirect to /writing
 *
 *   This breaks our launch-critical URL preservation policy.  Legacy
 *   Pelican-era URLs must continue to work at their exact .html paths.
 *
 * SOLUTION
 *   A small Worker that sits in front of the custom domain and:
 *
 *     1. Intercepts .html requests and strips the extension before
 *        forwarding to the Pages origin (which serves clean paths).
 *
 *     2. Returns the Pages response as if it came from the original
 *        .html URL, preserving the URL externally.
 *
 *     3. Redirects www.ashwch.com → ashwch.com (apex canonical).
 *
 *     4. Serves our own /robots.txt directly because Cloudflare's
 *        managed Content Signals policy would otherwise replace the body
 *        on the custom domain.
 *
 * REQUEST FLOW
 *
 *   Browser:  GET /pages/about.html
 *       │
 *       ▼
 *   Worker:   strip .html → GET /pages/about (to Pages origin)
 *       │
 *       ▼
 *   Pages:    200 OK (serves the Astro HTML)
 *       │
 *       ▼
 *   Worker:   forwards response as if /pages/about.html was served
 *       │
 *       ▼
 *   Browser:  sees /pages/about.html in the address bar, gets correct HTML
 *
 * DEPLOYMENT
 *
 *   This Worker was deployed manually with local Wrangler OAuth credentials
 *   because the GitHub Actions token is scoped for Pages deploys, not
 *   Worker/route management.
 *
 *   Command:
 *     npx wrangler deploy cloudflare/ashwch-astro-domain-proxy.mjs \
 *       --name ashwch-astro-domain-proxy \
 *       --compatibility-date 2026-05-03 \
 *       --routes 'ashwch.com/*' \
 *       --routes 'www.ashwch.com/*'
 *
 *   If you recreate the Pages project or change domain routing, re-deploy
 *   this Worker or legacy .html parity will regress on the custom domain.
 */

const ROBOTS_TXT = `User-agent: *
Allow: /

Sitemap: https://ashwch.com/sitemap-index.xml
`;

const ALLOWED_MX_EVENTS = new Set(['page_view', 'outbound_click', 'page_leave']);

function cleanMixpanelEvents(input, now = Date.now()) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const raw of input.slice(0, 20)) {
    if (!raw || typeof raw !== 'object') continue;
    if (typeof raw.name !== 'string' || !ALLOWED_MX_EVENTS.has(raw.name)) continue;
    const props = {};
    const src = raw.props && typeof raw.props === 'object' ? raw.props : {};
    for (const [k, v] of Object.entries(src).slice(0, 12)) {
      if (!/^[a-z][a-z0-9_]{0,30}$/.test(k)) continue;
      if (typeof v === 'string') props[k] = v.slice(0, 160);
      else if (typeof v === 'number' && Number.isFinite(v)) props[k] = v;
      else if (typeof v === 'boolean') props[k] = v;
    }
    const ts = Number(raw.t);
    out.push({
      name: raw.name,
      props,
      t: Number.isFinite(ts) && Math.abs(now - ts) < 3_600_000 ? ts : now,
    });
  }
  return out;
}

async function forwardToMixpanel(token, distinctId, events, cf) {
  if (!token || !events.length) return;
  const payload = events.map((e) => ({
    event: e.name,
    properties: {
      token,
      distinct_id: distinctId,
      time: Math.floor(e.t / 1000),
      $insert_id: crypto.randomUUID(),
      mp_country_code: cf?.country,
      $region: cf?.region,
      $city: cf?.city,
      ...e.props,
    },
  }));
  await fetch('https://api.mixpanel.com/track?ip=0', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'text/plain' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(4000),
  }).catch(() => {});
}

async function handleTrack(request, env, ctx) {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
  }
  try {
    const text = await request.text();
    if (text.length > 8192) {
      return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
    }
    const body = JSON.parse(text);
    const id = typeof body?.id === 'string' && body.id.length <= 64 ? body.id : crypto.randomUUID();
    const events = cleanMixpanelEvents(body?.events);
    if (events.length && env?.MIXPANEL_TOKEN) {
      const work = forwardToMixpanel(env.MIXPANEL_TOKEN, id, events, request.cf);
      if (ctx?.waitUntil) ctx.waitUntil(work);
      else await work;
    }
  } catch {}
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}

function isBodylessMethod(method) {
  return method === 'GET' || method === 'HEAD';
}

function buildUpstreamUrl(requestUrl) {
  const upstream = new URL(requestUrl);
  upstream.protocol = 'https:';
  upstream.hostname = 'ashwch-main-site.pages.dev';

  if (upstream.pathname !== '/' && upstream.pathname.endsWith('.html')) {
    upstream.pathname = upstream.pathname.slice(0, -5);
  }

  return upstream;
}

async function fetchFollowingPagesRedirects(request, upstreamUrl) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('Host', 'ashwch-main-site.pages.dev');

  let currentUrl = upstreamUrl;
  let response;

  for (let redirects = 0; redirects < 5; redirects += 1) {
    response = await fetch(currentUrl.toString(), {
      method: request.method,
      headers: requestHeaders,
      body: isBodylessMethod(request.method) ? undefined : request.body,
      redirect: 'manual',
    });

    if (![301, 302, 307, 308].includes(response.status)) {
      return response;
    }

    const location = response.headers.get('Location');
    if (!location) {
      return response;
    }

    currentUrl = new URL(location, currentUrl);
    currentUrl.protocol = 'https:';
    currentUrl.hostname = 'ashwch-main-site.pages.dev';
  }

  return response;
}

export default {
  async fetch(request, env, ctx) {
    const incomingUrl = new URL(request.url);

    if (incomingUrl.hostname === 'www.ashwch.com') {
      const redirectUrl = new URL(request.url);
      redirectUrl.hostname = 'ashwch.com';
      return Response.redirect(redirectUrl.toString(), 301);
    }

    if (incomingUrl.pathname === '/t') {
      return handleTrack(request, env, ctx);
    }

    if (incomingUrl.pathname === '/robots.txt') {
      return new Response(ROBOTS_TXT, {
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, max-age=0, must-revalidate',
        },
      });
    }

    const upstreamUrl = buildUpstreamUrl(request.url);
    const response = await fetchFollowingPagesRedirects(request, upstreamUrl);

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  },
};
