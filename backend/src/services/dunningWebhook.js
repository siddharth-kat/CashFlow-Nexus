/**
 * Dunning webhook service — sends overdue invoice reminders to an
 * external automation endpoint (Zapier, Make, n8n, custom webhook, etc.).
 *
 * In production, replace the dummy implementation with a real HTTP call
 * to your webhook URL configured in DUNNING_WEBHOOK_URL.
 */

const WEBHOOK_URL = process.env.DUNNING_WEBHOOK_URL || '';

/**
 * Send a reminder payload for an overdue invoice.
 * Returns true if the webhook was delivered successfully.
 *
 * @param {Object} invoice - Populated Mongoose invoice document
 * @param {'3-day'|'7-day'} reminderType
 * @returns {Promise<boolean>}
 */
export async function sendReminderWebhook(invoice, reminderType) {
  const payload = {
    event: 'invoice.overdue_reminder',
    reminderType,
    timestamp: new Date().toISOString(),
    invoice: {
      id: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      total: invoice.total,
      amountPaid: invoice.amountPaid,
      balance: invoice.total - invoice.amountPaid,
      currency: invoice.currency,
      dueDate: invoice.dueDate,
      predictedDaysLate: invoice.predictedDaysLate,
      paymentRisk: invoice.paymentRisk,
    },
    customer: {
      id: invoice.customer?._id || invoice.customer,
      name: invoice.customer?.name || 'Unknown',
      email: invoice.customer?.email || '',
    },
    tenant: invoice.tenant,
  };

  // ── Dummy implementation (logs to console) ──────────────────────
  if (!WEBHOOK_URL) {
    console.log(`[Dunning] ${reminderType} reminder for ${invoice.invoiceNumber}:`, JSON.stringify(payload, null, 2));
    return true;
  }

  // ── Production implementation ──────────────────────────────────
  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      console.error(`[Dunning] Webhook returned ${res.status} for ${invoice.invoiceNumber}`);
      return false;
    }

    console.log(`[Dunning] ${reminderType} reminder sent for ${invoice.invoiceNumber}`);
    return true;
  } catch (err) {
    console.error(`[Dunning] Webhook failed for ${invoice.invoiceNumber}:`, err.message);
    return false;
  }
}
