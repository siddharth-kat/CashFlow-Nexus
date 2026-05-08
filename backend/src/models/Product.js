import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    name: { type: String, required: true },
    sku: String,
    unit: { type: String, default: 'pcs' },
    price: { type: Number, default: 0 },
    taxRate: { type: Number, default: 18 },
    reorderThreshold: { type: Number, default: 10 },
    currentStock: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Product = mongoose.model('Product', productSchema);
