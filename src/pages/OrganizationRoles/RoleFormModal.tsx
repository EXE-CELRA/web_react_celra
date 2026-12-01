import React, { useEffect, useState } from 'react';
import { Modal, Form, Input, Select, Switch, Alert } from 'antd';
import { slugifyRoleCode } from './organizationRole.types';
import type { BaseSystemRole, OrganizationRoleItem } from './organizationRole.types';

export type RoleFormMode = 'create' | 'edit' | 'clone';

interface RoleFormValues {
  name: string;
  code: string;
  description?: string;
  baseSystemRole: BaseSystemRole;
  isActive: boolean;
}

interface RoleFormModalProps {
  open: boolean;
  mode: RoleFormMode;
  targetRole: OrganizationRoleItem | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (values: RoleFormValues) => Promise<void>;
}

const BASE_ROLE_OPTIONS: Array<{ label: string; value: BaseSystemRole }> = [
  { label: 'Kế toán nội bộ (Nhắc hạn & Thuế TNDN)', value: 'internal_accountant' },
  { label: 'Kế toán dịch vụ (Thẩm tra & Đối soát)', value: 'service_accountant' },
  { label: 'Nhân sự / Hành chính', value: 'hr_staff' },
  { label: 'Nhân viên vận hành', value: 'staff' },
];

export const RoleFormModal: React.FC<RoleFormModalProps> = ({
  open,
  mode,
  targetRole,
  submitting,
  onCancel,
  onSubmit,
}) => {
  const [form] = Form.useForm<RoleFormValues>();
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);

  const isCodeLocked =
    mode === 'edit' &&
    Boolean(targetRole && (targetRole.isSystem || targetRole.isProtected || targetRole.memberCount > 0));

  useEffect(() => {
    if (!open) return;
    setCodeManuallyEdited(false);

    if (mode === 'create') {
      form.setFieldsValue({
        name: '',
        code: '',
        description: '',
        baseSystemRole: 'staff',
        isActive: true,
      });
    } else if (mode === 'clone' && targetRole) {
      form.setFieldsValue({
        name: `${targetRole.name} (Bản sao)`,
        code: `${targetRole.code}_COPY`,
        description: targetRole.description || `Nhân bản từ vai trò ${targetRole.name}`,
        baseSystemRole:
          targetRole.baseSystemRole === 'owner'
            ? 'internal_accountant'
            : targetRole.baseSystemRole,
        isActive: true,
      });
    } else if (mode === 'edit' && targetRole) {
      form.setFieldsValue({
        name: targetRole.name,
        code: targetRole.code,
        description: targetRole.description || '',
        baseSystemRole:
          targetRole.baseSystemRole === 'owner' ? 'owner' : targetRole.baseSystemRole,
        isActive: targetRole.isActive,
      });
    }
  }, [open, mode, targetRole, form]);

  const modalTitle =
    mode === 'create'
      ? 'Tạo vai trò mới trong doanh nghiệp'
      : mode === 'clone'
        ? `Nhân bản vai trò: ${targetRole?.name || ''}`
        : `Chỉnh sửa vai trò: ${targetRole?.name || ''}`;

  const handleFinish = async (values: RoleFormValues) => {
    await onSubmit({
      ...values,
      code: slugifyRoleCode(values.code),
    });
  };

  return (
    <Modal
      open={open}
      title={modalTitle}
      okText={mode === 'edit' ? 'Lưu thay đổi' : 'Tạo vai trò'}
      cancelText="Hủy"
      confirmLoading={submitting}
      onCancel={onCancel}
      onOk={() => form.submit()}
      destroyOnClose
    >
      {isCodeLocked && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            targetRole?.isProtected
              ? 'Vai trò Chủ doanh nghiệp (OWNER) được bảo vệ toàn quyền và không thể đổi mã.'
              : 'Mã vai trò được khóa vì vai trò này là vai trò mặc định hoặc đang có thành viên sử dụng.'
          }
        />
      )}

      <Form<RoleFormValues> form={form} layout="vertical" onFinish={handleFinish}>
        <Form.Item
          name="name"
          label="Tên vai trò"
          rules={[
            { required: true, message: 'Vui lòng nhập tên vai trò' },
            { min: 2, message: 'Tên vai trò phải có ít nhất 2 ký tự' },
            { max: 80, message: 'Tên vai trò tối đa 80 ký tự' },
          ]}
        >
          <Input
            placeholder="Ví dụ: Kế toán thuế tổng hợp"
            onChange={(e) => {
              if ((mode === 'create' || mode === 'clone') && !codeManuallyEdited) {
                form.setFieldValue('code', slugifyRoleCode(e.target.value));
              }
            }}
          />
        </Form.Item>

        <Form.Item
          name="code"
          label="Mã vai trò"
          extra="Chỉ dùng chữ in hoa, số và dấu gạch dưới (_), ví dụ: KE_TOAN_THUE"
          rules={[
            { required: true, message: 'Vui lòng nhập mã vai trò' },
            {
              pattern: /^[A-Za-z][A-Za-z0-9_\s-]{1,49}$/,
              message: 'Mã vai trò phải bắt đầu bằng chữ cái (2-50 ký tự)',
            },
          ]}
        >
          <Input
            disabled={isCodeLocked}
            placeholder="KE_TOAN_THUE"
            style={{ textTransform: 'uppercase', fontFamily: 'monospace' }}
            onChange={() => setCodeManuallyEdited(true)}
          />
        </Form.Item>

        {mode !== 'clone' && !targetRole?.isProtected && (
          <Form.Item
            name="baseSystemRole"
            label="Nhóm nghiệp vụ kế thừa (phục vụ nhắc hạn & luồng công việc)"
          >
            <Select options={BASE_ROLE_OPTIONS} />
          </Form.Item>
        )}

        <Form.Item name="description" label="Mô tả trách nhiệm">
          <Input.TextArea
            rows={3}
            maxLength={300}
            showCount
            placeholder="Mô tả ngắn phạm vi công việc của vai trò này..."
          />
        </Form.Item>

        {mode === 'edit' && !targetRole?.isProtected && (
          <Form.Item name="isActive" label="Trạng thái hoạt động" valuePropName="checked">
            <Switch checkedChildren="Đang bật" unCheckedChildren="Tạm ngưng" />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};
