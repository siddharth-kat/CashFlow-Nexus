import mongoose from 'mongoose';

const lineItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  name: String,
  quantity: { type: Number, required: true },
  unit: String,
  rate: { type: Number, required: true },
  amount: { type: Number, required: true },
  taxRate: Number,
  taxAmount: { type: Number, default: 0 },
});

const invoiceSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    invoiceNumber: { type: String, required: true },
    date: { type: Date, default: Date.now },
    dueDate: Date,
    status: { type: String, enum: ['draft', 'sent', 'paid', 'overdue', 'cancelled'], default: 'draft' },
    items: [lineItemSchema],
    subtotal: { type: Number, default: 0 },
    taxTotal: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    amountPaid: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
    notes: String,
    sentAt: Date,
    paidAt: Date,

    // ML prediction fields — populated on invoice creation via FastAPI microservice
    predictedDaysLate: { type: Number, default: null },
    predictedPaymentDate: { type: Date, default: null },
    paymentRisk: { type: String, enum: ['low', 'medium', 'high', null], default: null },

    // Dunning automation tracking
    dunningReminders: [
      {
        sentAt: { type: Date, required: true },
        type: { type: String, enum: ['3-day', '7-day'], required: true },
        status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
      },
    ],
  },
  { timestamps: true }
);

invoiceSchema.index({ tenant: 1, invoiceNumber: 1 }, { unique: true });
export const Invoice = mongoose.model('Invoice', invoiceSchema);
