import type { SpiceMillDatabase } from '../types/domain';
import { backupDatabaseSchema, validateRelationalIntegrity } from '../validation/schemas';
import type { SpiceMillRepository } from './repository';

export const STORAGE_KEY = 'leo_spicemill_db_v1';
export const CURRENT_SCHEMA_VERSION = 1;

export class LocalStorageRepositoryAdapter implements SpiceMillRepository {
  load(): SpiceMillDatabase | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SpiceMillDatabase;
      if (!parsed || parsed.schemaVersion !== CURRENT_SCHEMA_VERSION || !Array.isArray(parsed.branches)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  save(db: SpiceMillDatabase): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (err) {
      console.error('Failed to persist LEO SpiceMill data to localStorage:', err);
    }
  }

  clear(): void {
    window.localStorage.removeItem(STORAGE_KEY);
  }

  exportBackup(): string {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ?? '{}';
  }

  importBackup(
    rawJson: string
  ): { ok: true; data: SpiceMillDatabase } | { ok: false; error: string } {
    try {
      const parsed = JSON.parse(rawJson);
      const schemaResult = backupDatabaseSchema.safeParse(parsed);
      if (!schemaResult.success) {
        const firstIssue = schemaResult.error.issues[0];
        return {
          ok: false,
          error: `Backup schema mismatch at ${firstIssue?.path.join('.') || 'root'}: ${firstIssue?.message || 'invalid format'}`,
        };
      }
      const db = parsed as SpiceMillDatabase;
      const integrityErrors = validateRelationalIntegrity(db);
      if (integrityErrors.length > 0) {
        return {
          ok: false,
          error: `Relationship integrity failed: ${integrityErrors.slice(0, 3).join('; ')}`,
        };
      }
      return { ok: true, data: { ...db, schemaVersion: CURRENT_SCHEMA_VERSION, lastUpdatedAt: new Date().toISOString() } };
    } catch {
      return { ok: false, error: 'Invalid JSON file. Existing data has not been modified.' };
    }
  }
}

export const localRepository = new LocalStorageRepositoryAdapter();
