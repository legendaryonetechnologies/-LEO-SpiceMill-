import type { SpiceMillDatabase } from '../types/domain';

/**
 * Backend-agnostic repository interface.
 * Replace LocalStorageRepositoryAdapter with an authorized REST/GraphQL/Supabase/Firebase
 * adapter later without rewriting UI modules or business logic.
 */
export interface SpiceMillRepository {
  load(): SpiceMillDatabase | null;
  save(db: SpiceMillDatabase): void;
  clear(): void;
  exportBackup(): string;
  importBackup(rawJson: string): { ok: true; data: SpiceMillDatabase } | { ok: false; error: string };
}
