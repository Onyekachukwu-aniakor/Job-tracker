import { Router } from 'express';
import * as auth from '../controller/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginLimiter, passwordResetLimiter, registerLimiter } from '../middleware/rateLimit.js';
import { registerBody, loginBody, forgotPasswordBody, resetPasswordBody } from '../validators/schemas.js';

const router = Router();

router.post('/register', registerLimiter, validate({ body: registerBody }), auth.register);
router.post('/login', loginLimiter, validate({ body: loginBody }), auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireAuth, auth.me);
router.post('/forgot-password', passwordResetLimiter, validate({ body: forgotPasswordBody }), auth.forgotPassword);
router.post('/reset-password', passwordResetLimiter, validate({ body: resetPasswordBody }), auth.resetPassword);

export default router;
