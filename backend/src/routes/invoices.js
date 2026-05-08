import express from 'express';
import { body, validationResult } from 'express-validator';
import { protect, role } from '../middleware/auth.js';
import { Invoice } from '../models/Invoice.js';
import { Product } from '../models/Product.js';
import { Payment } from '../models/Payment.js';
import { Tenant } from '../models/Tenant.js';
import { Customer } from '../models/Customer.js';
import { StockMovement } from '../models/StockMovement.js';
import PDFDocument from 'pdfkit';
import { emitToTenant } from '../config/socket.js';
import { predictPaymentDelay } from '../services/mlService.js';

const router = express.Router();
let ioRef = null;
export const setInvoiceIO = (io) => { ioRef = io; };

router.use(protect);

const getNextNumber = async (tenantId) => {
  const last = await Invoice.findOne({ tenant: tenantId }).sort({ invoiceNumber: -1 });
  const n = last ? parseInt(last.invoiceNumber.replace(/\D/g, ''), 10) + 1 : 1;
  return `INV-${String(n).padStart(5, '0')}`;
};

router.get('/', role('owner', 'accountant', 'viewer'), async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json([]);
    const list = await Invoice.find({ tenant: tenantId })
      .populate('customer', 'name email')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.get('/:id', role('owner', 'accountant', 'viewer'), async (req, res) => {
  try {
    const inv = await Invoice.findOne({
      _id: req.params.id,
      tenant: req.user.tenant?._id,
    })
      .populate('customer')
      .populate('items.product');
    if (!inv) return res.status(404).json({ message: 'Invoice not found' });
    res.json(inv);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.post(
  '/',
  role('owner', 'accountant'),
  [
    body('customer').isMongoId(),
    body('items').isArray().isLength({ min: 1 }),
    body('items.*.name').trim().notEmpty(),
    body('items.*.quantity').isFloat({ min: 0.01 }),
    body('items.*.rate').isFloat({ min: 0 }),
    body('dueDate').optional().isISO8601(),
    body('notes').optional().trim(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const tenantId = req.user.tenant?._id;
      if (!tenantId) return res.status(400).json({ message: 'No tenant' });

      const { customer, items: rawItems, dueDate, notes } = req.body;
      const invoiceNumber = await getNextNumber(tenantId);
      const items = [];
      let subtotal = 0;
      let taxTotal = 0;
      for (const row of rawItems) {
        const amount = row.quantity * row.rate;
        const taxRate = row.taxRate ?? 18;
        const taxAmount = Math.round(amount * (taxRate / 100) * 100) / 100;
        items.push({
          product: row.product || undefined,
          name: row.name,
          quantity: row.quantity,
          unit: row.unit || 'pcs',
          rate: row.rate,
          amount,
          taxRate,
          taxAmount,
        });
        subtotal += amount;
        taxTotal += taxAmount;
      }
      const total = Math.round((subtotal + taxTotal) * 100) / 100;
      const due = dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      const invoice = await Invoice.create({
        tenant: tenantId,
        customer,
        invoiceNumber,
        dueDate: due,
        items,
        subtotal,
        taxTotal,
        total,
        notes,
        status: 'draft',
      });

      for (const row of rawItems) {
        if (row.product) {
          const product = await Product.findById(row.product);
          if (product) {
            const q = row.quantity;
            product.currentStock = Math.max(0, (product.currentStock || 0) - q);
            await product.save();
            await StockMovement.create({
              tenant: tenantId,
              product: product._id,
              type: 'out',
              quantity: -q,
              reference: invoiceNumber,
              invoice: invoice._id,
              balanceAfter: product.currentStock,
            });
          }
        }
      }

      // ── ML Prediction: estimate payment delay ──────────────────────
      // Compute the customer's historical average days late from past invoices
      const paidInvoices = await Invoice.find({
        tenant: tenantId,
        customer,
        status: 'paid',
        paidAt: { $exists: true },
        dueDate: { $exists: true },
        _id: { $ne: invoice._id },
      }).lean();

      let customerAvgDaysLate = 0;
      if (paidInvoices.length > 0) {
        const totalDaysLate = paidInvoices.reduce((sum, inv) => {
          const diff = (new Date(inv.paidAt) - new Date(inv.dueDate)) / (24 * 60 * 60 * 1000);
          return sum + diff;
        }, 0);
        customerAvgDaysLate = Math.round((totalDaysLate / paidInvoices.length) * 10) / 10;
      }

      const paymentTerms = Math.round((due - new Date()) / (24 * 60 * 60 * 1000));

      const prediction = await predictPaymentDelay({
        invoiceAmount: total,
        paymentTerms: Math.max(1, paymentTerms),
        customerAvgDaysLate,
      });

      if (prediction) {
        invoice.predictedDaysLate = prediction.predictedDaysLate;
        invoice.paymentRisk = prediction.riskLevel;
        const predictedDate = new Date(due.getTime() + prediction.predictedDaysLate * 24 * 60 * 60 * 1000);
        invoice.predictedPaymentDate = predictedDate;
        await invoice.save();
      }
      // ── End ML Prediction ──────────────────────────────────────────

      const populated = await Invoice.findById(invoice._id).populate('customer');
      if (ioRef) emitToTenant(ioRef, tenantId.toString(), 'invoice:created', populated);
      res.status(201).json(populated);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

router.patch('/:id/send', role('owner', 'accountant'), async (req, res) => {
  try {
    const inv = await Invoice.findOne({
      _id: req.params.id,
      tenant: req.user.tenant?._id,
    });
    if (!inv) return res.status(404).json({ message: 'Invoice not found' });
    inv.status = 'sent';
    inv.sentAt = new Date();
    await inv.save();
    if (ioRef) emitToTenant(ioRef, req.user.tenant._id.toString(), 'invoice:updated', inv);
    res.json(inv);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.post(
  '/:id/payment',
  role('owner', 'accountant'),
  [body('amount').isFloat({ min: 0.01 }), body('method').optional().isIn(['bank', 'upi', 'cash', 'cheque', 'other'])],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const inv = await Invoice.findOne({
        _id: req.params.id,
        tenant: req.user.tenant?._id,
      });
      if (!inv) return res.status(404).json({ message: 'Invoice not found' });
      const amount = req.body.amount;
      if (inv.amountPaid + amount > inv.total)
        return res.status(400).json({ message: 'Amount exceeds balance' });
      await Payment.create({
        tenant: req.user.tenant._id,
        invoice: inv._id,
        amount,
        method: req.body.method || 'bank',
        reference: req.body.reference,
      });
      inv.amountPaid += amount;
      if (inv.amountPaid >= inv.total) {
        inv.status = 'paid';
        inv.paidAt = new Date();
      }
      await inv.save();
      if (ioRef) emitToTenant(ioRef, req.user.tenant._id.toString(), 'invoice:updated', inv);
      res.json(inv);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

router.get('/:id/pdf', role('owner', 'accountant', 'viewer'), async (req, res) => {
  try {
    const inv = await Invoice.findOne({
      _id: req.params.id,
      tenant: req.user.tenant?._id,
    })
      .populate('customer')
      .populate('tenant');
    if (!inv) return res.status(404).json({ message: 'Invoice not found' });
    const tenant = inv.tenant && typeof inv.tenant === 'object' ? inv.tenant : await Tenant.findById(inv.tenant);
    const customer = inv.customer && typeof inv.customer === 'object' ? inv.customer : await Customer.findById(inv.customer);

    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=invoice-${inv.invoiceNumber}.pdf`);
    doc.pipe(res);

    doc.fontSize(20).text('TAX INVOICE', { align: 'center' });
    doc.moveDown();
    doc.fontSize(10);
    doc.text(tenant?.name || 'Seller', 50, doc.y);
    if (tenant?.gstin) doc.text(`GSTIN: ${tenant.gstin}`);
    if (tenant?.address?.line1) doc.text(tenant.address.line1);
    doc.moveDown();
    doc.text('Bill To:', 50, doc.y);
    doc.text(customer?.name || 'Customer');
    if (customer?.gstin) doc.text(`GSTIN: ${customer.gstin}`);
    doc.moveDown();
    doc.text(`Invoice: ${inv.invoiceNumber}  |  Date: ${inv.date.toISOString().slice(0, 10)}  |  Due: ${inv.dueDate?.toISOString().slice(0, 10) || '-'}`);
    doc.moveDown();

    const tableTop = doc.y;
    doc.text('Item', 50, tableTop);
    doc.text('Qty', 250, tableTop);
    doc.text('Rate', 300, tableTop);
    doc.text('Amount', 380, tableTop);
    doc.text('Tax', 450, tableTop);
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown(0.5);

    for (const item of inv.items) {
      doc.text(String(item.name).slice(0, 30), 50, doc.y);
      doc.text(String(item.quantity), 250, doc.y);
      doc.text(String(item.rate), 300, doc.y);
      doc.text(String(item.amount.toFixed(2)), 380, doc.y);
      doc.text(String(item.taxAmount.toFixed(2)), 450, doc.y);
      doc.moveDown(0.5);
    }
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown();
    doc.text(`Subtotal: ${inv.subtotal.toFixed(2)}`, 350, doc.y);
    doc.text(`Tax: ${inv.taxTotal.toFixed(2)}`, 350, doc.y + 15);
    doc.fontSize(12).text(`Total: ₹${inv.total.toFixed(2)}`, 350, doc.y + 35);
    doc.end();
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

export default router;
