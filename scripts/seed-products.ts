import { getUncachableStripeClient } from '../server/stripeClient';

async function createProducts() {
  try {
    const stripe = await getUncachableStripeClient();

    console.log('Creating VentureGuide Pro product and price in Stripe...');

    const existingProducts = await stripe.products.search({
      query: "name:'VentureGuide Pro' AND active:'true'"
    });

    if (existingProducts.data.length > 0) {
      console.log('VentureGuide Pro product already exists. Skipping creation.');
      console.log(`Existing product ID: ${existingProducts.data[0].id}`);
      const prices = await stripe.prices.list({ product: existingProducts.data[0].id, active: true });
      prices.data.forEach(p => {
        console.log(`  Price: ${p.id} — $${(p.unit_amount || 0) / 100}/${p.recurring?.interval}`);
      });
      return;
    }

    const product = await stripe.products.create({
      name: 'VentureGuide Pro',
      description: 'Professional business formation toolkit — AI tools, compliance tracking, document generation, and more.',
    });
    console.log(`Created product: ${product.name} (${product.id})`);

    const monthlyPrice = await stripe.prices.create({
      product: product.id,
      unit_amount: 900,
      currency: 'usd',
      recurring: { interval: 'month' },
    });
    console.log(`Created monthly price: $9.00/month (${monthlyPrice.id})`);

    console.log('VentureGuide Pro product and price created successfully!');
    console.log('Webhooks will sync this data to your database automatically.');
  } catch (error: any) {
    console.error('Error creating products:', error.message);
    process.exit(1);
  }
}

createProducts();
