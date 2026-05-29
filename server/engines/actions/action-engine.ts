const BLOCKED_PROTOCOLS = new Set(["javascript:", "data:", "file:"]);

/**
 * Hosts (and their subdomains) we are willing to redirect to from the
 * unified outbound endpoint. Keep this list narrow: any new partner or
 * funding/resource provider should be added explicitly so accidental or
 * AI-generated URLs to untrusted hosts can't slip through.
 */
const ALLOWED_EXTERNAL_HOST_SUFFIXES = [
  // Official government / regulatory
  "irs.gov",
  "sba.gov",
  "uspto.gov",
  "score.org",
  "sam.gov",
  "grants.gov",
  "ftc.gov",
  "sec.gov",
  "dol.gov",
  "treasury.gov",
  "usa.gov",
  "bls.gov",
  "census.gov",
  // Banking / funding partners
  "mercury.com",
  "relayfi.com",
  "bluevine.com",
  "ramp.com",
  "brex.com",
  "kiva.org",
  // Formation / compliance partners
  "northwestregisteredagent.com",
  "bizee.com",
  "alliancevirtualoffices.com",
  // Insurance / accounting / business services
  "nextinsurance.com",
  "hiscox.com",
  "waveapps.com",
  "intuit.com",
  "dnb.com",
  // Affiliate platform
  "referralrock.com",
];

export interface LinkSafetyResult {
  allowed: boolean;
  reason?: string;
  url?: URL;
  host?: string;
}

/**
 * Minimal protocol-only safety check. Use for curated rows (e.g. the
 * partners table) where an admin already vetted the host but we still
 * want to refuse javascript:/data:/file: and non-http schemes.
 */
export function validateUrlProtocol(rawUrl: string): LinkSafetyResult {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { allowed: false, reason: "Invalid URL" };
  }

  if (BLOCKED_PROTOCOLS.has(url.protocol)) {
    return {
      allowed: false,
      reason: `Blocked protocol: ${url.protocol}`,
      url,
      host: url.hostname,
    };
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    return {
      allowed: false,
      reason: `Unsupported protocol: ${url.protocol}`,
      url,
      host: url.hostname,
    };
  }

  return { allowed: true, url, host: url.hostname.toLowerCase() };
}

/**
 * Strict allowlisted-host check used by the generic /api/actions/outbound
 * route where an arbitrary AI- or client-supplied URL may show up. The
 * partner redirect uses validateUrlProtocol() instead so admin-curated
 * partner hosts don't need to be pre-registered here.
 *
 * Returns a structured result so the action route can record the decision
 * (and the reason) in outbound_link_events regardless of which path was
 * taken.
 */
export function validateOutboundUrl(rawUrl: string): LinkSafetyResult {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { allowed: false, reason: "Invalid URL" };
  }

  if (BLOCKED_PROTOCOLS.has(url.protocol)) {
    return {
      allowed: false,
      reason: `Blocked protocol: ${url.protocol}`,
      url,
      host: url.hostname,
    };
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    return {
      allowed: false,
      reason: `Unsupported protocol: ${url.protocol}`,
      url,
      host: url.hostname,
    };
  }

  const hostname = url.hostname.toLowerCase();
  const allowed = ALLOWED_EXTERNAL_HOST_SUFFIXES.some(
    (suffix) => hostname === suffix || hostname.endsWith(`.${suffix}`),
  );

  if (!allowed) {
    return {
      allowed: false,
      reason: `Destination host not allowlisted: ${hostname}`,
      url,
      host: hostname,
    };
  }

  return { allowed: true, url, host: hostname };
}

/**
 * Convenience for callers that just want the redirect URL or an error.
 * Most code paths should call validateOutboundUrl() directly so they
 * can record the safety decision in audit tables.
 */
export function buildRedirectUrl(rawUrl: string): string {
  const result = validateOutboundUrl(rawUrl);
  if (!result.allowed || !result.url) {
    throw Object.assign(new Error(result.reason ?? "URL is not allowed"), {
      status: 400,
    });
  }
  return result.url.toString();
}

/**
 * For testing / scripts only. The runtime list above is the source of truth.
 */
export function getAllowlistedHostSuffixesForTests(): readonly string[] {
  return ALLOWED_EXTERNAL_HOST_SUFFIXES;
}
