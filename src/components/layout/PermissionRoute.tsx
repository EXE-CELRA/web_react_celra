import React from 'react';
import { Button, Result, Spin } from 'antd';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrgStore } from '../../store/useOrgStore';
import { usePermissionStore } from '../../pages/OrganizationRoles/usePermissionStore';

export const ROUTE_PERMISSION_REQUIREMENTS = {
  CONTEXT_ENGINE: [
    'context_engine.view',
    'context_engine.update',
    'context_engine.audit',
  ],
  CIT_LEDGER: [
    'cit_ledger.view',
    'cit_ledger.create',
    'cit_ledger.update',
    'cit_ledger.delete',
    'cit_ledger.import',
    'cit_ledger.sync_checklist',
  ],
  CONTEXT: [
    'context_engine.view',
    'context_engine.update',
    'context_engine.audit',
    'cit_ledger.view',
    'cit_ledger.create',
    'cit_ledger.update',
    'cit_ledger.delete',
    'cit_ledger.import',
    'cit_ledger.sync_checklist',
  ],
  TASKS: [
    'task.view',
    'task.create',
    'task.update',
    'task.calendar_manage',
  ],
  EVIDENCE: [
    'evidence.view',
    'evidence.upload',
    'evidence.download',
    'evidence.verify',
  ],
  SUBSCRIPTION: [
    'subscription.view',
    'subscription.manage',
  ],
  ROLES: [
    'organization.role.view',
    'organization.role.manage',
    'organization.member.view',
    'organization.member.invite',
    'organization.member.manage',
  ],
  CATALOGS: [
    'master_catalog.view',
    'master_catalog.create',
    'master_catalog.update',
    'master_catalog.delete',
    'organization.department.manage',
  ],
  AI_CHAT: ['ai_assistant.chat'],
} as const;

export function hasAnyPermission(
  isOwner: boolean,
  permissions: readonly string[],
  requiredCodes: readonly string[],
): boolean {
  if (isOwner) return true;
  if (requiredCodes.length === 0) return true;
  return requiredCodes.some((code) => permissions.includes(code));
}

export function resolveFirstAccessibleRoute(
  isOwner: boolean,
  permissions: readonly string[],
): string {
  const candidates: Array<{ path: string; reqs: readonly string[] }> = [
    { path: '/tasks', reqs: ROUTE_PERMISSION_REQUIREMENTS.TASKS },
    { path: '/evidence', reqs: ROUTE_PERMISSION_REQUIREMENTS.EVIDENCE },
    { path: '/context', reqs: ROUTE_PERMISSION_REQUIREMENTS.CONTEXT },
    { path: '/roles', reqs: ROUTE_PERMISSION_REQUIREMENTS.ROLES },
    { path: '/catalogs', reqs: ROUTE_PERMISSION_REQUIREMENTS.CATALOGS },
    { path: '/subscription', reqs: ROUTE_PERMISSION_REQUIREMENTS.SUBSCRIPTION },
  ];

  for (const item of candidates) {
    if (hasAnyPermission(isOwner, permissions, item.reqs)) {
      return item.path;
    }
  }
  return '/dashboard';
}

interface PermissionRouteProps {
  requiredPermissions: readonly string[];
}

export const PermissionRoute: React.FC<PermissionRouteProps> = ({
  requiredPermissions,
}) => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const activeOrg = useOrgStore((s) => s.activeOrg);
  const { isOwner, permissions, hasLoaded } = usePermissionStore();

  // Người dùng đăng nhập lần đầu chưa có doanh nghiệp (activeOrg === null) cần được vào /survey để khởi tạo tổ chức.
  if (!activeOrg) {
    return <Outlet />;
  }

  const isPreloadOwner =
    !hasLoaded && (user?.role === 'owner' || activeOrg?.myRole === 'owner');

  if (activeOrg && !hasLoaded && !isPreloadOwner) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Spin size="large" />
      </div>
    );
  }

  const allowed =
    isPreloadOwner || hasAnyPermission(isOwner, permissions, requiredPermissions);

  if (!allowed) {
    const fallbackPath = resolveFirstAccessibleRoute(isOwner, permissions);
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs">
        <Result
          status="403"
          title="Không có quyền truy cập"
          subTitle="Vai trò hiện tại của bạn chưa được cấp quyền sử dụng chức năng này. Vui lòng liên hệ Chủ doanh nghiệp để được bổ sung quyền."
          extra={
            <Button type="primary" onClick={() => navigate(fallbackPath, { replace: true })}>
              Quay về trang được phép
            </Button>
          }
        />
      </div>
    );
  }

  return <Outlet />;
};
