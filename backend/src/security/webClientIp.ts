import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { RequestHandler } from 'express';

/**
 * The website calls this API from its own server, so without this every visitor
 * would share that server's address, and one rate-limit bucket. Its address is
 * taken from a header only when the request proves it is the website, with a
 * secret both sides hold (WEB_PROXY_SECRET). Anyone else's header is ignored.
 */
export function webClientIp(secret = process.env.WEB_PROXY_SECRET ?? ''): RequestHandler {
  const expected = Buffer.from(secret);
  return (req, _res, next) => {
    const given = Buffer.from(req.get('x-web-proxy-secret') ?? '');
    const ip = req.get('x-web-client-ip') ?? '';
    if (expected.length >= 32 && given.length === expected.length && timingSafeEqual(given, expected) && isIP(ip))
      Object.defineProperty(req, 'ip', { value: ip, configurable: true });
    next();
  };
}
