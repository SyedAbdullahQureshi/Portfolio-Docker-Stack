import { Router } from 'express';
import {
  listMaterials,
  createMaterial,
  downloadMaterial,
  deleteMaterial,
} from '../controllers/materialController.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';

const router = Router();

router.get('/', requireAuth, listMaterials);
router.post('/', requireAuth, uploadMiddleware, createMaterial);
router.get('/:id/download', requireAuth, downloadMaterial);
router.delete('/:id', requireAuth, deleteMaterial);

export default router;
