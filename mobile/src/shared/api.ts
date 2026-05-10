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

export const WEB_BASE_URL = normalizeUrl(
  expoExtra.webUrl || "https://ventureguide.com",
);
export const PRIVACY_URL = expoExtra.privacyUrl || `${WEB_BASE_URL}/privacy`;
export const TERMS_URL = expoExtra.termsUrl || `${WEB_BASE_URL}/terms`;

const getBaseUrl = (): string => {
  if (__DEV__) {
    if (Platform.OS === "android") {
      return "http://10.0.2.2:5000";
    }
    return "http://localhost:5000";
  }

  return normalizeUrl(expoExtra.apiUrl || WEB_BASE_URL);
};

export const API_BASE_URL = getBaseUrl();

export async function apiRequest<T>(
  method: string,
  endpoint: string,
  data?: unknown,
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  const config: RequestInit = {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
  };

  const response = await fetch(url, config);

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`${response.status}: ${errorText || response.statusText}`);
  }

  if (response.headers.get("content-type")?.includes("application/json")) {
    return response.json();
  }

  return response.text() as unknown as T;
}

export async function streamingRequest(
  endpoint: string,
  data: unknown,
  onChunk: (chunk: string) => void,
): Promise<void> {
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`${response.status}: ${response.statusText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const text = decoder.decode(value);
    const lines = text.split("\n");

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        try {
          const json = JSON.parse(line.slice(6));
          if (json.content) {
            onChunk(json.content);
          }
        } catch (parseError) {
          console.warn("api: dropped malformed SSE chunk", parseError);
        }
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
