import type { IncomingMessage, ServerResponse } from 'node:http';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const catalyst = require('zcatalyst-sdk-node');
import { createApp } from './app';
import { CatalystDataStore } from './datastore/store';

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  const catalystApp = catalyst.initialize(req);
  const store = new CatalystDataStore(catalystApp);
  const expressApp = createApp(store);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  expressApp(req as any, res as any);
}

module.exports = handler;
