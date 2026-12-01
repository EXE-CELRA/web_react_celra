import React from 'react';
import { usePermissionStore } from '../OrganizationRoles/usePermissionStore';
import {
  ROUTE_PERMISSION_REQUIREMENTS,
  hasAnyPermission,
} from '../../components/layout/PermissionRoute';

const ContextAuditPage = React.lazy(() =>
  import('./ContextAuditPage').then((m) => ({ default: m.ContextAuditPage })),
);

export const ContextPage: React.FC = () => {
  const { isOwner, permissions } = usePermissionStore();

  const canAccessAudit = hasAnyPermission(
    isOwner,
    permissions,
    ROUTE_PERMISSION_REQUIREMENTS.CONTEXT,
  );

  return (
    <div className="max-w-7xl mx-auto pb-12">
      {canAccessAudit ? (
        <React.Suspense
          fallback={
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-xs">
              Đang tải phân hệ Rà soát Thuế TNDN &amp; Sổ Thu Chi...
            </div>
          }
        >
          <ContextAuditPage />
        </React.Suspense>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Vai trò hiện tại chưa có quyền truy cập phân hệ Bối cảnh &amp; Rà soát Thuế TNDN.
        </div>
      )}
    </div>
  );
};

export default ContextPage;
