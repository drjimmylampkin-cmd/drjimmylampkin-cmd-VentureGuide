import Stripe from 'stripe';

let connectionSettings: any;

const SANDBOX_REAUTH_MESSAGE =
  'Stripe sandbox connection expired. Re-authorize Stripe in your Replit account by clicking "Claim your sandbox", then try again.';

function isExpiredClaimTokenError(payload: unknown): boolean {
  const asText = JSON.stringify(payload ?? '').toLowerCase();
  return asText.includes('expired claim token') || asText.includes('claim your sandbox');
}

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
      ? 'depl ' + process.env.WEB_REPL_RENEWAL
      : null;

  if (!xReplitToken) {
    throw new Error('X-Replit-Token not found for repl/depl');
  }

  const connectorName = 'stripe';
  const isProduction = process.env.REPLIT_DEPLOYMENT === '1';
  const targetEnvironment = isProduction ? 'production' : 'development';

  async function fetchConnection(environment: string) {
    const url = new URL(`https://${hostname}/api/v2/connection`);
    url.searchParams.set('include_secrets', 'true');
    url.searchParams.set('connector_names', connectorName);
    url.searchParams.set('environment', environment);

    const response = await fetch(url.toString(), {
      headers: {
        'Accept': 'application/json',
        'X-Replit-Token': xReplitToken!
      }
    });

    const data = await response.json();
    const conn = data.items?.[0];
    if (conn?.settings?.publishable && conn?.settings?.secret) {
      return conn;
    }
    return null;
  }

  let connection = await fetchConnection(targetEnvironment);

  const data = await response.json();

  if (!response.ok) {
    if (isExpiredClaimTokenError(data)) {
      throw new Error(SANDBOX_REAUTH_MESSAGE);
    }

    throw new Error(
      `Failed to fetch Stripe ${targetEnvironment} connection settings (status ${response.status})`
    );
  }

  if (isExpiredClaimTokenError(data)) {
    throw new Error(SANDBOX_REAUTH_MESSAGE);
  }
  
  connectionSettings = data.items?.[0];

  if (!connection) {
    throw new Error(`Stripe connection not found (tried ${targetEnvironment}${isProduction ? ' and development' : ''})`);
  }

  return {
    publishableKey: connection.settings.publishable,
    secretKey: connection.settings.secret,
  };
}

export async function getUncachableStripeClient() {
  const { secretKey } = await getCredentials();

  return new Stripe(secretKey, {
    apiVersion: '2025-08-27.basil' as any,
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

let stripeSync: any = null;

export async function getStripeSync() {
  if (!stripeSync) {
    const { StripeSync } = await import('stripe-replit-sync');
    const secretKey = await getStripeSecretKey();

    stripeSync = new StripeSync({
      poolConfig: {
        connectionString: process.env.DATABASE_URL!,
        max: 2,
      },
      stripeSecretKey: secretKey,
    });
  }
  return stripeSync;
}
