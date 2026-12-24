import { Event } from '../models/event.js';
import { EventRegistration } from '../models/eventRegistration.js';
import { User } from '../models/user.js';
import { notifyEventRegistration } from '../services/notificationService.js';
import { cleanString, cleanLongText, isValidDate, collectErrors } from '../middleware/validate.js';

/** GET /api/events */
export async function listEvents(req, res, next) {
  try {
    const { search, category, upcoming } = req.query;
    const events = await Event.findAll({
      search: search || null,
      category: category || null,
      upcomingOnly: upcoming === 'true' || upcoming === '1',
    });
    res.json({ events });
  } catch (err) {
    next(err);
  }
}

/** GET /api/events/:id */
export async function getEvent(req, res, next) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    res.json({ event });
  } catch (err) {
    next(err);
  }
}

/** POST /api/events (faculty, admin) */
export async function createEvent(req, res, next) {
  try {
    const body = req.body || {};
    const category = cleanString(body.category, 100) || 'General';
    const title = cleanString(body.title, 200);
    const description = cleanLongText(body.description, 2000);
    const location = cleanString(body.location, 255);
    const event_date = body.event_date;
    const capacity = body.capacity ? Number(body.capacity) : 0;

    const errors = collectErrors({
      title: !title ? 'Title is required.' : null,
      event_date: !isValidDate(event_date) ? 'A valid event date is required.' : null,
    });
    if (errors) return res.status(422).json({ error: 'Validation failed.', details: errors });

    const id = await Event.create({
      user_id: req.user.id,
      category,
      title,
      description,
      location,
      event_date,
      capacity,
    });
    res.status(201).json({ message: 'Event created.', event: await Event.findById(id) });
  } catch (err) {
    next(err);
  }
}

/** PUT /api/events/:id (organizer or admin) */
export async function updateEvent(req, res, next) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    if (event.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You can only edit your own events.' });
    }
    const body = req.body || {};
    const event_date = body.event_date;
    const errors = collectErrors({
      event_date: event_date !== undefined && !isValidDate(event_date) ? 'A valid event date is required.' : null,
    });
    if (errors) return res.status(422).json({ error: 'Validation failed.', details: errors });

    await Event.update(event.id, {
      category: cleanString(body.category, 100) || event.category,
      title: cleanString(body.title, 200) || event.title,
      description: body.description !== undefined ? cleanLongText(body.description, 2000) : event.description,
      location: body.location !== undefined ? cleanString(body.location, 255) : event.location,
      event_date: event_date || event.event_date,
      capacity: body.capacity !== undefined ? Number(body.capacity) : event.capacity,
    });
    res.json({ message: 'Event updated.', event: await Event.findById(event.id) });
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/events/:id (organizer or admin) */
export async function deleteEvent(req, res, next) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    if (event.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You can only delete your own events.' });
    }
    await Event.delete(event.id);
    res.json({ message: 'Event deleted.' });
  } catch (err) {
    next(err);
  }
}

/** POST /api/events/:id/register */
export async function registerForEvent(req, res, next) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    const existing = await EventRegistration.find(event.id, req.user.id);
    if (existing) return res.json({ message: 'You are already registered for this event.', registered: true });

    if (event.capacity > 0) {
      const countRow = await EventRegistration.listParticipants(event.id);
      if (countRow.n >= event.capacity) {
        return res.status(409).json({ error: 'This event is full.' });
      }
    }
    await EventRegistration.register(event.id, req.user.id);
    if (event.user_id !== req.user.id) {
      notifyEventRegistration(event.user_id, req.user.full_name, event.title).catch(() => {});
    }
    res.status(201).json({ message: 'Registered for event.', registered: true });
  } catch (err) {
    next(err);
  }
}

/** DELETE /api/events/:id/register */
export async function unregisterFromEvent(req, res, next) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    await EventRegistration.unregister(event.id, req.user.id);
    res.json({ message: 'Unregistered from event.', registered: false });
  } catch (err) {
    next(err);
  }
}

/** GET /api/events/:id/participants */
export async function listParticipants(req, res, next) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    const { query } = await import('../config/db.js');
    const participants = await query(
      `SELECT u.id, u.full_name, u.role, r.created_at
         FROM event_registrations r
         JOIN users u ON u.id = r.user_id
        WHERE r.event_id = ?
        ORDER BY r.created_at`,
      [event.id]
    );
    res.json({ participants });
  } catch (err) {
    next(err);
  }
}
