import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';

// For routes that act on the cookie alone. A browser cannot add a custom header cross-site
// without a preflight, and CORS only approves CLIENT_URL.
export function requireCsrfHeader(req: Request, _res: Response, next: NextFunction) {
  if (req.get('X-Requested-With') !== 'CampusFlow') return next(new ApiError(403, 'Missing X-Requested-With header'));
  next();
}
