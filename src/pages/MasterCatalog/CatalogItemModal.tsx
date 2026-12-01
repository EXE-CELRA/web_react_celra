import React, { useEffect } from 'react';
import { Alert, Form, Input, InputNumber, Modal, Select, Switch, Tag } from 'antd';
import { slugifyRoleCode } from '../OrganizationRoles/organizationRole.types';
import type {
  CreateCatalogItemPayload,
  MasterCatalogGroup,
  MasterCatalogItem,
} from './masterCatalog.types';

interface CatalogItemModalProps {
  open: boolean;
  group: MasterCatalogGroup | null;
  editingItem: MasterCatalogItem | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (values: Omit<CreateCatalogItemPayload, 'groupCode'>) => Promise<void>;
}

const COLOR_OPTIONS = [
  { label: 'Xanh dương (blue)', value: 'blue' },
  { label: 'Xanh lá (green)', value: 'green' },
  { label: 'Xanh ngọc (cyan)', value: 'cyan' },
  { label: 'Cam (orange)', value: 'orange' },
  { label: 'Vàng (gold)', value: 'gold' },
  { label: 'Tím (purple)', value: 'purple' },
  { label: 'Đỏ (red)', value: 'red' },
  { label: 'Xám mặc định (default)', value: 'default' },
];

export const CatalogItemModal: React.FC<CatalogItemModalProps> = ({
  open,
  group,
  editingItem,
  submitting,
  onCancel,
  onSubmit,
}) => {
  const [form] = Form.useForm<Omit<CreateCatalogItemPayload, 'groupCode'>>();
  const isEdit = Boolean(editingItem);
  const isCodeLocked = Boolean(editingItem && (editingItem.isSystem || editingItem.scope === 'GLOBAL'));

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      form.setFieldsValue({
        code: editingItem.code,
        name: editingItem.name,
        description: editingItem.description || '',
        color: editingItem.color || 'default',
        sortOrder: editingItem.sortOrder,
        isActive: editingItem.isActive,
      });
    } else {
      form.setFieldsValue({
        code: '',
        name: '',
        description: '',
        color: 'blue',
        sortOrder: 100,
        isActive: true,
      });
    }
  }, [open, editingItem, form]);

  return (
    <Modal
      open={open}
      title={
        isEdit
          ? `Chỉnh sửa mục trong "${group?.name || ''}"`
          : `Thêm mục mới vào "${group?.name || ''}"`
      }
      okText={isEdit ? 'Lưu thay đổi' : 'Thêm vào danh mục'}
      cancelText="Hủy"
      confirmLoading={submitting}
      onCancel={onCancel}
      onOk={() => form.submit()}
      destroyOnClose
    >
      {editingItem?.scope === 'GLOBAL' && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 14 }}
          message="Đang tùy biến từ mục chuẩn dùng chung"
          description="Thay đổi của bạn chỉ áp dụng riêng cho doanh nghiệp hiện tại, không làm ảnh hưởng các doanh nghiệp khác."
        />
      )}

      <Form form={form} layout="vertical" onFinish={onSubmit}>
        <Form.Item
          name="name"
          label="Tên hiển thị"
          rules={[{ required: true, message: 'Vui lòng nhập tên hiển thị' }]}
        >
          <Input
            placeholder="Ví dụ: Chi phí thuê kho bãi"
            onChange={(e) => {
              if (!isEdit && !form.isFieldTouched('code')) {
                form.setFieldValue('code', slugifyRoleCode(e.target.value));
              }
            }}
          />
        </Form.Item>

        <Form.Item
          name="code"
          label="Mã mục (Code)"
          rules={[{ required: true, message: 'Vui lòng nhập mã mục' }]}
        >
          <Input
            disabled={isCodeLocked}
            placeholder="VD: WAREHOUSE_RENT"
            style={{ fontFamily: 'monospace' }}
          />
        </Form.Item>

        <Form.Item name="description" label="Mô tả (tùy chọn)">
          <Input.TextArea rows={2} maxLength={400} />
        </Form.Item>

        <div style={{ display: 'flex', gap: 12 }}>
          <Form.Item name="color" label="Màu hiển thị" style={{ flex: 1 }}>
            <Select
              allowClear
              options={COLOR_OPTIONS.map((c) => ({
                value: c.value,
                label: <Tag color={c.value}>{c.label}</Tag>,
              }))}
            />
          </Form.Item>

          <Form.Item name="sortOrder" label="Thứ tự" style={{ width: 120 }}>
            <InputNumber min={0} max={9999} style={{ width: '100%' }} />
          </Form.Item>

          {isEdit && (
            <Form.Item name="isActive" label="Trạng thái" valuePropName="checked">
              <Switch checkedChildren="Bật" unCheckedChildren="Ẩn" />
            </Form.Item>
          )}
        </div>
      </Form>
    </Modal>
  );
};
