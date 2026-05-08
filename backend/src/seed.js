import 'dotenv/config';
import mongoose from 'mongoose';
import { Tenant } from './models/Tenant.js';
import { User } from './models/User.js';
import { Customer } from './models/Customer.js';
import { Product } from './models/Product.js';
import { Invoice } from './models/Invoice.js';
import { Payment } from './models/Payment.js';

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  let tenant = await Tenant.findOne();
  if (!tenant) {
    tenant = await Tenant.create({
      name: 'Demo Business',
      legalName: 'Demo Business Pvt Ltd',
      gstin: '27AABCU9603R1ZM',
      address: { line1: '123 Business Park', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
      email: 'hello@demobusiness.com',
      phone: '+91 98765 43210',
    });
    await User.create({
      name: 'Demo User',
      email: 'demo@example.com',
      password: 'demo123',
      tenant: tenant._id,
      role: 'owner',
    });
    console.log('Created tenant "Demo Business" and user demo@example.com / demo123');
  }

  const tenantId = tenant._id;

  // Customers
  const customers = await Customer.find({ tenant: tenantId });
  if (customers.length === 0) {
    await Customer.insertMany([
      { tenant: tenantId, name: 'Acme Corp', email: 'accounts@acme.com', phone: '022-12345678', gstin: '27AABCU9603R1Z1', paymentTermsDays: 30 },
      { tenant: tenantId, name: 'Tech Solutions India', email: 'billing@techsol.in', phone: '080-87654321', gstin: '29AABCT1234A1Z5', paymentTermsDays: 15 },
      { tenant: tenantId, name: 'Retail Mart', email: 'finance@retailmart.com', phone: '044-11223344', paymentTermsDays: 45 },
      { tenant: tenantId, name: 'Startup Labs', email: 'hello@startuplabs.io', phone: '040-55667788', paymentTermsDays: 30 },
      { tenant: tenantId, name: 'Global Imports', email: 'accounts@globalimports.co', phone: '011-99887766', gstin: '07AABCG1234A1Z9', paymentTermsDays: 60 },
    ]);
    console.log('Created 5 sample customers');
  }

  // Products
  let products = await Product.find({ tenant: tenantId });
  if (products.length === 0) {
    products = await Product.insertMany([
      { tenant: tenantId, name: 'Widget A', sku: 'WDG-A', unit: 'pcs', price: 499, taxRate: 18, reorderThreshold: 20, currentStock: 100 },
      { tenant: tenantId, name: 'Widget B', sku: 'WDG-B', unit: 'pcs', price: 799, taxRate: 18, reorderThreshold: 15, currentStock: 50 },
      { tenant: tenantId, name: 'Service Pack Basic', sku: 'SVC-BAS', unit: 'pcs', price: 2499, taxRate: 18, reorderThreshold: 5, currentStock: 25 },
      { tenant: tenantId, name: 'Consulting Hour', sku: 'CON-HR', unit: 'hrs', price: 1500, taxRate: 18, reorderThreshold: 0, currentStock: 0 },
      { tenant: tenantId, name: 'License Annual', sku: 'LIC-AN', unit: 'pcs', price: 9999, taxRate: 18, reorderThreshold: 10, currentStock: 30 },
    ]);
    console.log('Created 5 sample products');
  } else {
    products = await Product.find({ tenant: tenantId });
  }

  const customerList = await Customer.find({ tenant: tenantId });
  const existingInvoices = await Invoice.countDocuments({ tenant: tenantId });
  if (existingInvoices === 0 && customerList.length >= 2 && products.length >= 2) {
    const now = new Date();
    const past = (d) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

    const invoices = [
      {
        tenant: tenantId,
        customer: customerList[0]._id,
        invoiceNumber: 'INV-00001',
        date: past(45),
        dueDate: past(15),
        status: 'overdue',
        items: [
          { name: 'Widget A', quantity: 10, unit: 'pcs', rate: 499, amount: 4990, taxRate: 18, taxAmount: 898.2 },
          { name: 'Widget B', quantity: 5, unit: 'pcs', rate: 799, amount: 3995, taxRate: 18, taxAmount: 719.1 },
        ],
        subtotal: 8985,
        taxTotal: 1617.3,
        total: 10602.3,
        amountPaid: 0,
        notes: 'Payment overdue. Please process at earliest.',
      },
      {
        tenant: tenantId,
        customer: customerList[1]._id,
        invoiceNumber: 'INV-00002',
        date: past(25),
        dueDate: past(5),
        status: 'sent',
        items: [
          { name: 'Service Pack Basic', quantity: 2, unit: 'pcs', rate: 2499, amount: 4998, taxRate: 18, taxAmount: 899.64 },
        ],
        subtotal: 4998,
        taxTotal: 899.64,
        total: 5897.64,
        amountPaid: 0,
        notes: 'Thank you for your business.',
      },
      {
        tenant: tenantId,
        customer: customerList[0]._id,
        invoiceNumber: 'INV-00003',
        date: past(60),
        dueDate: past(30),
        status: 'paid',
        items: [
          { name: 'Widget A', quantity: 20, unit: 'pcs', rate: 499, amount: 9980, taxRate: 18, taxAmount: 1796.4 },
        ],
        subtotal: 9980,
        taxTotal: 1796.4,
        total: 11776.4,
        amountPaid: 11776.4,
        paidAt: past(25),
        notes: 'Paid via NEFT.',
      },
      {
        tenant: tenantId,
        customer: customerList[2]._id,
        invoiceNumber: 'INV-00004',
        date: past(5),
        dueDate: new Date(now.getTime() + 25 * 24 * 60 * 60 * 1000),
        status: 'sent',
        items: [
          { name: 'License Annual', quantity: 1, unit: 'pcs', rate: 9999, amount: 9999, taxRate: 18, taxAmount: 1799.82 },
          { name: 'Consulting Hour', quantity: 4, unit: 'hrs', rate: 1500, amount: 6000, taxRate: 18, taxAmount: 1080 },
        ],
        subtotal: 15999,
        taxTotal: 2879.82,
        total: 18878.82,
        amountPaid: 0,
        notes: 'Annual license + 4 hours consulting included.',
      },
      {
        tenant: tenantId,
        customer: customerList[3]._id,
        invoiceNumber: 'INV-00005',
        date: now,
        dueDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        status: 'draft',
        items: [
          { name: 'Widget B', quantity: 15, unit: 'pcs', rate: 799, amount: 11985, taxRate: 18, taxAmount: 2157.3 },
        ],
        subtotal: 11985,
        taxTotal: 2157.3,
        total: 14142.3,
        amountPaid: 0,
        notes: 'Draft - to be sent after approval.',
      },
    ];

    const inserted = await Invoice.insertMany(invoices);
    console.log('Created 5 sample invoices (draft, sent, paid, overdue)');
    // Revenue comes from Payment records — add payment for the paid invoice (INV-00003)
    const paidInv = inserted.find((inv) => inv.invoiceNumber === 'INV-00003');
    if (paidInv) {
      await Payment.create({
        tenant: tenantId,
        invoice: paidInv._id,
        amount: paidInv.total,
        method: 'bank',
        reference: 'NEFT',
        paidAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
      });
      console.log('Created payment record for INV-00003 (revenue will show on dashboard)');
    }
  }

  // Backfill: ensure every invoice with amountPaid has a Payment record (so revenue shows)
  const paidInvoicesNoPayment = await Invoice.find({
    tenant: tenantId,
    amountPaid: { $gt: 0 },
  });
  for (const inv of paidInvoicesNoPayment) {
    const existing = await Payment.findOne({ invoice: inv._id });
    if (!existing) {
      await Payment.create({
        tenant: tenantId,
        invoice: inv._id,
        amount: inv.amountPaid,
        method: 'bank',
        reference: 'Seed backfill',
        paidAt: inv.paidAt || inv.updatedAt,
      });
      console.log(`Created payment record for ${inv.invoiceNumber} (₹${inv.amountPaid})`);
    }
  }

  console.log('Seed completed.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
