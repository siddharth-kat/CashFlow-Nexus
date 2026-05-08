import mongoose from 'mongoose';

const tenantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    legalName: String,
    gstin: String,
    address: { line1: String, city: String, state: String, pincode: String },
    email: String,
    phone: String,
    currency: { type: String, default: 'INR' },
    fiscalYearStart: { type: Number, default: 4 },
  },
  { timestamps: true }
);

export const Tenant = mongoose.model('Tenant', tenantSchema);
