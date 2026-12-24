import { Post } from '../models/post.js';
import { Comment } from '../models/comment.js';
import { Like } from '../models/like.js';
import { Report } from '../models/report.js';
import { User } from '../models/user.js';
import { notifyNewComment } from '../services/notificationService.js';
import { cleanString, cleanLongText, collectErrors } from '../middleware/validate.js';

/** GET /api/posts */
export async function listPosts(req, res, next) {
  try {
    const { search } = req.query;
    const posts = await Post.findAll({ search: search || null });
    res.json({ posts });
  } catch (err) {
    next(err);
  }
}

/** GET /api/posts/:id */
export async function getPost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    const comments = await Post.findComments(post.id);
    res.json({ post, comments });
  } catch (err) {
    next(err);
  }
}

/** POST /api/posts */
export async function createPost(req, res, next) {
  try {
    const title = cleanString(req.body?.title, 200);
    const content = cleanLongText(req.body?.content, 5000);
    const errors = collectErrors({
      title: !title ? 'Title is required.' : null,
      content: !content ? 'Content is required.' : null,
    });
    if (errors) return res.status(422).json({ error: 'Validation failed.', details: errors });

    const id = await Post.create({ user_id: req.user.id, title, content });
    res.status(201).json({ message: 'Post created.', post: await Post.findById(id) });
  } catch (err) {
    next(err);
  }
}

/** PUT /api/posts/:id (owner only) */
export async function updatePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    if (post.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own posts.' });
    }
    const title = cleanString(req.body?.title, 200) || post.title;
    const content = cleanLongText(req.body?.content, 5000) || post.content;
    await Post.update(post.id, { title, content });
    res.json({ message: 'Post updated.', post: await Post.findById(post.id) });
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/posts/:id (owner or admin) */
export async function deletePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    if (post.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You can only delete your own posts.' });
    }
    await Post.delete(post.id);
    res.json({ message: 'Post deleted.' });
  } catch (err) {
    next(err);
  }
}

/** POST /api/posts/:id/like */
export async function likePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    const existing = await Like.find(post.id, req.user.id);
    if (existing) {
      return res.json({ message: 'Already liked.', liked: true, like_count: await Like.count(post.id) });
    }
    await Like.add(post.id, req.user.id);
    res.json({ message: 'Post liked.', liked: true, like_count: await Like.count(post.id) });
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/posts/:id/like */
export async function unlikePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    await Like.remove(post.id, req.user.id);
    res.json({ message: 'Like removed.', liked: false, like_count: await Like.count(post.id) });
  } catch (err) {
    next(err);
  }
}

/** POST /api/posts/:id/comments */
export async function createComment(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    const content = cleanLongText(req.body?.content, 2000);
    if (!content) return res.status(422).json({ error: 'Comment content is required.' });

    const id = await Comment.create({ post_id: post.id, user_id: req.user.id, content });
    const comment = await Comment.findById(id);
    if (post.user_id !== req.user.id) {
      notifyNewComment(post.user_id, req.user.full_name, post.title).catch(() => {});
    }
    res.status(201).json({ message: 'Comment added.', comment });
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/posts/:id/comments/:commentId (comment owner, post owner, or admin) */
export async function deleteComment(req, res, next) {
  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment || comment.post_id !== Number(req.params.id)) {
      return res.status(404).json({ error: 'Comment not found.' });
    }
    const authorized =
      req.user.role === 'admin' || comment.user_id === req.user.id || comment.post_user_id === req.user.id;
    if (!authorized) {
      return res.status(403).json({ error: 'You do not have permission to delete this comment.' });
    }
    await Comment.delete(comment.id);
    res.json({ message: 'Comment deleted.' });
  } catch (err) {
    next(err);
  }
}

/** POST /api/posts/:id/report */
export async function reportPost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    const reason = cleanLongText(req.body?.reason, 500);
    if (!reason) return res.status(422).json({ error: 'A reason is required.' });

    await Report.create({
      report_type: 'post',
      post_id: post.id,
      reported_user_id: post.user_id,
      reporter_id: req.user.id,
      reason,
    });
    res.status(201).json({ message: 'Post reported. Thank you.' });
  } catch (err) {
    next(err);
  }
}
