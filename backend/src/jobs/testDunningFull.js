/**
 * Full dunning test:
 *   1. Finds a recent invoice and backdates its dueDate to 3 days ago
 *   2. Sets its status to 'sent' (eligible for dunning)
 *   3. Runs the dunning cycle
 *   4. Restores the original invoice values
 *
 * Run: node src/jobs/testDunningFull.js
 */

import 'dotenv/config';
import { connectDB } from '../config/db.js';
import { Invoice } from '../models/Invoice.js';
import '../models/Customer.js';
import { runDunningCycle } from './dunningCron.js';

async function main() {
  await connectDB();

  const invoice = await Invoice.findOne().sort({ createdAt: -1 }).populate('customer');
  if (!invoice) {
    console.log('No invoices found. Create one first via the frontend.');
    process.exit(1);
  }

  // Save originals so we can restore
  const originalDueDate = invoice.dueDate;
  const originalStatus = invoice.status;
  const originalReminders = [...invoice.dunningReminders];

  console.log(`\nUsing invoice: ${invoice.invoiceNumber}`);
  console.log(`  Customer: ${invoice.customer?.name || 'Unknown'}`);
  console.log(`  Total: INR ${invoice.total}`);
  console.log(`  Original due date: ${originalDueDate}`);
  console.log(`  Original status: ${originalStatus}\n`);

  // Backdate to 3 days ago and set status to 'sent'
  const threeDaysAgo = new Date();
  threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
  threeDaysAgo.setHours(12, 0, 0, 0);

  invoice.dueDate = threeDaysAgo;
  invoice.status = 'sent';
  invoice.dunningReminders = [];
  await invoice.save();

  console.log(`  Backdated dueDate to: ${threeDaysAgo.toISOString()}`);
  console.log(`  Set status to: sent`);
  console.log(`  Cleared previous reminders\n`);

  // Run dunning cycle
  console.log('='.repeat(60));
  await runDunningCycle();
  console.log('='.repeat(60));

  // Check if reminder was recorded
  const updated = await Invoice.findById(invoice._id);
  if (updated.dunningReminders.length > 0) {
    console.log('\nReminders recorded on invoice:');
    for (const r of updated.dunningReminders) {
      console.log(`  - Type: ${r.type}, Status: ${r.status}, Sent at: ${r.sentAt}`);
    }
    console.log(`  Invoice status changed to: ${updated.status}`);
  } else {
    console.log('\nNo reminders were recorded.');
  }

  // Restore original values
  updated.dueDate = originalDueDate;
  updated.status = originalStatus;
  updated.dunningReminders = originalReminders;
  await updated.save();
  console.log('\nOriginal invoice values restored.');
  console.log('\n--- Test complete! ---\n');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
