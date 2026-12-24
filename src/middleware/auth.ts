import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in with Google to save changes.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Please sign in with Google to save changes.' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
    return;
  } catch (error) {
    const code = (error as { code?: string })?.code ?? '';
    console.error('Error verifying Firebase ID token:', code, error);
    const message =
      code === 'auth/id-token-expired'
        ? 'Your sign-in session expired. Please sign in again.'
        : 'Could not verify your sign-in session. Please sign in again.';
    res.status(401).json({ error: message });
    return;
  }
};
