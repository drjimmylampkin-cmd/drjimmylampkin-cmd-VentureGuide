import type { Express, Request, Response } from "express";
import { stripeService } from "../stripeService";
import { getStripePublishableKey } from "../stripeClient";

export function registerStripeRoutes(app: Express): void {
  app.get("/api/stripe/config", async (_req: Request, res: Response) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (error) {
      console.error("Error getting Stripe config:", error);
      res.status(500).json({ error: "Failed to get Stripe configuration" });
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
      const { priceId, email } = req.body;
      
      if (!priceId) {
        return res.status(400).json({ error: "Price ID is required" });
      }

      let customerId: string;
      
      if (email) {
        const existingCustomer = await stripeService.getCustomerByEmail(email);
        if (existingCustomer) {
          customerId = existingCustomer.id as string;
        } else {
          const newCustomer = await stripeService.createCustomer(email);
          customerId = newCustomer.id;
        }
      } else {
        const newCustomer = await stripeService.createCustomer('guest@ventureguide.com');
        customerId = newCustomer.id;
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
      res.status(500).json({ error: "Failed to create checkout session" });
    }
  });

  app.post("/api/customer-portal", async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const customer = await stripeService.getCustomerByEmail(email);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }

      const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0] || req.get('host')}`;
      
      const session = await stripeService.createCustomerPortalSession(
        customer.id as string,
        `${baseUrl}/pricing`
      );

      res.json({ url: session.url });
    } catch (error) {
      console.error("Error creating customer portal session:", error);
      res.status(500).json({ error: "Failed to create customer portal session" });
    }
  });

  app.get("/api/subscription/status", async (req: Request, res: Response) => {
    try {
      const email = req.query.email as string;
      
      if (!email) {
        return res.json({ hasActiveSubscription: false });
      }

      const customer = await stripeService.getCustomerByEmail(email);
      if (!customer) {
        return res.json({ hasActiveSubscription: false });
      }

      const subscription = await stripeService.getActiveSubscriptionByCustomer(customer.id as string);
      
      res.json({ 
        hasActiveSubscription: !!subscription,
        subscription: subscription || null
      });
    } catch (error) {
      console.error("Error checking subscription status:", error);
      res.status(500).json({ error: "Failed to check subscription status" });
    }
  });
}
