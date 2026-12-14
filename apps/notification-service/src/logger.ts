import pino from 'pino';
import { config } from './config';

// sync:true so shutdown log lines actually flush before process.exit -
// otherwise the last few lines of the shutdown trace are silently lost.
const destination = pino.destination({ sync: true });

export const logger = pino(
  {
    level: config.logLevel,
    name: 'notification',
    // Never write customers' sign-in tokens / cookies into the logs.
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.headers["x-qr-browser-key"]',
        'req.headers["x-razorpay-signature"]',
        'res.headers["set-cookie"]',
      ],
      censor: '[hidden]',
    },
  },
  destination,
);
