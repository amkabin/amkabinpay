import express from 'express';
import type { Request, Response } from 'express';
import { processCallback } from '../services/payment.service.js';

const router = express.Router();

// Daraja sends callbacks as JSON. Do not apply JSON body parsing limits that
// would reject the callback; express.json() is already applied globally.
router.post('/', async (req: Request, res: Response) => {
  const result = await processCallback(req.body);
  res.json({ success: true, data: result });
});

export default router;
