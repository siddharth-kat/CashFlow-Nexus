/**
 * Email service for sending dunning reminder emails.
 * Uses nodemailer with SMTP config from environment variables.
 *
 * For production: set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS in .env
 * For testing: call createTestTransport() which uses Ethereal fake SMTP
 */

import nodemailer from 'nodemailer';

let transporter = null;

export function initTransport() {
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    console.log('[Email] Transport ready with SMTP credentials');
  } else {
    console.log('[Email] No SMTP credentials — use createTestTransport() for testing');
  }
  return transporter;
}

export async function createTestTransport() {
  const testAccount = await nodemailer.createTestAccount();
  transporter = nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
  console.log('[Email] Test transport ready (Ethereal)');
  return transporter;
}

function buildDunningHtml(invoice, reminderType) {
  const balance = (invoice.total - invoice.amountPaid).toFixed(2);
  const dueDate = new Date(invoice.dueDate).toLocaleDateString('en-IN', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
  const daysOverdue = reminderType === '3-day' ? 3 : 7;
  const urgency = reminderType === '7-day' ? 'URGENT: ' : '';

  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
      <div style="background: ${reminderType === '7-day' ? '#dc2626' : '#f59e0b'}; padding: 24px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 22px;">
          ${urgency}Payment Reminder
        </h1>
      </div>

      <div style="padding: 32px;">
        <p style="font-size: 16px; color: #334155; margin-bottom: 24px;">
          Dear <strong>${invoice.customer?.name || 'Customer'}</strong>,
        </p>

        <p style="font-size: 15px; color: #475569; line-height: 1.6;">
          This is a friendly reminder that your invoice is now <strong>${daysOverdue} days past due</strong>.
          Please arrange payment at your earliest convenience.
        </p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 24px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 8px 0; color: #64748b;">Invoice Number</td>
              <td style="padding: 8px 0; text-align: right; font-weight: 600; color: #1e293b;">${invoice.invoiceNumber}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #64748b;">Due Date</td>
              <td style="padding: 8px 0; text-align: right; font-weight: 600; color: #dc2626;">${dueDate}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #64748b;">Invoice Total</td>
              <td style="padding: 8px 0; text-align: right; font-weight: 600; color: #1e293b;">₹${invoice.total.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #64748b;">Amount Paid</td>
              <td style="padding: 8px 0; text-align: right; color: #16a34a;">₹${invoice.amountPaid.toFixed(2)}</td>
            </tr>
            <tr style="border-top: 2px solid #e2e8f0;">
              <td style="padding: 12px 0; color: #1e293b; font-weight: 700; font-size: 16px;">Balance Due</td>
              <td style="padding: 12px 0; text-align: right; font-weight: 700; font-size: 18px; color: #dc2626;">₹${balance}</td>
            </tr>
          </table>
        </div>

        <p style="font-size: 14px; color: #64748b; line-height: 1.6;">
          If you have already made this payment, please disregard this notice.
          For any questions, reply to this email or contact our accounts team.
        </p>

        <p style="font-size: 14px; color: #475569; margin-top: 24px;">
          Thank you,<br/>
          <strong>CashFlow Nexus</strong>
        </p>
      </div>

      <div style="background: #f1f5f9; padding: 16px; text-align: center; font-size: 12px; color: #94a3b8;">
        This is an automated reminder from CashFlow Nexus. Invoice ${invoice.invoiceNumber}.
      </div>
    </div>
  `;
}

/**
 * Send a dunning reminder email.
 * @returns {{ messageId: string, previewUrl?: string }} 
 */
export async function sendDunningEmail({ to, invoice, reminderType }) {
  if (!transporter) {
    throw new Error('Email transport not initialized. Call initTransport() or createTestTransport() first.');
  }

  const subject = reminderType === '7-day'
    ? `URGENT: Invoice ${invoice.invoiceNumber} is 7 days overdue`
    : `Payment Reminder: Invoice ${invoice.invoiceNumber} is overdue`;

  const info = await transporter.sendMail({
    from: process.env.SMTP_USER || '"CashFlow Nexus" <noreply@cashflownexus.com>',
    to,
    subject,
    html: buildDunningHtml(invoice, reminderType),
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);

  return {
    messageId: info.messageId,
    previewUrl: previewUrl || null,
  };
}

function buildSellerDigestHtml(tenant, overdueInvoices) {
  const totalOverdue = overdueInvoices.reduce((sum, inv) => sum + (inv.total - inv.amountPaid), 0);
  
  const invoiceRows = overdueInvoices.map(inv => `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${inv.invoiceNumber}</td>
      <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${inv.customer?.name || 'Customer'}</td>
      <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; color: #dc2626; text-align: right;">₹${(inv.total - inv.amountPaid).toFixed(2)}</td>
    </tr>
  `).join('');

  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
      <div style="background: #1e293b; padding: 24px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 22px;">
          Daily Outstanding Summary
        </h1>
      </div>

      <div style="padding: 32px;">
        <p style="font-size: 16px; color: #334155; margin-bottom: 24px;">
          Hello <strong>${tenant.name} Team</strong>,
        </p>

        <p style="font-size: 15px; color: #475569; line-height: 1.6;">
          Here is your daily summary of overdue invoices. You currently have <strong>${overdueInvoices.length}</strong> overdue invoices totaling <strong><span style="color: #dc2626;">₹${totalOverdue.toFixed(2)}</span></strong>.
        </p>

        <div style="margin: 24px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; text-align: left;">
            <thead>
              <tr style="background: #f8fafc;">
                <th style="padding: 12px 8px; border-bottom: 2px solid #e2e8f0; color: #64748b;">Invoice</th>
                <th style="padding: 12px 8px; border-bottom: 2px solid #e2e8f0; color: #64748b;">Customer</th>
                <th style="padding: 12px 8px; border-bottom: 2px solid #e2e8f0; color: #64748b; text-align: right;">Balance</th>
              </tr>
            </thead>
            <tbody>
              ${invoiceRows}
            </tbody>
          </table>
        </div>

        <p style="font-size: 14px; color: #475569; margin-top: 24px;">
          Log in to CashFlow Nexus to send reminders or log payments.
        </p>
      </div>
    </div>
  `;
}

/**
 * Send a digest email to the seller.
 * @returns {{ messageId: string, previewUrl?: string }} 
 */
export async function sendSellerDigestEmail({ to, tenant, overdueInvoices }) {
  if (!transporter) {
    throw new Error('Email transport not initialized. Call initTransport() or createTestTransport() first.');
  }

  const info = await transporter.sendMail({
    from: process.env.SMTP_USER || '"CashFlow Nexus" <noreply@cashflownexus.com>',
    to,
    subject: `Daily Outstanding Summary: ₹${overdueInvoices.reduce((s, i) => s + (i.total - i.amountPaid), 0).toFixed(2)} Overdue`,
    html: buildSellerDigestHtml(tenant, overdueInvoices),
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);

  return {
    messageId: info.messageId,
    previewUrl: previewUrl || null,
  };
}
