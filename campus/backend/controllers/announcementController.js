import { Announcement } from '../models/announcement.js';
import { notifyNewAnnouncement } from '../services/notificationService.js';
import { cleanString, cleanLongText, collectErrors } from '../middleware/validate.js';

/** GET /api/announcements */
export async function listAnnouncements(req, res, next) {
  try {
    const { search, category, pinned } = req.query;
    const announcements = await Announcement.findAll({
      search: search || null,
      category: category || null,
      pinnedOnly: pinned === 'true' || pinned === '1',
    });
    res.json({ announcements });
  } catch (err) {
    next(err);
  }
}

/** GET /api/announcements/:id */
export async function getAnnouncement(req, res, next) {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) return res.status(404).json({ error: 'Announcement not found.' });
    res.json({ announcement });
  } catch (err) {
    next(err);
  }
}

/** POST /api/announcements (faculty, admin) */
export async function createAnnouncement(req, res, next) {
  try {
    const body = req.body || {};
    const category = body.category;
    const title = cleanString(body.title, 200);
    const content = cleanLongText(body.content, 5000);

    const errors = collectErrors({
      category: !Announcement.validCategories.includes(category)
        ? 'Invalid category.'
        : null,
      title: !title ? 'Title is required.' : null,
      content: !content ? 'Content is required.' : null,
    });
    if (errors) return res.status(422).json({ error: 'Validation failed.', details: errors });

    const id = await Announcement.create({
      user_id: req.user.id,
      category,
      title,
      content,
      is_pinned: body.is_pinned ? true : false,
    });
    const announcement = await Announcement.findById(id);
    notifyNewAnnouncement(announcement).catch(() => {});
    res.status(201).json({ message: 'Announcement created.', announcement });
  } catch (err) {
    next(err);
  }
}

/** PUT /api/announcements/:id (author, faculty, admin) */
export async function updateAnnouncement(req, res, next) {
  try {
    const existing = await Announcement.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Announcement not found.' });
    const authorized = req.user.role === 'admin' || existing.user_id === req.user.id;
    if (!authorized) return res.status(403).json({ error: 'You can only edit your own announcements.' });

    const body = req.body || {};
    const category = body.category || existing.category;
    const title = cleanString(body.title, 200) || existing.title;
    const content = cleanLongText(body.content, 5000) || existing.content;

    const errors = collectErrors({
      category: !Announcement.validCategories.includes(category) ? 'Invalid category.' : null,
      title: !title ? 'Title is required.' : null,
      content: !content ? 'Content is required.' : null,
    });
    if (errors) return res.status(422).json({ error: 'Validation failed.', details: errors });

    await Announcement.update(existing.id, {
      category,
      title,
      content,
      is_pinned: body.is_pinned ? true : existing.is_pinned,
    });
    res.json({ message: 'Announcement updated.', announcement: await Announcement.findById(existing.id) });
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/announcements/:id (author, admin) */
export async function deleteAnnouncement(req, res, next) {
  try {
    const existing = await Announcement.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Announcement not found.' });
    const authorized = req.user.role === 'admin' || existing.user_id === req.user.id;
    if (!authorized) return res.status(403).json({ error: 'You can only delete your own announcements.' });

    await Announcement.delete(existing.id);
    res.json({ message: 'Announcement deleted.' });
  } catch (err) {
    next(err);
  }
}
