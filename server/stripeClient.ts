import Stripe from 'stripe';

/**
 * Resolves Stripe credentials from one of two sources, in priority order:
 *
 *  1. Replit Connectors service  — used when REPLIT_CONNECTORS_HOSTNAME and a
 *     Replit identity token (REPL_IDENTITY or WEB_REPL_RENEWAL) are present.
 *  2. Standard environment variables — STRIPE_SECRET_KEY and
 *     STRIPE_PUBLISHABLE_KEY, suitable for any non-Replit deployment.
 *
 * Throws a descriptive error when neither source is configured.
 */
async function getCredentials(): Promise<{ secretKey: string; publishableKey: string }> {
  // ── Option 1: Replit Connectors ────────────────────────────────────────────
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
      ? 'depl ' + process.env.WEB_REPL_RENEWAL
      : null;

  if (hostname && xReplitToken) {
    const connectorName = 'stripe';
    const isProduction = process.env.REPLIT_DEPLOYMENT === '1';
    const targetEnvironment = isProduction ? 'production' : 'development';

    const fetchConnection = async (environment: string) => {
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

    if (!connection && isProduction) {
      console.warn('No production Stripe connection found, falling back to development connection');
      connection = await fetchConnection('development');
    }

    if (connection) {
      return {
        publishableKey: connection.settings.publishable,
        secretKey: connection.settings.secret,
      };
    }
  }

  // ── Option 2: Standard environment variables ──────────────────────────────
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY;

  if (secretKey && publishableKey) {
    return { secretKey, publishableKey };
  }

  throw new Error(
    'Stripe credentials not configured. ' +
    'Set STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY environment variables, ' +
    'or configure the Stripe connector on Replit.'
  );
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
