import React from 'react';
import { usePermissionStore } from './usePermissionStore';

interface CanProps {
  permission: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Component điều kiện hiển thị phần tử UI theo mã quyền động của tài khoản hiện tại.
 */
export const Can: React.FC<CanProps> = ({ permission, fallback = null, children }) => {
  const isOwner = usePermissionStore((s) => s.isOwner);
  const permissions = usePermissionStore((s) => s.permissions);

  if (isOwner || permissions.includes(permission)) {
    return <>{children}</>;
  }

  return <>{fallback}</>;
};
