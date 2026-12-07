import jwt from 'jsonwebtoken';
import Learner from '../models/Learner.js';

const getJwtSecret = () =>
  process.env.JWT_SECRET || 'neurolearn-dev-jwt-secret-change-in-production';

export function signToken(learner) {
  return jwt.sign(
    {
      id: learner._id.toString(),
      username: learner.username,
      role: learner.role,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

/**
 * Require a valid Bearer JWT and attach req.learner.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const learner = await Learner.findById(decoded.id);
    if (!learner) {
      return res.status(401).json({ error: 'Learner account not found' });
    }

    req.learner = learner;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Optionally attach req.learner if a valid JWT is present; falls back cleanly to null.
 */
export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (token) {
      const decoded = jwt.verify(token, getJwtSecret());
      const learner = await Learner.findById(decoded.id);
      if (learner) req.learner = learner;
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireEducator(req, res, next) {
  if (!req.learner || req.learner.role !== 'educator') {
    return res.status(403).json({ error: 'Educator privileges required' });
  }
  next();
}
