import type { Express, Request, Response } from "express";
import { stripeService } from "../stripeService";
import { getStripePublishableKey } from "../stripeClient";
import { getUserById } from "../auth";
import { getSessionUserId } from "./auth";

export function registerStripeRoutes(app: Express): void {
  const getStripeErrorMessage = (error: unknown, fallback: string): string => {
    if (error instanceof Error && error.message.toLowerCase().includes("claim your sandbox")) {
      return error.message;
    }
    return fallback;
  };

  app.get("/api/stripe/config", async (_req: Request, res: Response) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (error) {
      console.error("Error getting Stripe config:", error);
      res.status(500).json({ error: getStripeErrorMessage(error, "Failed to get Stripe configuration") });
    }
  });

  app.get("/api/products", async (_req: Request, res: Response) => {
    try {
      const rows = await stripeService.listProductsWithPrices();
      
      const productsMap = new Map<string, any>();
      for (const row of rows as any[]) {
        if (!productsMap.has(row.product_id)) {
          productsMap.set(row.product_id, {
            id: row.product_id,
            name: row.product_name,
            description: row.product_description,
            active: row.product_active,
            metadata: row.product_metadata,
            prices: []
          });
        }
        if (row.price_id) {
          productsMap.get(row.product_id).prices.push({
            id: row.price_id,
            unit_amount: row.unit_amount,
            currency: row.currency,
            recurring: row.recurring,
            active: row.price_active,
          });
        }
      }

      res.json({ data: Array.from(productsMap.values()) });
    } catch (error) {
      console.error("Error fetching products:", error);
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  app.post("/api/checkout", async (req: Request, res: Response) => {
    try {
      const { priceId } = req.body;
      
      if (!priceId) {
        return res.status(400).json({ error: "Price ID is required" });
      }

      let checkoutEmail: string | null = null;
      const userId = getSessionUserId(req);
      if (userId) {
        const user = await getUserById(userId);
        if (user) {
          checkoutEmail = user.email;
        }
      }
      if (!checkoutEmail) {
        checkoutEmail = req.body.email || null;
      }

      let customerId: string;
      
      if (checkoutEmail) {
        const existingCustomer = await stripeService.getCustomerByEmail(checkoutEmail);
        if (existingCustomer) {
          customerId = existingCustomer.id as string;
        } else {
          const newCustomer = await stripeService.createCustomer(checkoutEmail);
          customerId = newCustomer.id;
        }
      } else {
        return res.status(400).json({ error: "Please log in or provide an email to subscribe" });
      }

      const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0] || req.get('host')}`;
      
      const session = await stripeService.createCheckoutSession(
        customerId,
        priceId,
        `${baseUrl}/pricing?success=true`,
        `${baseUrl}/pricing?canceled=true`
      );

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ error: getStripeErrorMessage(error, "Failed to create checkout session") });
    }
  });

  app.post("/api/customer-portal", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const user = await getUserById(userId);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      const customer = await stripeService.getCustomerByEmail(user.email);
      if (!customer) {
        return res.status(404).json({ error: "No subscription found for this account" });
      }

      const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0] || req.get('host')}`;
      
      const session = await stripeService.createCustomerPortalSession(
        customer.id as string,
        `${baseUrl}/pricing`
      );

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating customer portal session:", error);
      res.status(500).json({ error: getStripeErrorMessage(error, "Failed to create customer portal session") });
    }
  });

  app.get("/api/subscription/status", async (req: Request, res: Response) => {
    try {
      const userId = getSessionUserId(req);
      if (!userId) {
        return res.json({ hasActiveSubscription: false });
      }

      const user = await getUserById(userId);
      if (!user) {
        return res.json({ hasActiveSubscription: false });
      }

      const customer = await stripeService.getCustomerByEmail(user.email);
      if (!customer) {
        return res.json({ hasActiveSubscription: false });
      }

      const subscription = await stripeService.getActiveSubscriptionByCustomer(customer.id as string);
      
      res.json({ 
        hasActiveSubscription: !!subscription,
      });
    } catch (error) {
      console.error("Error checking subscription status:", error);
      res.status(500).json({ error: getStripeErrorMessage(error, "Failed to check subscription status") });
    }
  });
}
