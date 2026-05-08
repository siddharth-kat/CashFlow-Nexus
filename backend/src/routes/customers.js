import express from 'express';
import { body, validationResult } from 'express-validator';
import { protect, role } from '../middleware/auth.js';
import { Customer } from '../models/Customer.js';

const router = express.Router();
router.use(protect);

router.get('/', role('owner', 'accountant', 'viewer'), async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json([]);
    const list = await Customer.find({ tenant: tenantId }).sort({ name: 1 });
    res.json(list);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.get('/:id', role('owner', 'accountant', 'viewer'), async (req, res) => {
  try {
    const c = await Customer.findOne({
      _id: req.params.id,
      tenant: req.user.tenant?._id,
    });
    if (!c) return res.status(404).json({ message: 'Customer not found' });
    res.json(c);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.post(
  '/',
  role('owner', 'accountant'),
  [
    body('name').trim().notEmpty(),
    body('email').optional().isEmail(),
    body('phone').optional().trim(),
    body('gstin').optional().trim(),
    body('paymentTermsDays').optional().isInt({ min: 0 }),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const tenantId = req.user.tenant?._id;
      if (!tenantId) return res.status(400).json({ message: 'No tenant' });
      const customer = await Customer.create({ ...req.body, tenant: tenantId });
      res.status(201).json(customer);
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
    body('email').optional().isEmail(),
    body('phone').optional().trim(),
    body('gstin').optional().trim(),
    body('paymentTermsDays').optional().isInt({ min: 0 }),
  ],
  async (req, res) => {
    try {
      const c = await Customer.findOne({
        _id: req.params.id,
        tenant: req.user.tenant?._id,
      });
      if (!c) return res.status(404).json({ message: 'Customer not found' });
      Object.assign(c, req.body);
      await c.save();
      res.json(c);
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

router.delete('/:id', role('owner', 'accountant'), async (req, res) => {
  try {
    const c = await Customer.findOneAndDelete({
      _id: req.params.id,
      tenant: req.user.tenant?._id,
    });
    if (!c) return res.status(404).json({ message: 'Customer not found' });
    res.json({ deleted: true });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

export default router;
