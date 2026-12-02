import type { IncomingMessage, ServerResponse } from 'node:http';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const catalyst = require('zcatalyst-sdk-node');
import { createApp } from './app';
import { CatalystDataStore } from './datastore/store';

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  const catalystApp = catalyst.initialize(req);
  const store = new CatalystDataStore(catalystApp);
  const sendMail = async ({ to, subject, content }: { to: string; subject: string; content: string }) => {
    const fromEmail = process.env.CATALYST_MAIL_FROM;
    if (!fromEmail) return false;
    try {
      await catalystApp.email().sendMail({
        from_email: fromEmail,
        to_email: to,
        subject,
        content,
        html_mode: false,
        display_name: 'ITDesk Pro Security',
      });
      return true;
    } catch (err) {
      console.warn('Catalyst Mail dispatch failed:', err instanceof Error ? err.message : err);
      return false;
    }
  };
  const expressApp = createApp(store, sendMail);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  expressApp(req as any, res as any);
}

module.exports = handler;
