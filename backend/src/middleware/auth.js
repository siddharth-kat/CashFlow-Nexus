import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export const protect = async (req, res, next) => {
  let token = req.headers.authorization?.startsWith('Bearer')
    ? req.headers.authorization.split(' ')[1]
    : null;
  if (!token) return res.status(401).json({ message: 'Not authorized' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).populate('tenant');
    if (!user) return res.status(401).json({ message: 'User not found' });
    req.user = user;
    next();
  } catch (e) {
    res.status(401).json({ message: 'Invalid token' });
  }
};

const ROLES = ['owner', 'accountant', 'viewer'];

export const role = (...allowed) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: 'Not authorized' });
  const userRole = req.user.role || 'viewer';
  if (allowed.length && !allowed.includes(userRole))
    return res.status(403).json({ message: 'Insufficient permissions' });
  next();
};
