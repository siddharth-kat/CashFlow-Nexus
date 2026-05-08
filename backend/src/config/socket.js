import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export const setupSocket = (io) => {
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Auth required'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch (e) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const tenantId = socket.user.tenant?.toString();
    if (tenantId) socket.join(`tenant:${tenantId}`);

    socket.on('disconnect', () => {});
  });
};

export const emitToTenant = (io, tenantId, event, data) => {
  io.to(`tenant:${tenantId}`).emit(event, data);
};
