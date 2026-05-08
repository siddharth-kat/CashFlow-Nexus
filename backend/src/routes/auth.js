import express from 'express';
import { body, validationResult } from 'express-validator';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { Tenant } from '../models/Tenant.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

router.post(
  '/register',
  [
    body('name').trim().notEmpty(),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('tenantName').optional().trim(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const { name, email, password, tenantName } = req.body;
      const existing = await User.findOne({ email });
      if (existing) return res.status(400).json({ message: 'Email already registered' });

      let tenant = null;
      if (tenantName) {
        tenant = await Tenant.create({ name: tenantName });
      }
      const user = await User.create({
        name,
        email,
        password,
        tenant: tenant?._id,
        role: tenant ? 'owner' : 'viewer',
      });
      const token = signToken(user._id);
      const u = await User.findById(user._id).select('-password').populate('tenant');
      res.status(201).json({ token, user: u });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

router.post(
  '/login',
  [body('email').isEmail().normalizeEmail(), body('password').notEmpty()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
      const { email, password } = req.body;
      const user = await User.findOne({ email }).select('+password').populate('tenant');
      if (!user || !(await user.matchPassword(password)))
        return res.status(401).json({ message: 'Invalid email or password' });
      const token = signToken(user._id);
      user.password = undefined;
      res.json({ token, user });
    } catch (e) {
      res.status(500).json({ message: e.message });
    }
  }
);

router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user });
});

export default router;
