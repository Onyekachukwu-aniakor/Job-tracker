import { Router } from 'express';
import { getDashboard } from '../controller/dashboardController.js';
import { validate } from '../middleware/validate.js';
import { dashboardQuery } from '../validators/schemas.js';

const router = Router();

router.get('/', validate({ query: dashboardQuery }), getDashboard);

export default router;
