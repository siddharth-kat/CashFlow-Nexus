import express from 'express';
import { protect, role } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { body, validationResult } from 'express-validator';

const router = express.Router();
router.use(protect);

router.get('/', role('owner', 'accountant'), async (req, res) => {
  try {
    const tenantId = req.user.tenant?._id;
    if (!tenantId) return res.json([]);
    const users = await User.find({ tenant: tenantId }).select('-password').populate('tenant');
    res.json(users);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.patch(
  '/:id/role',
  role('owner'),
  [body('role').isIn(['owner', 'accountant', 'viewer'])],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const user = await User.findOne({
        _id: req.params.id,
        tenant: req.user.tenant?._id,
      });
      if (!user) return res.status(404).json({ message: 'User not found' });
      user.role = req.body.role;
      await user.save();
      res.json(await User.findById(user._id).select('-password').populate('tenant'));
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

export default router;
