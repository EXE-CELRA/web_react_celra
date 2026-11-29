import React, { useEffect, useState } from 'react';
import { Alert, Modal, Select, Typography } from 'antd';
import type { OrganizationRoleItem } from './organizationRole.types';

const { Text } = Typography;

interface DeleteRoleModalProps {
  open: boolean;
  role: OrganizationRoleItem | null;
  allRoles: OrganizationRoleItem[];
  submitting: boolean;
  onCancel: () => void;
  onConfirm: (fallbackRoleId?: string) => Promise<void>;
}

export const DeleteRoleModal: React.FC<DeleteRoleModalProps> = ({
  open,
  role,
  allRoles,
  submitting,
  onCancel,
  onConfirm,
}) => {
  const [fallbackRoleId, setFallbackRoleId] = useState<string | undefined>(undefined);

  const needsReplacement = Boolean(role && role.memberCount > 0);
  const replacementOptions = allRoles
    .filter((r) => r.id !== role?.id && r.isActive)
    .map((r) => ({
      label: `${r.name} (${r.code})`,
      value: r.id,
    }));

  useEffect(() => {
    if (open) {
      setFallbackRoleId(
        needsReplacement ? replacementOptions[0]?.value : undefined,
      );
    }
  }, [open, role?.id]);

  return (
    <Modal
      open={open}
      title={`Xóa vai trò "${role?.name || ''}"`}
      okText="Xác nhận xóa"
      okType="danger"
      cancelText="Hủy"
      confirmLoading={submitting}
      okButtonProps={{
        disabled: needsReplacement && !fallbackRoleId,
      }}
      onCancel={onCancel}
      onOk={() => onConfirm(fallbackRoleId)}
      destroyOnClose
    >
      {needsReplacement ? (
        <>
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message={`Vai trò này đang được gán cho ${role?.memberCount} thành viên.`}
            description="Hệ thống yêu cầu chọn vai trò thay thế để chuyển toàn bộ các thành viên này trước khi xóa."
          />
          <div style={{ marginBottom: 8 }}>
            <Text strong>Chuyển các thành viên sang vai trò:</Text>
          </div>
          <Select
            style={{ width: '100%' }}
            placeholder="Chọn vai trò thay thế"
            value={fallbackRoleId}
            onChange={(val) => setFallbackRoleId(val)}
            options={replacementOptions}
          />
        </>
      ) : (
        <Text>
          Bạn có chắc chắn muốn xóa vai trò <Text strong>{role?.name}</Text> (
          <Text code>{role?.code}</Text>)? Hành động này không thể hoàn tác.
        </Text>
      )}
    </Modal>
  );
};
