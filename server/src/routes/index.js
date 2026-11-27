// Mounts every route under /api (see src/index.js).
import { Router } from 'express';
import { sql } from '../config/db.js';
import { storageConfigured } from '../config/storage.js';
import { requireAuth } from '../middleware/auth.js';
import authRoutes from './authRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import jobRoutes from './jobRoutes.js';
import companyRoutes from './companyRoutes.js';
import contactRoutes from './contactRoutes.js';
import interviewRoutes from './interviewRoutes.js';
import noteRoutes from './noteRoutes.js';
import { search } from '../controller/searchController.js';
import { validate } from '../middleware/validate.js';
import { searchQuery } from '../validators/schemas.js';

const router = Router();

// ---- public ----
router.get('/health', async (_req, res) => {
  await sql`SELECT 1`;
  // features: what this deployment has set up, so the UI can hide what's missing.
  res.json({ status: 'ok', database: 'connected', features: { cover_letter_files: storageConfigured } });
});
router.use('/auth', authRoutes); // /auth/me applies requireAuth itself

// ---- logged-in users only ----
router.use(requireAuth);
router.use('/dashboard', dashboardRoutes);
router.use('/jobs', jobRoutes);
router.use('/companies', companyRoutes);
router.use('/contacts', contactRoutes);
router.use('/interviews', interviewRoutes);
router.use('/notes', noteRoutes);
router.get('/search', validate({ query: searchQuery }), search);

export default router;
