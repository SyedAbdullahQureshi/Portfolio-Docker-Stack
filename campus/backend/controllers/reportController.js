import { Report } from '../models/report.js';
import { cleanLongText } from '../middleware/validate.js';

/** POST /api/reports */
export async function createReport(req, res, next) {
  try {
    const reason = cleanLongText(req.body?.reason, 500);
    if (!reason) return res.status(422).json({ error: 'A reason is required.' });
    const id = await Report.create({
      report_type: ['post', 'comment', 'user'].includes(req.body?.report_type)
        ? req.body.report_type
        : 'post',
      post_id: req.body.post_id ? Number(req.body.post_id) : null,
      comment_id: req.body.comment_id ? Number(req.body.comment_id) : null,
      reported_user_id: req.body.reported_user_id ? Number(req.body.reported_user_id) : null,
      reporter_id: req.user.id,
      reason,
    });
    res.status(201).json({ message: 'Content reported. Thank you.', report_id: id });
  } catch (err) {
    next(err);
  }
}

/** GET /api/reports (admin) */
export async function listReports(req, res, next) {
  try {
    const { status } = req.query;
    const reports = await Report.findAll({ status: status || null });
    res.json({ reports });
  } catch (err) {
    next(err);
  }
}

/** PATCH /api/reports/:id (admin) */
export async function updateReport(req, res, next) {
  try {
    const status = ['pending', 'resolved', 'dismissed'].includes(req.body?.status)
      ? req.body.status
      : null;
    if (!status) return res.status(422).json({ error: 'Invalid status.' });
    await Report.setStatus(req.params.id, status);
    res.json({ message: `Report marked as ${status}.`, report: await Report.findById(req.params.id) });
  } catch (err) {
    next(err);
  }
}
