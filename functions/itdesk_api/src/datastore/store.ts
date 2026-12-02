import crypto from 'node:crypto';

export interface DataRow {
  ROWID: string;
  CREATEDTIME?: string;
  MODIFIEDTIME?: string;
}

export type AnyDataRow = DataRow & Record<string, unknown>;

export interface QueryOptions {
  filter?: Record<string, unknown>;
  search?: { fields: string[]; query: string };
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface StratusUploadResult {
  bucket: string;
  key: string;
  size_bytes: number;
  mime_type: string;
  signed_url: string;
}

export interface IDataStore {
  insert<T extends object>(table: string, data: T): Promise<T & DataRow>;
  findById<T extends DataRow = AnyDataRow>(table: string, rowId: string): Promise<T | null>;
  list<T extends DataRow = AnyDataRow>(table: string, orgId: string | null, opts?: QueryOptions): Promise<T[]>;
  update<T extends DataRow = AnyDataRow>(table: string, rowId: string, patch: Partial<T> | Record<string, unknown>): Promise<T | null>;
  remove(table: string, rowId: string): Promise<boolean>;
  putStratusObject(bucket: string, key: string, contentBase64: string, mimeType: string): Promise<StratusUploadResult>;
  getStratusSignedUrl(bucket: string, key: string): Promise<string>;
}

export class InMemoryDataStore implements IDataStore {
  private tables = new Map<string, Map<string, Record<string, unknown> & DataRow>>();
  private stratus = new Map<string, { contentBase64: string; mimeType: string }>();
  private seq = 1000;

  private getTable(name: string): Map<string, Record<string, unknown> & DataRow> {
    let tbl = this.tables.get(name);
    if (!tbl) {
      tbl = new Map();
      this.tables.set(name, tbl);
    }
    return tbl;
  }

  async insert<T extends object>(table: string, data: T): Promise<T & DataRow> {
    const now = new Date().toISOString();
    const rowId = String(++this.seq);
    const row = {
      ...(data as Record<string, unknown>),
      ROWID: rowId,
      CREATEDTIME: now,
      MODIFIEDTIME: now,
    } as T & DataRow;
    this.getTable(table).set(rowId, row as Record<string, unknown> & DataRow);
    return structuredClone(row);
  }

  async findById<T extends DataRow = AnyDataRow>(table: string, rowId: string): Promise<T | null> {
    const row = this.getTable(table).get(String(rowId));
    return row ? (structuredClone(row) as unknown as T) : null;
  }

  async list<T extends DataRow = AnyDataRow>(table: string, orgId: string | null, opts?: QueryOptions): Promise<T[]> {
    let rows = Array.from(this.getTable(table).values());
    if (orgId !== null) {
      rows = rows.filter(
        (r) =>
          String(r.org_id ?? r.ROWID) === String(orgId) ||
          (table === 'Organizations' && String(r.ROWID) === String(orgId))
      );
    }
    if (opts?.filter) {
      for (const [k, v] of Object.entries(opts.filter)) {
        if (v === undefined || v === null || v === '') continue;
        rows = rows.filter((r) => r[k] === v);
      }
    }
    if (opts?.search && opts.search.query.trim()) {
      const q = opts.search.query.trim().toLowerCase();
      rows = rows.filter((r) =>
        opts.search!.fields.some((f) => String(r[f] ?? '').toLowerCase().includes(q))
      );
    }
    const sortBy = opts?.sortBy || 'CREATEDTIME';
    const dir = opts?.sortDir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      const av = String(a[sortBy] ?? '');
      const bv = String(b[sortBy] ?? '');
      return av.localeCompare(bv) * dir;
    });
    const offset = opts?.offset ?? 0;
    const limit = opts?.limit ?? 200;
    return rows.slice(offset, offset + limit).map((r) => structuredClone(r) as unknown as T);
  }

  async update<T extends DataRow = AnyDataRow>(
    table: string,
    rowId: string,
    patch: Partial<T> | Record<string, unknown>
  ): Promise<T | null> {
    const tbl = this.getTable(table);
    const existing = tbl.get(String(rowId));
    if (!existing) return null;
    const updated = {
      ...existing,
      ...(patch as Record<string, unknown>),
      ROWID: existing.ROWID,
      MODIFIEDTIME: new Date().toISOString(),
    };
    tbl.set(String(rowId), updated);
    return structuredClone(updated) as unknown as T;
  }

  async remove(table: string, rowId: string): Promise<boolean> {
    return this.getTable(table).delete(String(rowId));
  }

  async putStratusObject(
    bucket: string,
    key: string,
    contentBase64: string,
    mimeType: string
  ): Promise<StratusUploadResult> {
    const fullKey = `${bucket}/${key}`;
    this.stratus.set(fullKey, { contentBase64, mimeType });
    const sizeBytes = Buffer.from(contentBase64, 'base64').byteLength;
    return {
      bucket,
      key,
      size_bytes: sizeBytes,
      mime_type: mimeType,
      signed_url: `/api/v1/stratus/preview/${encodeURIComponent(key)}`,
    };
  }

  async getStratusSignedUrl(bucket: string, key: string): Promise<string> {
    const sig = crypto.createHash('sha256').update(`${bucket}:${key}`).digest('hex').slice(0, 12);
    return `/api/v1/stratus/preview/${encodeURIComponent(key)}?sig=${sig}`;
  }
}

export class CatalystDataStore implements IDataStore {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(private readonly catalystApp: any) {}

  private escapeSql(val: unknown): string {
    return String(val).replace(/'/g, "''");
  }

  private toCatalystRow(table: string, data: Record<string, unknown>): Record<string, unknown> {
    if ((table === 'Tickets' || table === 'SLAConfigurations') && 'priority' in data) {
      const { priority, ...rest } = data;
      return { ...rest, priority_level: priority };
    }
    return data;
  }

  private fromCatalystRow<T>(table: string, row: Record<string, unknown>): T {
    const mapped = { ...row, ROWID: String(row.ROWID) } as Record<string, unknown>;
    if ((table === 'Tickets' || table === 'SLAConfigurations') && 'priority_level' in mapped) {
      mapped.priority = mapped.priority_level;
    }
    return mapped as unknown as T;
  }

  async insert<T extends object>(table: string, data: T): Promise<T & DataRow> {
    const payload = this.toCatalystRow(table, data as Record<string, unknown>);
    const inserted = await this.catalystApp.datastore().table(table).insertRow(payload);
    return this.fromCatalystRow<T & DataRow>(table, { ...(data as Record<string, unknown>), ...inserted });
  }

  async findById<T extends DataRow = AnyDataRow>(table: string, rowId: string): Promise<T | null> {
    try {
      const row = await this.catalystApp.datastore().table(table).getRow(rowId);
      return row ? this.fromCatalystRow<T>(table, row) : null;
    } catch {
      return null;
    }
  }

  async list<T extends DataRow = AnyDataRow>(table: string, orgId: string | null, opts?: QueryOptions): Promise<T[]> {
    const clauses: string[] = [];
    if (orgId !== null) {
      const col = table === 'Organizations' ? 'ROWID' : 'org_id';
      clauses.push(`${col} = '${this.escapeSql(orgId)}'`);
    }
    if (opts?.filter) {
      const mappedFilter = this.toCatalystRow(table, opts.filter);
      for (const [k, v] of Object.entries(mappedFilter)) {
        if (v === undefined || v === null || v === '') continue;
        if (typeof v === 'boolean' || typeof v === 'number') {
          clauses.push(`${k} = ${v}`);
        } else {
          clauses.push(`${k} = '${this.escapeSql(v)}'`);
        }
      }
    }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const limit = opts?.limit ?? 200;
    const offset = opts?.offset ?? 0;
    const query = `SELECT * FROM ${table}${where} LIMIT ${offset}, ${limit}`;
    const result = await this.catalystApp.zcql().executeZCQLQuery(query);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let rows: T[] = result.map((entry: any) => this.fromCatalystRow<T>(table, entry[table] || entry));
    if (opts?.search && opts.search.query.trim()) {
      const q = opts.search.query.trim().toLowerCase();
      rows = rows.filter((r) =>
        opts.search!.fields.some((f) => String((r as Record<string, unknown>)[f] ?? '').toLowerCase().includes(q))
      );
    }
    return rows;
  }

  async update<T extends DataRow = AnyDataRow>(
    table: string,
    rowId: string,
    patch: Partial<T> | Record<string, unknown>
  ): Promise<T | null> {
    const payload = this.toCatalystRow(table, patch as Record<string, unknown>);
    const updated = await this.catalystApp
      .datastore()
      .table(table)
      .updateRow({ ...payload, ROWID: rowId });
    return updated ? this.fromCatalystRow<T>(table, updated) : null;
  }

  async remove(table: string, rowId: string): Promise<boolean> {
    await this.catalystApp.datastore().table(table).deleteRow(rowId);
    return true;
  }

  async putStratusObject(
    bucket: string,
    key: string,
    contentBase64: string,
    mimeType: string
  ): Promise<StratusUploadResult> {
    const buffer = Buffer.from(contentBase64, 'base64');
    const bucketRef = this.catalystApp.stratus().bucket(bucket);
    await bucketRef.putObject(key, buffer, { contentType: mimeType });
    const signedUrl = await this.getStratusSignedUrl(bucket, key);
    return {
      bucket,
      key,
      size_bytes: buffer.byteLength,
      mime_type: mimeType,
      signed_url: signedUrl,
    };
  }

  async getStratusSignedUrl(bucket: string, key: string): Promise<string> {
    const bucketRef = this.catalystApp.stratus().bucket(bucket);
    const signed = await bucketRef.generatePreSignedUrl(key, 'GET', { expiryIn: '900' });
    return typeof signed === 'string' ? signed : signed?.url || '';
  }
}
