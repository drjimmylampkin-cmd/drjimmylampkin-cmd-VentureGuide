export type VerificationStatus = "verified" | "unverified" | "rejected";

export type VerificationMethod =
  | "http_head"
  | "http_get"
  | "manual"
  | "curated_seed";

export interface SourceVerificationResult {
  url: string;
  verificationStatus: VerificationStatus;
  verificationMethod: VerificationMethod;
  statusCode?: number;
  finalUrl?: string;
  error?: string;
  verifiedAt: string;
}

const HEAD_TIMEOUT_MS = 8_000;
const GET_TIMEOUT_MS = 10_000;

/**
 * Verify that a URL referenced by AI-generated content actually resolves.
 *
 * The verifier is the gatekeeper between "AI proposed this URL" and "we
 * stored it as live, official content." It does not validate semantic
 * accuracy — only reachability. Callers should still apply trusted-domain
 * filtering and human review where appropriate.
 */
export async function verifyPublicUrl(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SourceVerificationResult> {
  const verifiedAt = new Date().toISOString();

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {
      url,
      verificationStatus: "rejected",
      verificationMethod: "http_head",
      error: "Invalid URL",
      verifiedAt,
    };
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return {
      url,
      verificationStatus: "rejected",
      verificationMethod: "http_head",
      error: "Unsupported URL protocol",
      verifiedAt,
    };
  }

  try {
    const head = await fetchImpl(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(HEAD_TIMEOUT_MS),
    });
    return {
      url,
      verificationStatus: head.ok ? "verified" : "unverified",
      verificationMethod: "http_head",
      statusCode: head.status,
      finalUrl: head.url,
      verifiedAt,
    };
  } catch (headError) {
    // Some hosts return 405 on HEAD or block it entirely. Fall back to GET.
    try {
      const get = await fetchImpl(url, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(GET_TIMEOUT_MS),
      });
      return {
        url,
        verificationStatus: get.ok ? "verified" : "unverified",
        verificationMethod: "http_get",
        statusCode: get.status,
        finalUrl: get.url,
        verifiedAt,
      };
    } catch (getError) {
      return {
        url,
        verificationStatus: "unverified",
        verificationMethod: "http_get",
        error:
          getError instanceof Error
            ? getError.message
            : headError instanceof Error
              ? headError.message
              : "URL verification failed",
        verifiedAt,
      };
    }
  }
}

/**
 * Verify a batch of URLs concurrently. Bounded by `maxConcurrent` so we
 * don't open thousands of sockets at once when refresh jobs grow.
 */
export async function verifyPublicUrls(
  urls: string[],
  options: { maxConcurrent?: number; fetchImpl?: typeof fetch } = {},
): Promise<SourceVerificationResult[]> {
  const maxConcurrent = Math.max(1, options.maxConcurrent ?? 4);
  const fetchImpl = options.fetchImpl ?? fetch;
  const results: SourceVerificationResult[] = new Array(urls.length);

  let cursor = 0;
  async function worker(): Promise<void> {
    while (true) {
      const index = cursor++;
      if (index >= urls.length) return;
      results[index] = await verifyPublicUrl(urls[index], fetchImpl);
    }
  }

  const workers = Array.from(
    { length: Math.min(maxConcurrent, urls.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}
