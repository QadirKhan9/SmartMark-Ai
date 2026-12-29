const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

export interface ParsedUrlResult {
  valid: boolean;
  url: string;
  normalizedUrl: string;
  domain: string;
  error?: string;
}

/**
 * Validates and normalizes a bookmark URL.
 * Rejects unsafe schemes (e.g. javascript:, data:) and preserves query parameters
 * per PRD Section 7.3.
 */
export function validateAndNormalizeUrl(rawUrl: string): ParsedUrlResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      url: "",
      normalizedUrl: "",
      domain: "",
      error: "URL is required.",
    };
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      url: trimmed,
      normalizedUrl: "",
      domain: "",
      error: "Please enter a valid URL.",
    };
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return {
      valid: false,
      url: trimmed,
      normalizedUrl: "",
      domain: "",
      error: `Unsupported URL scheme "${parsed.protocol}". Only http and https are allowed.`,
    };
  }

  const domain = parsed.hostname.replace(/^www\./i, "").toLowerCase();
  // Normalize protocol + lowercase hostname, strip trailing slash on root path only, keep query params
  const normalizedPathname =
    parsed.pathname === "/" && !parsed.search ? "" : parsed.pathname;
  const normalizedUrl = `${parsed.protocol}//${parsed.hostname.toLowerCase()}${parsed.port ? `:${parsed.port}` : ""}${normalizedPathname}${parsed.search}`;

  return {
    valid: true,
    url: parsed.toString(),
    normalizedUrl,
    domain,
  };
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ALLOWED_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}
