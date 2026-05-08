/**
 * Dunning cron job — runs daily at 09:00 AM and checks for unpaid invoices
 * that are exactly 3 days or 7 days past their due date.
 *
 * For each matching invoice, it calls sendReminderWebhook() and records
 * the reminder in the invoice's dunningReminders array to prevent duplicates.
 */

import cron from 'node-cron';
import { Invoice } from '../models/Invoice.js';
import { sendReminderWebhook } from '../services/dunningWebhook.js';

/**
 * Build a date range representing "exactly N days ago" (full 24-hour window).
 */
function daysAgoRange(n) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - n);

  const end = new Date(start);
  end.setHours(23, 59, 59, 999);

  return { start, end };
}

/**
 * Process overdue invoices for a given reminder threshold.
 */
async function processReminders(daysOverdue, reminderType) {
  const { start, end } = daysAgoRange(daysOverdue);

  const overdueInvoices = await Invoice.find({
    status: { $in: ['sent', 'overdue'] },
    dueDate: { $gte: start, $lte: end },
    $expr: { $lt: ['$amountPaid', '$total'] },
  }).populate('customer', 'name email');

  // Filter out invoices that already received this reminder type
  const toNotify = overdueInvoices.filter((inv) => {
    return !inv.dunningReminders?.some((r) => r.type === reminderType);
  });

  console.log(
    `[Dunning] ${reminderType}: found ${overdueInvoices.length} overdue, ` +
    `${toNotify.length} need reminders`
  );

  for (const invoice of toNotify) {
    const success = await sendReminderWebhook(invoice, reminderType);

    invoice.dunningReminders.push({
      sentAt: new Date(),
      type: reminderType,
      status: success ? 'sent' : 'failed',
    });

    if (invoice.status === 'sent') {
      invoice.status = 'overdue';
    }

    await invoice.save();
  }
}

/**
 * Execute one full dunning cycle (3-day + 7-day reminders).
 */
async function runDunningCycle() {
  console.log(`[Dunning] Starting dunning cycle at ${new Date().toISOString()}`);

  try {
    await processReminders(3, '3-day');
    await processReminders(7, '7-day');
    console.log('[Dunning] Cycle complete');
  } catch (err) {
    console.error('[Dunning] Cycle failed:', err);
  }
}

/**
 * Schedule the dunning job. Call this once from server.js after DB is connected.
 */
export function startDunningCron() {
  // Run every day at 09:00 AM server time
  cron.schedule('0 9 * * *', runDunningCycle, {
    scheduled: true,
    timezone: 'Asia/Kolkata',
  });

  console.log('[Dunning] Cron job scheduled — daily at 09:00 IST');
}

// Export for manual/testing use
export { runDunningCycle };
