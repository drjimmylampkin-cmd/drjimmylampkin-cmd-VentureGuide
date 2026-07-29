import { Platform } from "react-native";
import Constants from "expo-constants";

const expoExtra = (Constants.expoConfig?.extra ?? {}) as {
  apiUrl?: string;
  webUrl?: string;
  privacyUrl?: string;
  termsUrl?: string;
  eas?: { projectId?: string };
};

const normalizeUrl = (value: string): string => value.replace(/\/$/, "");

const envApiUrl = process.env.EXPO_PUBLIC_API_URL;
const envWebUrl = process.env.EXPO_PUBLIC_WEB_URL;
const envPrivacyUrl = process.env.EXPO_PUBLIC_PRIVACY_URL;
const envTermsUrl = process.env.EXPO_PUBLIC_TERMS_URL;

export const WEB_BASE_URL = normalizeUrl(
  envWebUrl || expoExtra.webUrl || "https://ventureguide.com",
);
export const PRIVACY_URL =
  envPrivacyUrl || expoExtra.privacyUrl || `${WEB_BASE_URL}/privacy`;
export const TERMS_URL =
  envTermsUrl || expoExtra.termsUrl || `${WEB_BASE_URL}/terms`;

const getBaseUrl = (): string => {
  if (__DEV__) {
    if (envApiUrl) return normalizeUrl(envApiUrl);
    if (Platform.OS === "android") return "http://10.0.2.2:5000";
    return "http://localhost:5000";
  }
  return normalizeUrl(envApiUrl || expoExtra.apiUrl || WEB_BASE_URL);
};

export const API_BASE_URL = getBaseUrl();

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function getErrorDetails(payload: unknown): {
  message?: string;
  code?: string;
} {
  if (!payload || typeof payload !== "object") return {};
  const value = payload as {
    error?: string | { message?: string; code?: string };
    message?: string;
    code?: string;
  };
  if (typeof value.error === "string") {
    return { message: value.error, code: value.code };
  }
  if (value.error && typeof value.error === "object") {
    return {
      message: value.error.message,
      code: value.error.code ?? value.code,
    };
  }
  return { message: value.message, code: value.code };
}

export async function apiRequest<T>(
  method: string,
  endpoint: string,
  data?: unknown,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-VentureGuide-Client": "mobile",
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    credentials: "include",
  });

  const isJson = response.headers
    .get("content-type")
    ?.includes("application/json");
  const payload = isJson
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const details = getErrorDetails(payload);
    throw new ApiError(
      details.message || response.statusText || "Request failed",
      response.status,
      details.code,
    );
  }

  return payload as T;
}

export async function streamingRequest(
  endpoint: string,
  data: unknown,
  onChunk: (chunk: string) => void,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      "X-VentureGuide-Client": "mobile",
    },
    body: JSON.stringify(data),
    credentials: "include",
  });

  if (!response.ok) {
    throw new ApiError(
      response.statusText || "Streaming request failed",
      response.status,
    );
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = decoder.decode(value).split("\n");
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const json = JSON.parse(line.slice(6));
        if (json.content) onChunk(json.content);
      } catch (parseError) {
        console.warn("api: dropped malformed SSE chunk", parseError);
      }
    }
  }
}

export const api = {
  get: <T>(endpoint: string) => apiRequest<T>("GET", endpoint),
  post: <T>(endpoint: string, data: unknown) =>
    apiRequest<T>("POST", endpoint, data),
  put: <T>(endpoint: string, data: unknown) =>
    apiRequest<T>("PUT", endpoint, data),
  delete: <T>(endpoint: string) => apiRequest<T>("DELETE", endpoint),
};
