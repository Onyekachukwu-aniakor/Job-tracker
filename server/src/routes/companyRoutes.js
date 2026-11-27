import { Router } from 'express';
import * as companies from '../controller/companyController.js';
import { validate } from '../middleware/validate.js';
import { idParam, listCompaniesQuery, createCompanyBody, updateCompanyBody } from '../validators/schemas.js';

const router = Router();

router.get('/', validate({ query: listCompaniesQuery }), companies.listCompanies);
router.post('/', validate({ body: createCompanyBody }), companies.createCompany);
router.get('/:id', validate({ params: idParam }), companies.getCompany);
router.patch('/:id', validate({ params: idParam, body: updateCompanyBody }), companies.updateCompany);

export default router;
