import { Router } from 'express';
import {
  ListInboxQuery,
  deleteAllMessages,
  deleteMessage,
  listInbox,
  markAllRead,
  markRead,
  unreadCount,
} from '../inbox/inbox.service';
import { requireAuth } from '../authMiddleware';
import { RegisterDevice, registerDevice, unregisterDevice } from '../push/push.service';

// v1.15: the signed-in customer's inbox (the bell). Mounted at /notifications.
export const inboxRouter: Router = Router();

const userId = (req: { auth?: { userId?: string } }) => req.auth?.userId ?? '';
const idParam = (req: { params: Record<string, unknown> }) =>
  typeof req.params.id === 'string' ? req.params.id : '';

inboxRouter.get('/', requireAuth, async (req, res) => {
  res.status(200).json(await listInbox(userId(req), ListInboxQuery.parse(req.query)));
});

// v1.20 the app registers its push token after sign-in, and removes it on sign-out.
inboxRouter.post('/push-devices', requireAuth, async (req, res) => {
  await registerDevice(userId(req), RegisterDevice.parse(req.body));
  res.status(204).send();
});

inboxRouter.delete('/push-devices/:token', requireAuth, async (req, res) => {
  const token = typeof req.params.token === 'string' ? req.params.token : '';
  await unregisterDevice(userId(req), token);
  res.status(204).send();
});

inboxRouter.get('/unread-count', requireAuth, async (req, res) => {
  res.status(200).json({ unread: await unreadCount(userId(req)) });
});

inboxRouter.post('/read-all', requireAuth, async (req, res) => {
  res.status(200).json(await markAllRead(userId(req)));
});

inboxRouter.post('/:id/read', requireAuth, async (req, res) => {
  await markRead(userId(req), idParam(req));
  res.status(204).send();
});

inboxRouter.delete('/', requireAuth, async (req, res) => {
  res.status(200).json(await deleteAllMessages(userId(req)));
});

inboxRouter.delete('/:id', requireAuth, async (req, res) => {
  await deleteMessage(userId(req), idParam(req));
  res.status(204).send();
});
