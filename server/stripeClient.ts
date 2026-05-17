import Stripe from "stripe";
import { runtimeEnv } from "./env";

const SANDBOX_REAUTH_MESSAGE =
  'Stripe sandbox connection expired. Re-authorize Stripe in your Replit account by clicking "Claim your sandbox", then try again.';

function isExpiredClaimTokenError(payload: unknown): boolean {
  const asText = JSON.stringify(payload ?? "").toLowerCase();
  return (
    asText.includes("expired claim token") ||
    asText.includes("claim your sandbox")
  );
}

async function fetchConnectorCredentials(
  environment: string,
): Promise<{ publishableKey: string; secretKey: string } | null> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? `repl ${process.env.REPL_IDENTITY}`
    : process.env.WEB_REPL_RENEWAL
      ? `depl ${process.env.WEB_REPL_RENEWAL}`
      : null;

  if (!hostname || !xReplitToken) {
    return null;
  }

  const url = new URL(`https://${hostname}/api/v2/connection`);
  url.searchParams.set("include_secrets", "true");
  url.searchParams.set("connector_names", "stripe");
  url.searchParams.set("environment", environment);

  const response = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "X-Replit-Token": xReplitToken,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (isExpiredClaimTokenError(data)) {
      throw new Error(SANDBOX_REAUTH_MESSAGE);
    }

    throw new Error(
      `Failed to fetch Stripe ${environment} connection settings (status ${response.status})`,
    );
  }

  if (isExpiredClaimTokenError(data)) {
    throw new Error(SANDBOX_REAUTH_MESSAGE);
  }

  const connection = data.items?.[0];
  if (!connection?.settings?.publishable || !connection?.settings?.secret) {
    return null;
  }

  return {
    publishableKey: connection.settings.publishable,
    secretKey: connection.settings.secret,
  };
}

async function getCredentials(): Promise<{
  publishableKey: string;
  secretKey: string;
}> {
  const envPublishableKey =
    runtimeEnv.STRIPE_PUBLISHABLE_KEY ?? runtimeEnv.VITE_STRIPE_PUBLIC_KEY;
  const envSecretKey = runtimeEnv.STRIPE_SECRET_KEY;

  if (envPublishableKey && envSecretKey) {
    return {
      publishableKey: envPublishableKey,
      secretKey: envSecretKey,
    };
  }

  const isProduction = runtimeEnv.REPLIT_DEPLOYMENT === "1";
  const targetEnvironment = isProduction ? "production" : "development";

  let connection = await fetchConnectorCredentials(targetEnvironment);
  if (!connection && isProduction) {
    connection = await fetchConnectorCredentials("development");
  }

  if (!connection) {
    throw new Error(
      "Stripe is not configured. Set STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY or connect Stripe in Replit.",
    );
  }

  return connection;
}

export async function getUncachableStripeClient() {
  const { secretKey } = await getCredentials();

  return new Stripe(secretKey, {
    apiVersion: "2025-08-27.basil" as never,
  });
}

export async function getStripePublishableKey() {
  const { publishableKey } = await getCredentials();
  return publishableKey;
}

export async function getStripeSecretKey() {
  const { secretKey } = await getCredentials();
  return secretKey;
}

type StripeSyncInstance = Awaited<ReturnType<typeof import("stripe-replit-sync")>>["StripeSync"] extends new (...args: infer _A) => infer R ? R : never;

let stripeSync: StripeSyncInstance | null = null;

export async function getStripeSync(): Promise<StripeSyncInstance> {
  if (!stripeSync) {
    const { StripeSync } = await import("stripe-replit-sync");
    const secretKey = await getStripeSecretKey();

    stripeSync = new StripeSync({
      poolConfig: {
        connectionString: runtimeEnv.DATABASE_URL,
        max: 2,
      },
      stripeSecretKey: secretKey,
    });
  }

  return stripeSync;
}
