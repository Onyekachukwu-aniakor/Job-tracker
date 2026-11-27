import { Router } from 'express';
import * as contacts from '../controller/contactController.js';
import { validate } from '../middleware/validate.js';
import { idParam, listContactsQuery, createContactBody, updateContactBody } from '../validators/schemas.js';

const router = Router();

router.get('/', validate({ query: listContactsQuery }), contacts.listContacts);
router.post('/', validate({ body: createContactBody }), contacts.createContact);
router.patch('/:id', validate({ params: idParam, body: updateContactBody }), contacts.updateContact);
router.delete('/:id', validate({ params: idParam }), contacts.deleteContact);

export default router;
