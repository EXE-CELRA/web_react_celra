export interface MasterCatalogGroup {
  id: string;
  code: string;
  name: string;
  description: string | null;
  allowTenant: boolean;
  isSystem: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface MasterCatalogItem {
  id: string;
  groupCode: string;
  code: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  metadata: Record<string, unknown>;
  sortOrder: number;
  isSystem: boolean;
  isActive: boolean;
  scope: 'GLOBAL' | 'TENANT';
}

export type ResolvedCatalogMap = Record<string, MasterCatalogItem[]>;

export interface CreateCatalogItemPayload {
  groupCode: string;
  code: string;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  metadata?: Record<string, unknown>;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateCatalogItemPayload {
  code?: string;
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
  metadata?: Record<string, unknown>;
  sortOrder?: number;
  isActive?: boolean;
}
