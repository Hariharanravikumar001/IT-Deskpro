import express, { type NextFunction, type Request, type Response } from 'express';
import { ROLE_DEFINITIONS, ROLES } from '../../../shared/src/rbac';
import type { IDataStore } from './datastore/store';
import { type AppRequest, type MailSender, createRateLimiter, sendError, sendSuccess } from './middleware/security';
import { authRouter } from './routes/authRoutes';
import { enterpriseExpansionRouter } from './routes/enterpriseExpansionRoutes';
import { governanceRouter } from './routes/governanceRoutes';
import { infraCmdbRouter } from './routes/infraCmdbRoutes';
import { opsAdminRouter } from './routes/opsAdminRoutes';
import { orgUserRouter } from './routes/orgUserRoutes';
import { ticketIncidentRouter } from './routes/ticketIncidentRoutes';

export function createApp(store: IDataStore, sendMail?: MailSender) {
  const app = express();

  app.use(express.json({ limit: '12mb' }));
  app.use(createRateLimiter(240, 60_000));

  app.use((req, _res, next) => {
    (req as AppRequest).store = store;
    if (sendMail) (req as AppRequest).sendMail = sendMail;
    next();
  });

  app.get('/api/v1/health', (_req, res) => {
    sendSuccess(res, {
      project: 'ITDeskpro',
      service: 'itdesk_api',
      runtime: process.env.CATALYST_PROJECT_ID || process.env.X_ZOHO_CATALYST_PROJECT_ID ? 'zoho_catalyst' : 'local_node',
      status: 'operational',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/v1/meta/roles', (_req, res) => {
    sendSuccess(
      res,
      ROLES.map((r) => ROLE_DEFINITIONS[r])
    );
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', orgUserRouter);
  app.use('/api/v1', ticketIncidentRouter);
  app.use('/api/v1', infraCmdbRouter);
  app.use('/api/v1', governanceRouter);
  app.use('/api/v1', enterpriseExpansionRouter);
  app.use('/api/v1', opsAdminRouter);

  app.use((_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'API endpoint not found.');
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err.message);
    sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
  });

  return app;
}
