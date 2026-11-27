import { Router } from 'express';
import * as notes from '../controller/noteController.js';
import { validate } from '../middleware/validate.js';
import { idParam, noteBody } from '../validators/schemas.js';

// List and create live under /api/jobs/:jobId/notes (see jobRoutes.js).
const router = Router();

router.patch('/:id', validate({ params: idParam, body: noteBody }), notes.updateNote);
router.delete('/:id', validate({ params: idParam }), notes.deleteNote);

export default router;
