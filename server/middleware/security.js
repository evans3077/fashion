import crypto from 'node:crypto';

export const SESSION_COOKIE_NAME = 'atelier_session';
export const CSRF_COOKIE_NAME = 'atelier_csrf';

let runtimeEphemeralSecret = null;

export function resolveSessionSecret(env = process.env) {
  const configured = typeof env?.SESSION_SECRET === 'string' ? env.SESSION_SECRET.trim() : '';
  if (configured.length >= 16) {
    return configured;
  }
  if (!runtimeEphemeralSecret) {
    runtimeEphemeralSecret = crypto.randomBytes(32).toString('hex');
  }
  return runtimeEphemeralSecret;
}

export function parseCookies(cookieHeader) {
  const jar = Object.create(null);
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return jar;
  }
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      jar[key] = decodeURIComponent(rawVal);
    } catch {
      jar[key] = rawVal;
    }
  }
  return jar;
}

export function isHttpsRequest(req, env = process.env) {
  if (String(env?.COOKIE_SECURE ?? '').trim().toLowerCase() === 'true') {
    return true;
  }
  if (!req) return false;
  if (req.secure) return true;
  const proto = typeof req.get === 'function' ? req.get('x-forwarded-proto') : '';
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  return false;
}

export function buildCookieOptions(req, { env = process.env, maxAgeMs = 7 * 24 * 60 * 60 * 1000 } = {}) {
  const https = isHttpsRequest(req, env);
  const fetchSite = typeof req?.get === 'function' ? String(req.get('sec-fetch-site') || '').toLowerCase() : '';
  const sameSite = https && fetchSite === 'cross-site' ? 'None' : 'Lax';
  const secure = sameSite === 'None' ? true : https || String(env?.NODE_ENV || '').toLowerCase() === 'production';

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function getClientIp(req) {
  const xff = typeof req?.get === 'function' ? req.get('x-forwarded-for') : '';
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 128);
  }
  return String(req?.ip || req?.socket?.remoteAddress || '127.0.0.1').slice(0, 128);
}

export function timingSafeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export const DEFAULT_CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' https://js.stripe.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://api.stripe.com",
  "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self' https://aistudio.google.com https://*.google.com",
].join('; ');

export function applySecurityHeaders(env = process.env) {
  const xFrameOpt =
    typeof env?.X_FRAME_OPTIONS === 'string' && env.X_FRAME_OPTIONS.trim()
      ? env.X_FRAME_OPTIONS.trim()
      : 'SAMEORIGIN';

  return (req, res, next) => {
    res.setHeader('Content-Security-Policy', DEFAULT_CSP_DIRECTIVES);
    res.setHeader('X-Frame-Options', xFrameOpt);
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com")');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (isHttpsRequest(req, env)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  };
}

export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 30,
  keyPrefix = 'rl',
  message = 'Too many requests. Please wait before trying again.',
} = {}) {
  const buckets = new Map();

  function pruneExpired(now) {
    if (buckets.size <= 4000) return;
    for (const [k, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(k);
      }
    }
  }

  return (req, res, next) => {
    const now = Date.now();
    pruneExpired(now);
    const ip = getClientIp(req);
    const key = `${keyPrefix}:${ip}`;
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.ceil((entry.resetAt - now) / 1000);

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, resetSeconds)));
      res.status(429).json({
        error: message,
        code: 'RATE_LIMIT_EXCEEDED',
      });
      return;
    }

    next();
  };
}

export function createCsrfToken(sessionBinding = 'anon', secret = resolveSessionSecret()) {
  const nonce = crypto.randomBytes(24).toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${nonce}.${sessionBinding}`)
    .digest('base64url');
  return `${nonce}.${sig}`;
}

export function verifyCsrfTokenSignature(token, sessionBinding = 'anon', secret = resolveSessionSecret()) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const [nonce, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${nonce}.${sessionBinding}`)
    .digest('base64url');
  return timingSafeEqualStrings(sig, expectedSig);
}

function getExpectedHost(req) {
  const fwdHost = typeof req.get === 'function' ? req.get('x-forwarded-host') : '';
  const host = (fwdHost ? fwdHost.split(',')[0].trim() : '') || (typeof req.get === 'function' ? req.get('host') : '') || '';
  return String(host).toLowerCase();
}

export function issueCsrfCookie(req, res, { env = process.env, binding = 'anon', token = null } = {}) {
  const secret = resolveSessionSecret(env);
  const nextToken = token || createCsrfToken(binding, secret);
  const opts = buildCookieOptions(req, { env, maxAgeMs: 7 * 24 * 60 * 60 * 1000 });
  res.cookie(CSRF_COOKIE_NAME, nextToken, opts);
  return nextToken;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function createCsrfMiddleware({ env = process.env } = {}) {
  const secret = resolveSessionSecret(env);

  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    // Stripe webhooks verify HMAC signature over raw body instead of browser CSRF cookies
    if (req.path === '/webhooks/stripe') {
      next();
      return;
    }

    // Block cross-site requests indicated by Sec-Fetch-Site / Origin / Referer
    const secFetchSite = String(req.get('sec-fetch-site') || '').trim().toLowerCase();
    if (secFetchSite === 'cross-site') {
      res.status(403).json({
        error: 'Cross-site state-changing request rejected.',
        code: 'CSRF_CROSS_SITE',
      });
      return;
    }

    const expectedHost = getExpectedHost(req);
    const originHeader = req.get('origin');
    if (originHeader) {
      try {
        const parsedOrigin = new URL(originHeader);
        if (expectedHost && parsedOrigin.host.toLowerCase() !== expectedHost) {
          res.status(403).json({
            error: 'Cross-origin request rejected by CSRF protection.',
            code: 'CSRF_ORIGIN_MISMATCH',
          });
          return;
        }
      } catch {
        res.status(403).json({
          error: 'Invalid Origin header on state-changing request.',
          code: 'CSRF_ORIGIN_MISMATCH',
        });
        return;
      }
    } else {
      const refererHeader = req.get('referer');
      if (refererHeader) {
        try {
          const parsedRef = new URL(refererHeader);
          if (expectedHost && parsedRef.host.toLowerCase() !== expectedHost) {
            res.status(403).json({
              error: 'Cross-origin Referer rejected by CSRF protection.',
              code: 'CSRF_ORIGIN_MISMATCH',
            });
            return;
          }
        } catch {
          res.status(403).json({
            error: 'Invalid Referer header on state-changing request.',
            code: 'CSRF_ORIGIN_MISMATCH',
          });
          return;
        }
      }
    }

    const cookies = parseCookies(req.headers.cookie);
    const sessionCookie = cookies[SESSION_COOKIE_NAME] || '';
    const csrfCookie = cookies[CSRF_COOKIE_NAME] || '';
    const csrfHeader = String(req.get('x-csrf-token') || '').trim();

    const requiresExplicitToken =
      Boolean(sessionCookie) ||
      Boolean(csrfCookie) ||
      req.path.startsWith('/account') ||
      req.path.startsWith('/admin') ||
      req.path === '/auth/logout' ||
      req.path === '/auth/bootstrap-admin';

    if (!requiresExplicitToken) {
      next();
      return;
    }

    if (!csrfHeader) {
      res.status(403).json({
        error: 'Missing X-CSRF-Token header.',
        code: 'CSRF_TOKEN_MISSING',
      });
      return;
    }

    // If an active authenticated session exists, match against session-bound CSRF secret or signed cookie
    if (req.authSession && req.authSession.csrfToken) {
      const matchesSession = timingSafeEqualStrings(csrfHeader, req.authSession.csrfToken);
      const matchesCookieAndSig =
        Boolean(csrfCookie) &&
        timingSafeEqualStrings(csrfHeader, csrfCookie) &&
        verifyCsrfTokenSignature(csrfHeader, String(req.user?.id || 'anon'), secret);

      if (!matchesSession && !matchesCookieAndSig) {
        res.status(403).json({
          error: 'Invalid or expired CSRF token.',
          code: 'CSRF_INVALID',
        });
        return;
      }
      next();
      return;
    }

    // Guest or pre-session browser request holding atelier_csrf cookie
    if (!csrfCookie || !timingSafeEqualStrings(csrfHeader, csrfCookie) || !verifyCsrfTokenSignature(csrfHeader, 'anon', secret)) {
      res.status(403).json({
        error: 'Invalid CSRF token.',
        code: 'CSRF_INVALID',
      });
      return;
    }

    next();
  };
}
