import express from 'express';
import { protect, role } from '../middleware/auth.js';
import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';

const router = express.Router();
router.use(protect);
router.use(role('owner', 'accountant', 'viewer'));

router.get('/summary', async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json({ revenue: 0, outstanding: 0, overdue: 0 });

    const [revenueResult, outstandingInvoices, overdueInvoices] = await Promise.all([
      Payment.aggregate([
        { $match: { tenant: tenantId } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Invoice.aggregate([
        { $match: { tenant: tenantId, status: { $in: ['sent', 'overdue'] } } },
        { $project: { balance: { $subtract: ['$total', { $ifNull: ['$amountPaid', 0] }] } } },
        { $group: { _id: null, total: { $sum: '$balance' } } },
      ]),
      Invoice.aggregate([
        {
          $match: {
            tenant: tenantId,
            status: { $in: ['sent', 'overdue'] },
            dueDate: { $lt: new Date() },
          },
        },
        { $project: { balance: { $subtract: ['$total', { $ifNull: ['$amountPaid', 0] }] } } },
        { $group: { _id: null, total: { $sum: '$balance' } } },
      ]),
    ]);

    const revenue = revenueResult[0]?.total ?? 0;
    const outstanding = outstandingInvoices[0]?.total ?? 0;
    const overdue = overdueInvoices[0]?.total ?? 0;

    res.json({ revenue, outstanding, overdue });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.get('/receivables-aging', async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json([]);

    const now = new Date();
    const buckets = [
      { label: '0-30 days', min: 30, max: Infinity },
      { label: '31-60 days', min: 60, max: 30 },
      { label: '61-90 days', min: 90, max: 60 },
      { label: '90+ days', min: Infinity, max: 90 },
    ];

    const invoices = await Invoice.find({
      tenant: tenantId,
      status: { $in: ['sent', 'overdue'] },
      $expr: { $gt: ['$total', '$amountPaid'] },
    })
      .populate('customer', 'name')
      .lean();

    const result = buckets.map((b) => ({
      bucket: b.label,
      amount: 0,
      invoices: [],
    }));

    for (const inv of invoices) {
      const due = inv.dueDate ? new Date(inv.dueDate) : now;
      const daysOverdue = Math.floor((now - due) / (24 * 60 * 60 * 1000));
      const balance = inv.total - (inv.amountPaid || 0);
      let idx = 0;
      if (daysOverdue <= 30) idx = 0;
      else if (daysOverdue <= 60) idx = 1;
      else if (daysOverdue <= 90) idx = 2;
      else idx = 3;
      result[idx].amount += balance;
      result[idx].invoices.push({
        id: inv._id,
        invoiceNumber: inv.invoiceNumber,
        customer: inv.customer?.name,
        balance,
        dueDate: inv.dueDate,
      });
    }

    res.json(result);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.get('/revenue-trends', async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    const months = parseInt(req.query.months, 10) || 6;
    if (!tenantId) return res.json([]);

    const start = new Date();
    start.setMonth(start.getMonth() - months);
    start.setDate(1);
    start.setHours(0, 0, 0, 0);

    const trend = await Payment.aggregate([
      { $match: { tenant: tenantId, paidAt: { $gte: start } } },
      {
        $group: {
          _id: {
            year: { $year: '$paidAt' },
            month: { $month: '$paidAt' },
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    res.json(trend);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.get('/customer-statement/:customerId', async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.status(400).json({ message: 'No tenant' });
    const invoices = await Invoice.find({
      tenant: tenantId,
      customer: req.params.customerId,
    })
      .sort({ date: -1 })
      .limit(50)
      .lean();
    const payments = await Payment.find({
      tenant: tenantId,
      invoice: { $in: invoices.map((i) => i._id) },
    }).lean();
    const paymentByInv = {};
    for (const p of payments) {
      paymentByInv[p.invoice.toString()] = (paymentByInv[p.invoice.toString()] || 0) + p.amount;
    }
    const statement = invoices.map((inv) => ({
      invoiceNumber: inv.invoiceNumber,
      date: inv.date,
      dueDate: inv.dueDate,
      total: inv.total,
      amountPaid: paymentByInv[inv._id.toString()] ?? inv.amountPaid ?? 0,
      balance: inv.total - (paymentByInv[inv._id.toString()] ?? inv.amountPaid ?? 0),
      status: inv.status,
    }));
    res.json(statement);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

export default router;
