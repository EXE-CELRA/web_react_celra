import React, { useEffect } from 'react';
import { Form, Input, Modal, Select } from 'antd';
import type { DepartmentOption, OrganizationRoleItem } from './organizationRole.types';
import type { InviteMemberPayload } from './organizationRole.api';

interface InviteMemberModalProps {
  open: boolean;
  roles: OrganizationRoleItem[];
  departments: DepartmentOption[];
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (payload: InviteMemberPayload) => Promise<void>;
}

export const InviteMemberModal: React.FC<InviteMemberModalProps> = ({
  open,
  roles,
  departments,
  submitting,
  onCancel,
  onSubmit,
}) => {
  const [form] = Form.useForm<InviteMemberPayload>();

  const assignableRoles = roles.filter((r) => r.isActive && !r.isProtected && r.code !== 'OWNER');

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: '',
        email: '',
        phone: '',
        organizationRoleId: assignableRoles[0]?.id,
        departmentId: undefined,
      });
    }
  }, [open]);

  return (
    <Modal
      open={open}
      title="Mời thành viên & Gán vai trò"
      okText="Gửi lời mời"
      cancelText="Hủy"
      confirmLoading={submitting}
      onCancel={onCancel}
      onOk={() => form.submit()}
      destroyOnClose
    >
      <Form<InviteMemberPayload> form={form} layout="vertical" onFinish={onSubmit}>
        <Form.Item
          name="name"
          label="Họ và tên"
          rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
        >
          <Input placeholder="Nguyễn Văn A" />
        </Form.Item>

        <Form.Item
          name="email"
          label="Email đăng nhập"
          rules={[
            { required: true, message: 'Vui lòng nhập email' },
            { type: 'email', message: 'Email không hợp lệ' },
          ]}
        >
          <Input placeholder="nhanvien@congty.vn" />
        </Form.Item>

        <Form.Item
          name="organizationRoleId"
          label="Vai trò trong doanh nghiệp"
          rules={[{ required: true, message: 'Vui lòng chọn vai trò' }]}
        >
          <Select
            placeholder="Chọn vai trò"
            options={assignableRoles.map((r) => ({
              label: `${r.name} (${r.code})`,
              value: r.id,
            }))}
          />
        </Form.Item>

        <Form.Item name="departmentId" label="Phòng ban (tùy chọn)">
          <Select
            allowClear
            placeholder="Chọn phòng ban"
            options={departments.map((d) => ({
              label: `${d.name} (${d.code})`,
              value: d.id,
            }))}
          />
        </Form.Item>

        <Form.Item name="phone" label="Số điện thoại (tùy chọn)">
          <Input placeholder="090xxxxxxx" />
        </Form.Item>
      </Form>
    </Modal>
  );
};
