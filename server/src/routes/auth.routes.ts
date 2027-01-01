import { Router } from 'express';
import * as auth from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { requireCsrfHeader } from '../middleware/csrf';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { loginSchema, registerSchema } from '../validators/auth.schema';

const router = Router();

router.post('/register', validate(registerSchema), asyncHandler(auth.register));
router.post('/login', validate(loginSchema), asyncHandler(auth.login));
router.post('/refresh', requireCsrfHeader, asyncHandler(auth.refresh));
router.post('/logout', requireCsrfHeader, asyncHandler(auth.logout));
router.get('/me', authenticate, asyncHandler(auth.me));

export default router;
