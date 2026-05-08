import express from 'express';
import { body, validationResult } from 'express-validator';
import { protect, role } from '../middleware/auth.js';
import { Product } from '../models/Product.js';

const router = express.Router();
router.use(protect);

router.get('/', role('owner', 'accountant', 'viewer'), async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json([]);
    const list = await Product.find({ tenant: tenantId }).sort({ name: 1 });
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.get('/:id', role('owner', 'accountant', 'viewer'), async (req, res) => {
  try {
    const p = await Product.findOne({
      _id: req.params.id,
      tenant: req.user.tenant?._id,
    });
    if (!p) return res.status(404).json({ message: 'Product not found' });
    res.json(p);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.post(
  '/',
  role('owner', 'accountant'),
  [
    body('name').trim().notEmpty(),
    body('sku').optional().trim(),
    body('unit').optional().trim(),
    body('price').optional().isFloat({ min: 0 }),
    body('taxRate').optional().isFloat({ min: 0, max: 100 }),
    body('reorderThreshold').optional().isInt({ min: 0 }),
    body('currentStock').optional().isInt({ min: 0 }),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const tenantId = req.user.tenant?._id;
      if (!tenantId) return res.status(400).json({ message: 'No tenant' });
      const product = await Product.create({ ...req.body, tenant: tenantId });
      res.status(201).json(product);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

router.patch(
  '/:id',
  role('owner', 'accountant'),
  [
    body('name').optional().trim().notEmpty(),
    body('sku').optional().trim(),
    body('unit').optional().trim(),
    body('price').optional().isFloat({ min: 0 }),
    body('taxRate').optional().isFloat({ min: 0, max: 100 }),
    body('reorderThreshold').optional().isInt({ min: 0 }),
    body('currentStock').optional().isInt({ min: 0 }),
  ],
  async (req, res) => {
    try {
      const p = await Product.findOne({
        _id: req.params.id,
        tenant: req.user.tenant?._id,
      });
      if (!p) return res.status(404).json({ message: 'Product not found' });
      Object.assign(p, req.body);
      await p.save();
      res.json(p);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

router.delete('/:id', role('owner', 'accountant'), async (req, res) => {
  try {
    const p = await Product.findOneAndDelete({
      _id: req.params.id,
      tenant: req.user.tenant?._id,
    });
    if (!p) return res.status(404).json({ message: 'Product not found' });
    res.json({ deleted: true });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

export default router;
