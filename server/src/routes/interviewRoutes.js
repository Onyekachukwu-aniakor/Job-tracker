import { Router } from 'express';
import * as interviews from '../controller/interviewController.js';
import { validate } from '../middleware/validate.js';
import { idParam, updateInterviewBody } from '../validators/schemas.js';

// List and create live under /api/jobs/:jobId/interviews (see jobRoutes.js).
const router = Router();

router.patch('/:id', validate({ params: idParam, body: updateInterviewBody }), interviews.updateInterview);
router.delete('/:id', validate({ params: idParam }), interviews.deleteInterview);

export default router;
