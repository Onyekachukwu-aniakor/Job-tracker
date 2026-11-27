import { Router } from 'express';
import * as jobs from '../controller/jobController.js';
import * as notes from '../controller/noteController.js';
import * as interviews from '../controller/interviewController.js';
import * as coverLetterFile from '../controller/coverLetterFileController.js';
import { validate } from '../middleware/validate.js';
import {
  idParam,
  jobIdParam,
  listJobsQuery,
  dashboardQuery,
  createJobBody,
  updateJobBody,
  noteBody,
  createInterviewBody,
  attachCoverLetterBody,
  coverLetterUploadBody,
} from '../validators/schemas.js';

const router = Router();

router.get('/', validate({ query: listJobsQuery }), jobs.listJobs);
router.get('/stats', validate({ query: dashboardQuery }), jobs.getJobStats); // before /:id
router.post('/', validate({ body: createJobBody }), jobs.createJob);
router.get('/:id', validate({ params: idParam }), jobs.getJob);
router.patch('/:id', validate({ params: idParam, body: updateJobBody }), jobs.updateJob);
router.delete('/:id', validate({ params: idParam }), jobs.deleteJob);

// Notes and interviews are listed and created under their job.
// Edit and delete them at /api/notes/:id and /api/interviews/:id.
router.get('/:jobId/notes', validate({ params: jobIdParam }), notes.listNotes);
router.post('/:jobId/notes', validate({ params: jobIdParam, body: noteBody }), notes.createNote);
router.get('/:jobId/interviews', validate({ params: jobIdParam }), interviews.listInterviews);
router.post('/:jobId/interviews', validate({ params: jobIdParam, body: createInterviewBody }), interviews.createInterview);

// Cover letter file (PDF/DOCX in private Neon Object Storage). See coverLetterFileController.js.
router.post('/:id/cover-letter/upload', validate({ params: idParam, body: coverLetterUploadBody }), coverLetterFile.createUploadUrl);
router.get('/:id/cover-letter/file', validate({ params: idParam }), coverLetterFile.downloadFile);
router.put('/:id/cover-letter/file', validate({ params: idParam, body: attachCoverLetterBody }), coverLetterFile.attachFile);
router.delete('/:id/cover-letter/file', validate({ params: idParam }), coverLetterFile.removeFile);

export default router;
