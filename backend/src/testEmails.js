import 'dotenv/config';
import { createTestTransport, sendDunningEmail, sendSellerDigestEmail } from './services/emailService.js';

async function run() {
  console.log('Setting up test email transport...');
  await createTestTransport();

  const sampleInvoice = {
    invoiceNumber: 'INV-00001',
    dueDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    total: 10602.30,
    amountPaid: 0,
    customer: { name: 'Acme Corp' }
  };

  console.log('\nSending Sample Customer Email...');
  const customerResult = await sendDunningEmail({
    to: 'customer@example.com',
    invoice: sampleInvoice,
    reminderType: '3-day'
  });
  console.log('✅ Customer Email Preview URL: ' + customerResult.previewUrl);

  const sampleTenant = { name: 'Space X' };
  const overdueInvoices = [
    sampleInvoice,
    {
      invoiceNumber: 'INV-00002',
      dueDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      total: 5000,
      amountPaid: 1000,
      customer: { name: 'Tech Solutions India' }
    }
  ];

  console.log('\nSending Sample Seller Digest Email...');
  const sellerResult = await sendSellerDigestEmail({
    to: 'seller@example.com',
    tenant: sampleTenant,
    overdueInvoices: overdueInvoices
  });
  console.log('✅ Seller Digest Preview URL: ' + sellerResult.previewUrl);

  process.exit(0);
}

run().catch(console.error);
