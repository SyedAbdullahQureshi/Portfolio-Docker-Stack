import { Router } from 'express';
import {
  listPosts,
  getPost,
  createPost,
  updatePost,
  deletePost,
  likePost,
  unlikePost,
  createComment,
  deleteComment,
  reportPost,
} from '../controllers/postController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, listPosts);
router.get('/:id', requireAuth, getPost);
router.post('/', requireAuth, createPost);
router.put('/:id', requireAuth, updatePost);
router.delete('/:id', requireAuth, deletePost);
router.post('/:id/like', requireAuth, likePost);
router.delete('/:id/like', requireAuth, unlikePost);
router.post('/:id/comments', requireAuth, createComment);
router.delete('/:id/comments/:commentId', requireAuth, deleteComment);
router.post('/:id/report', requireAuth, reportPost);

export default router;
