import { getUncachableStripeClient } from './stripeClient';

async function createProducts() {
  const stripe = await getUncachableStripeClient();

  console.log('Creating VentureGuide Pro subscription product...');

  const existingProducts = await stripe.products.search({ 
    query: "name:'VentureGuide Pro'" 
  });

  if (existingProducts.data.length > 0) {
    console.log('VentureGuide Pro product already exists:', existingProducts.data[0].id);
    const existingPrices = await stripe.prices.list({
      product: existingProducts.data[0].id,
      active: true,
    });
    if (existingPrices.data.length > 0) {
      console.log('Price already exists:', existingPrices.data[0].id);
      return;
    }
  }

  const product = await stripe.products.create({
    name: 'VentureGuide Pro',
    description: 'Premium business formation guidance with priority support, advanced AI assistance, and exclusive resources.',
    metadata: {
      tier: 'pro',
      features: 'priority_support,advanced_ai,exclusive_resources,document_templates,compliance_alerts'
    }
  });

  console.log('Created product:', product.id);

  const monthlyPrice = await stripe.prices.create({
    product: product.id,
    unit_amount: 999,
    currency: 'usd',
    recurring: { interval: 'month' },
    metadata: {
      plan: 'monthly'
    }
  });

  console.log('Created monthly price:', monthlyPrice.id, '($9.99/month)');

  console.log('\n=== Product Created Successfully ===');
  console.log('Product ID:', product.id);
  console.log('Monthly Price ID:', monthlyPrice.id);
  console.log('Price: $9.99/month');
}

createProducts().catch(console.error);
