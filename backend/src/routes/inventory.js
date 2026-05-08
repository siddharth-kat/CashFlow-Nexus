import express from 'express';
import { body, validationResult } from 'express-validator';
import { protect, role } from '../middleware/auth.js';
import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';
import { emitToTenant } from '../config/socket.js';

let ioRef = null;
export const setInventoryIO = (io) => { ioRef = io; };

const router = express.Router();
router.use(protect);

router.get('/low-stock', role('owner', 'accountant', 'viewer'), async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json([]);
    const list = await Product.find({
      tenant: tenantId,
      $expr: { $lte: ['$currentStock', '$reorderThreshold'] },
    }).sort({ currentStock: 1 });
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.get('/movements', role('owner', 'accountant', 'viewer'), async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json([]);
    const list = await StockMovement.find({ tenant: tenantId })
      .populate('product', 'name sku')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.post(
  '/adjust',
  role('owner', 'accountant'),
  [
    body('product').isMongoId(),
    body('quantity').isInt(),
    body('reference').optional().trim(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const tenantId = req.user.tenant?._id;
      if (!tenantId) return res.status(400).json({ message: 'No tenant' });
      const { product: productId, quantity, reference } = req.body;
      const product = await Product.findOne({ _id: productId, tenant: tenantId });
      if (!product) return res.status(404).json({ message: 'Product not found' });
      const newStock = Math.max(0, (product.currentStock || 0) + quantity);
      const type = quantity >= 0 ? 'in' : 'out';
      await StockMovement.create({
        tenant: tenantId,
        product: productId,
        type: 'adjust',
        quantity,
        reference: reference || 'Manual adjustment',
        balanceAfter: newStock,
      });
      product.currentStock = newStock;
      await product.save();
      if (ioRef) emitToTenant(ioRef, tenantId.toString(), 'inventory:updated', product);
      res.json(product);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

export default router;
