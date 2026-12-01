import { COMPANY_TYPE_TAGS, INDUSTRY_TAGS } from '../data/baseProfile';

// Nguồn dữ liệu chuẩn bám sát phạm vi dự án CELRA (data/baseProfile.ts)
export const COMPANY_TYPE_OPTIONS = COMPANY_TYPE_TAGS.map((tag) => ({
  value: tag.id,
  label: tag.label,
}));

export const COMPANY_TYPE_MAP: Record<string, string> = Object.fromEntries(
  COMPANY_TYPE_TAGS.map((tag) => [tag.id, tag.label]),
);

export const INDUSTRY_OPTIONS = INDUSTRY_TAGS.map((tag) => ({
  value: tag.id,
  label: tag.label,
}));

export const SUPPORTED_INDUSTRY_TAG_SET = new Set<string>(
  INDUSTRY_TAGS.map((tag) => tag.id),
);

export const SUPPORTED_COMPANY_TYPE_SET = new Set<string>(
  COMPANY_TYPE_TAGS.map((tag) => tag.id),
);

export const INDUSTRY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  INDUSTRY_TAGS.map((tag) => [tag.id, tag.label]),
);

export interface BusinessProfileData {
  organizationId: string;
  name: string;
  taxCode: string;
  companyTypeTag: string;
  legalType: string;
  charterCapital: number;
  employeeCount: number;
  industryTags: string[];
  address?: string;
  representativeName?: string;
  hasOnlineSales?: boolean;
  updatedAt?: string;
}

export interface UpdateBusinessProfilePayload {
  employeeCount?: number;
  industryTags?: string[];
  address?: string;
  representativeName?: string;
  hasOnlineSales?: boolean;
  note?: string;
}

export function formatIndustryTagsLabel(raw?: string | string[] | null): string {
  if (!raw) return 'Chưa xác định';
  const list = Array.isArray(raw)
    ? raw
    : raw
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

  if (list.length === 0) return 'Chưa xác định';
  return list.map((code) => INDUSTRY_LABEL_MAP[code] || code).join(', ');
}
