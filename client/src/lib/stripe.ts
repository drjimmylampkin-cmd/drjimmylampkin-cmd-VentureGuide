import { loadStripe, type Stripe } from "@stripe/stripe-js";

let stripePromise: Promise<Stripe | null> | null = null;

/**
 * Returns a singleton Stripe instance initialized with the publishable key
 * fetched from the server. The first call triggers the fetch; subsequent
 * calls reuse the cached promise.
 *
 * Usage:
 *   const stripe = await getStripe();
 *   if (!stripe) { // Stripe not configured }
 */
export function getStripe(): Promise<Stripe | null> {
  if (!stripePromise) {
    stripePromise = fetch("/api/stripe/config")
      .then(async (res) => {
        if (!res.ok) {
          console.error("Failed to load Stripe config:", res.status);
          return null;
        }
        const { publishableKey } = await res.json() as { publishableKey: string };
        return loadStripe(publishableKey);
      })
      .catch((err) => {
        console.error("Error initializing Stripe:", err);
        stripePromise = null; // allow retry on next call
        return null;
      });
  }
  return stripePromise;
}
