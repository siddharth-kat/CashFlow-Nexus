import express from 'express';
import { protect, role } from '../middleware/auth.js';
import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';
import { Product } from '../models/Product.js';
import { Customer } from '../models/Customer.js';
import { predictPaymentDelay } from '../services/mlService.js';

const router = express.Router();
router.use(protect);
router.use(role('owner', 'accountant', 'viewer'));

// Payment probability: simple logistic-style score from history (simulated 92% logic)
router.get('/payment-probability/:invoiceId', async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    const inv = await Invoice.findOne({
      _id: req.params.invoiceId,
      tenant: tenantId,
    }).populate('customer');
    if (!inv) return res.status(404).json({ message: 'Invoice not found' });

    const customerId = inv.customer?._id;
    const history = await Invoice.find({
      tenant: tenantId,
      customer: customerId,
      _id: { $ne: inv._id },
    }).lean();
    const paidCount = history.filter((h) => h.status === 'paid').length;
    const totalCount = history.length || 1;
    const payRate = paidCount / totalCount;
    const daysOverdue = inv.dueDate
      ? Math.max(0, Math.floor((Date.now() - new Date(inv.dueDate)) / (24 * 60 * 60 * 1000)))
      : 0;
    const score = Math.min(0.98, Math.max(0.05, payRate * 0.7 + (1 - daysOverdue / 90) * 0.3));
    res.json({
      invoiceId: inv._id,
      probability: Math.round(score * 100) / 100,
      risk: score < 0.5 ? 'high' : score < 0.75 ? 'medium' : 'low',
    });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Cash flow forecast: simple 30/60/90 day projection from recent payments
router.get('/cash-forecast', async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json({ d30: 0, d60: 0, d90: 0 });

    const payments = await Payment.find({ tenant: tenantId })
      .sort({ paidAt: -1 })
      .limit(90)
      .lean();
    const avgDaily =
      payments.length > 0
        ? payments.reduce((s, p) => s + p.amount, 0) / Math.max(30, payments.length)
        : 0;
    const outstanding = await Invoice.aggregate([
      { $match: { tenant: tenantId, status: { $in: ['sent', 'overdue'] } } },
      { $project: { balance: { $subtract: ['$total', { $ifNull: ['$amountPaid', 0] }] } } },
      { $group: { _id: null, total: { $sum: '$balance' } } },
    ]);
    const outTotal = outstanding[0]?.total ?? 0;
    const d30 = Math.round(outTotal * 0.4 + avgDaily * 30);
    const d60 = Math.round(outTotal * 0.7 + avgDaily * 60);
    const d90 = Math.round(outTotal + avgDaily * 90);
    res.json({ d30, d60, d90, outstanding: outTotal });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Reorder recommendation from sales velocity
router.get('/reorder-recommendations', async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json([]);

    const products = await Product.find({
      tenant: tenantId,
      $expr: { $lte: ['$currentStock', '$reorderThreshold'] },
    }).lean();
    const recommendations = products.map((p) => ({
      productId: p._id,
      name: p.name,
      currentStock: p.currentStock,
      reorderThreshold: p.reorderThreshold,
      recommendedOrder: Math.max(p.reorderThreshold * 2 - p.currentStock, 10),
    }));
    res.json(recommendations);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Anomaly detection: flag unusual payments/amounts (simplified)
router.get('/anomalies', async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json([]);

    const payments = await Payment.find({ tenant: tenantId }).sort({ paidAt: -1 }).limit(200).lean();
    if (payments.length < 5) return res.json([]);
    const amounts = payments.map((p) => p.amount);
    const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const variance =
      amounts.reduce((s, x) => s + (x - mean) ** 2, 0) / amounts.length;
    const std = Math.sqrt(variance) || 1;
    const anomalies = [];
    for (let i = 0; i < Math.min(20, payments.length); i++) {
      const z = Math.abs((payments[i].amount - mean) / std);
      if (z > 2.5)
        anomalies.push({
          paymentId: payments[i]._id,
          amount: payments[i].amount,
          paidAt: payments[i].paidAt,
          zScore: Math.round(z * 100) / 100,
        });
    }
    res.json(anomalies);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

// Customer-level risk assessment for pre-invoice decision making
router.get('/customer-risk/:customerId', async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.status(400).json({ message: 'No tenant' });

    const customer = await Customer.findOne({ _id: req.params.customerId, tenant: tenantId });
    if (!customer) return res.status(404).json({ message: 'Customer not found' });

    const allInvoices = await Invoice.find({
      tenant: tenantId,
      customer: customer._id,
    }).lean();

    const paidInvoices = allInvoices.filter(
      (inv) => inv.status === 'paid' && inv.paidAt && inv.dueDate
    );

    let avgDaysLate = 0;
    let paidOnTime = 0;
    if (paidInvoices.length > 0) {
      const totalDaysLate = paidInvoices.reduce((sum, inv) => {
        const diff = (new Date(inv.paidAt) - new Date(inv.dueDate)) / (24 * 60 * 60 * 1000);
        if (diff <= 0) paidOnTime++;
        return sum + diff;
      }, 0);
      avgDaysLate = Math.round((totalDaysLate / paidInvoices.length) * 10) / 10;
    }

    const avgAmount = allInvoices.length > 0
      ? allInvoices.reduce((s, inv) => s + (inv.total || 0), 0) / allInvoices.length
      : 10000;

    const paymentTerms = customer.paymentTermsDays || 30;

    const prediction = await predictPaymentDelay({
      invoiceAmount: Math.round(avgAmount),
      paymentTerms,
      customerAvgDaysLate: avgDaysLate,
    });

    let predictedDaysLate = Math.round(avgDaysLate);
    let riskLevel = 'low';
    let recommendation = 'Safe to extend standard credit terms';

    if (prediction) {
      predictedDaysLate = prediction.predictedDaysLate;
      riskLevel = prediction.riskLevel;
    } else {
      if (avgDaysLate > 14) riskLevel = 'high';
      else if (avgDaysLate > 3) riskLevel = 'medium';
    }

    if (riskLevel === 'medium') recommendation = 'Consider shorter payment terms or partial advance';
    if (riskLevel === 'high') recommendation = 'Require advance payment or reduce credit limit';

    res.json({
      customerId: customer._id,
      customerName: customer.name,
      avgDaysLate,
      predictedDaysLate,
      riskLevel,
      totalInvoices: allInvoices.length,
      paidOnTime,
      recommendation,
    });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

export default router;
