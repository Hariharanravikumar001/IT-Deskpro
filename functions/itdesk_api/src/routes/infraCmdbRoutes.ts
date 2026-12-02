import { Router } from 'express';
import { z } from 'zod';
import { hasPermission } from '../../../../shared/src/rbac';
import type {
  Asset,
  CMDBRelationship,
  ITService,
  NetworkDevice,
  ServerRecord,
  SoftwareLicense,
  User,
} from '../../../../shared/src/types';
import {
  type AppRequest,
  assertTenantRow,
  requireAuth,
  requirePermission,
  sendSuccess,
  validateBody,
} from '../middleware/security';
import { recordAudit } from '../services/auditService';
import { analyzeCmdbBlastRadius } from '../services/cmdbService';
import { computeAssetLifecycleIntelligence, computeLicenseCompliance } from '../services/enterpriseOpsService';

export const infraCmdbRouter = Router();
infraCmdbRouter.use(requireAuth());

infraCmdbRouter.get('/assets', async (req, res) => {
  const appReq = req as AppRequest;
  const assets = await appReq.store.list<Asset>('Assets', appReq.auth!.orgId);
  if (hasPermission(appReq.auth!.role, 'assets:read')) {
    sendSuccess(res, assets);
    return;
  }
  sendSuccess(res, assets.filter((a) => a.assigned_user_id === appReq.auth!.userId));
});

infraCmdbRouter.post(
  '/assets',
  requirePermission('assets:manage'),
  validateBody(
    z.object({
      asset_tag: z.string().trim().min(2).max(60),
      name: z.string().trim().min(2).max(140),
      asset_type: z.enum(['laptop', 'desktop', 'mobile', 'peripheral', 'appliance']),
      manufacturer: z.string().trim().max(80).default(''),
      model: z.string().trim().max(80).default(''),
      serial_number: z.string().trim().max(100).default(''),
      purchase_cost: z.number().min(0).default(0),
      purchase_date: z.string().optional().default(''),
      warranty_expiry: z.string().optional().default(''),
      location_id: z.string().optional().default(''),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const asset = await appReq.store.insert('Assets', {
      org_id: appReq.auth!.orgId,
      ...req.body,
      status: 'in_stock',
    });
    await recordAudit(appReq.store, {
      orgId: appReq.auth!.orgId,
      actorId: appReq.auth!.userId,
      actorEmail: appReq.auth!.email,
      action: 'asset.created',
      resourceType: 'Asset',
      resourceId: asset.ROWID,
      details: { asset_tag: req.body.asset_tag },
    });
    sendSuccess(res, asset, 201);
  }
);

infraCmdbRouter.post(
  '/assets/:id/assign',
  requirePermission('assets:manage'),
  validateBody(z.object({ user_id: z.string().min(1), notes: z.string().max(400).optional().default('') })),
  async (req, res) => {
    const appReq = req as AppRequest;
    const asset = await appReq.store.findById<Asset>('Assets', String(req.params.id));
    if (!assertTenantRow(asset, appReq.auth!.orgId, res, 'Asset')) return;
    const targetUser = await appReq.store.findById<User>('Users', req.body.user_id);
    if (!assertTenantRow(targetUser, appReq.auth!.orgId, res, 'Target User')) return;

    await appReq.store.insert('AssetAssignments', {
      org_id: appReq.auth!.orgId,
      asset_id: asset.ROWID,
      user_id: targetUser.ROWID,
      assigned_by: appReq.auth!.userId,
      assigned_at: new Date().toISOString(),
      notes: req.body.notes,
    });
    const updated = await appReq.store.update<Asset>('Assets', asset.ROWID, {
      status: 'assigned',
      assigned_user_id: targetUser.ROWID,
    });
    sendSuccess(res, updated);
  }
);

infraCmdbRouter.patch(
  '/assets/:id',
  requirePermission('assets:manage'),
  validateBody(
    z.object({
      status: z.enum(['in_stock', 'assigned', 'maintenance', 'retired', 'disposed']).optional(),
      warranty_expiry: z.string().optional(),
      purchase_cost: z.number().min(0).optional(),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const asset = await appReq.store.findById<Asset>('Assets', String(req.params.id));
    if (!assertTenantRow(asset, appReq.auth!.orgId, res, 'Asset')) return;
    const patch: Partial<Asset> = { ...req.body };
    if (req.body.status === 'in_stock' || req.body.status === 'disposed' || req.body.status === 'retired') {
      patch.assigned_user_id = '';
    }
    sendSuccess(res, await appReq.store.update('Assets', asset.ROWID, patch));
  }
);

infraCmdbRouter.get('/assets/intelligence', requirePermission('analytics:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const assets = await appReq.store.list<Asset>('Assets', appReq.auth!.orgId);
  const licenses = await appReq.store.list<SoftwareLicense>('SoftwareLicenses', appReq.auth!.orgId);
  sendSuccess(res, computeAssetLifecycleIntelligence(assets, licenses));
});

infraCmdbRouter.get('/licenses/compliance', requirePermission('assets:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const licenses = await appReq.store.list<SoftwareLicense>('SoftwareLicenses', appReq.auth!.orgId);
  sendSuccess(res, computeLicenseCompliance(licenses));
});

infraCmdbRouter.get('/licenses', requirePermission('assets:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<SoftwareLicense>('SoftwareLicenses', appReq.auth!.orgId));
});

infraCmdbRouter.post(
  '/licenses',
  requirePermission('assets:manage'),
  validateBody(
    z.object({
      software_name: z.string().trim().min(2).max(140),
      license_type: z.enum(['per_seat', 'site', 'floating']),
      total_seats: z.number().int().min(1),
      used_seats: z.number().int().min(0).default(0),
      annual_cost: z.number().min(0).default(0),
      renewal_date: z.string().optional().default(''),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const row = await appReq.store.insert('SoftwareLicenses', {
      org_id: appReq.auth!.orgId,
      ...req.body,
      assigned_users_json: '[]',
    });
    sendSuccess(res, row, 201);
  }
);

infraCmdbRouter.get('/network-devices', requirePermission('assets:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<NetworkDevice>('NetworkDevices', appReq.auth!.orgId));
});

infraCmdbRouter.post(
  '/network-devices',
  requirePermission('network:manage'),
  validateBody(
    z.object({
      hostname: z.string().trim().min(2).max(120),
      device_type: z.enum(['router', 'switch', 'firewall', 'access_point', 'vpn_gateway']),
      ip_address: z.string().trim().min(7).max(64),
      subnet: z.string().trim().max(64).default('10.0.0.0/24'),
      vlan: z.string().trim().max(40).optional().default(''),
      firmware_version: z.string().trim().max(60).optional().default(''),
      status: z.enum(['operational', 'degraded', 'down', 'maintenance']).default('operational'),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    sendSuccess(
      res,
      await appReq.store.insert('NetworkDevices', { org_id: appReq.auth!.orgId, ...req.body }),
      201
    );
  }
);

infraCmdbRouter.get('/servers', requirePermission('assets:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<ServerRecord>('Servers', appReq.auth!.orgId));
});

infraCmdbRouter.post(
  '/servers',
  requirePermission('servers:manage'),
  validateBody(
    z.object({
      hostname: z.string().trim().min(2).max(120),
      environment: z.enum(['production', 'staging', 'development', 'dr']),
      os_name: z.string().trim().min(2).max(100),
      ip_address: z.string().trim().min(7).max(64),
      cpu_cores: z.number().int().min(1).default(4),
      memory_gb: z.number().int().min(1).default(16),
      storage_gb: z.number().int().min(10).default(250),
      status: z.enum(['healthy', 'degraded', 'maintenance', 'offline']).default('healthy'),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    sendSuccess(
      res,
      await appReq.store.insert('Servers', {
        org_id: appReq.auth!.orgId,
        ...req.body,
        owner_id: appReq.auth!.userId,
      }),
      201
    );
  }
);

infraCmdbRouter.get('/services', async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<ITService>('Services', appReq.auth!.orgId));
});

infraCmdbRouter.post(
  '/services',
  requirePermission('cmdb:manage'),
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(120),
      category: z.string().trim().min(2).max(80),
      description: z.string().trim().max(1000).default(''),
      criticality: z.enum(['tier_1', 'tier_2', 'tier_3']).default('tier_2'),
      catalog_enabled: z.boolean().default(true),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    sendSuccess(
      res,
      await appReq.store.insert('Services', {
        org_id: appReq.auth!.orgId,
        ...req.body,
        owner_id: appReq.auth!.userId,
        status: 'operational',
      }),
      201
    );
  }
);

infraCmdbRouter.get('/cmdb/relationships', requirePermission('assets:read'), async (req, res) => {
  const appReq = req as AppRequest;
  sendSuccess(res, await appReq.store.list<CMDBRelationship>('CMDBRelationships', appReq.auth!.orgId));
});

infraCmdbRouter.post(
  '/cmdb/relationships',
  requirePermission('cmdb:manage'),
  validateBody(
    z.object({
      source_type: z.enum(['asset', 'server', 'network', 'service', 'license']),
      source_id: z.string().min(1),
      source_label: z.string().trim().min(1).max(120),
      relationship_type: z.enum(['depends_on', 'hosts', 'connects_to', 'uses']),
      target_type: z.enum(['asset', 'server', 'network', 'service', 'license']),
      target_id: z.string().min(1),
      target_label: z.string().trim().min(1).max(120),
      criticality: z.enum(['low', 'medium', 'high']).default('medium'),
    })
  ),
  async (req, res) => {
    const appReq = req as AppRequest;
    const edge = await appReq.store.insert('CMDBRelationships', {
      org_id: appReq.auth!.orgId,
      ...req.body,
    });
    sendSuccess(res, edge, 201);
  }
);

infraCmdbRouter.get('/cmdb/impact/:nodeId', requirePermission('assets:read'), async (req, res) => {
  const appReq = req as AppRequest;
  const rels = await appReq.store.list<CMDBRelationship>('CMDBRelationships', appReq.auth!.orgId);
  sendSuccess(res, analyzeCmdbBlastRadius(String(req.params.nodeId), rels));
});
