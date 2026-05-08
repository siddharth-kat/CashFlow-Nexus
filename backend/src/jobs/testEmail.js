/**
 * Send a sample dunning reminder email for testing.
 * Uses Ethereal (fake SMTP) so you can preview the email without real credentials.
 *
 * Run: node src/jobs/testEmail.js
 */

import 'dotenv/config';
import { connectDB } from '../config/db.js';
import { Invoice } from '../models/Invoice.js';
import '../models/Customer.js';
import { createTestTransport, sendDunningEmail } from '../services/emailService.js';

const RECIPIENT = 'peakyblindersgeneral@gmail.com';

async function main() {
  await connectDB();
  await createTestTransport();

  // Grab the most recent invoice to use as sample data
  let invoice = await Invoice.findOne().sort({ createdAt: -1 }).populate('customer').lean();

  if (!invoice) {
    console.log('No invoices found — using mock data');
    invoice = {
      invoiceNumber: 'INV-00001',
      total: 59000,
      amountPaid: 0,
      dueDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      currency: 'INR',
      customer: { name: 'Test Customer', email: RECIPIENT },
      predictedDaysLate: 8,
      paymentRisk: 'medium',
    };
  }

  console.log(`\nSending 3-day reminder for ${invoice.invoiceNumber} to ${RECIPIENT}...\n`);

  const result3 = await sendDunningEmail({
    to: RECIPIENT,
    invoice,
    reminderType: '3-day',
  });
  console.log(`3-day reminder sent!`);
  console.log(`  Message ID: ${result3.messageId}`);
  if (result3.previewUrl) {
    console.log(`  >> Preview URL: ${result3.previewUrl}`);
  }

  console.log(`\nSending 7-day reminder for ${invoice.invoiceNumber} to ${RECIPIENT}...\n`);

  const result7 = await sendDunningEmail({
    to: RECIPIENT,
    invoice,
    reminderType: '7-day',
  });
  console.log(`7-day reminder sent!`);
  console.log(`  Message ID: ${result7.messageId}`);
  if (result7.previewUrl) {
    console.log(`  >> Preview URL: ${result7.previewUrl}`);
  }

  console.log('\n--- Done! Open the preview URLs above in your browser to see the emails. ---\n');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
