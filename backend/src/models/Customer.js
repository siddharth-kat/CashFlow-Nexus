import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    name: { type: String, required: true },
    email: String,
    phone: String,
    gstin: String,
    address: { line1: String, city: String, state: String, pincode: String },
    paymentTermsDays: { type: Number, default: 30 },
  },
  { timestamps: true }
);

export const Customer = mongoose.model('Customer', customerSchema);
