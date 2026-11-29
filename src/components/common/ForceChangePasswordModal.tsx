import React, { useState } from 'react';
import { Alert, Form, Input, Modal, message } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useAuthStore } from '../../store/useAuthStore';

interface ForcePasswordValues {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export const ForceChangePasswordModal: React.FC<{ open: boolean }> = ({ open }) => {
  const [form] = Form.useForm<ForcePasswordValues>();
  const [submitting, setSubmitting] = useState(false);
  const changePassword = useAuthStore((s) => s.changePassword);

  const handleFinish = async (values: ForcePasswordValues) => {
    setSubmitting(true);
    try {
      await changePassword(values.oldPassword, values.newPassword);
      message.success('Đổi mật khẩu thành công! Bạn đã có thể sử dụng hệ thống.');
      form.resetFields();
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
          ? err.message
          : 'Không thể đổi mật khẩu';
      message.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={
        <span>
          <LockOutlined style={{ color: '#1677ff', marginRight: 8 }} />
          Đổi mật khẩu lần đầu
        </span>
      }
      closable={false}
      maskClosable={false}
      keyboard={false}
      cancelButtonProps={{ style: { display: 'none' } }}
      okText="Cập nhật mật khẩu"
      confirmLoading={submitting}
      onOk={() => form.submit()}
      destroyOnClose
    >
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        message="Tài khoản của bạn đang dùng mật khẩu tạm thời"
        description="Vui lòng nhập mật khẩu tạm vừa được cấp và đặt mật khẩu mới của riêng bạn để bảo mật dữ liệu doanh nghiệp."
      />

      <Form<ForcePasswordValues> form={form} layout="vertical" onFinish={handleFinish}>
        <Form.Item
          name="oldPassword"
          label="Mật khẩu tạm thời"
          rules={[{ required: true, message: 'Vui lòng nhập mật khẩu tạm thời' }]}
        >
          <Input.Password placeholder="Nhập mật khẩu tạm đã nhận qua email / Zalo" />
        </Form.Item>

        <Form.Item
          name="newPassword"
          label="Mật khẩu mới"
          rules={[
            { required: true, message: 'Vui lòng nhập mật khẩu mới' },
            { min: 6, message: 'Mật khẩu mới phải có ít nhất 6 ký tự' },
          ]}
        >
          <Input.Password placeholder="Tối thiểu 6 ký tự" />
        </Form.Item>

        <Form.Item
          name="confirmPassword"
          label="Xác nhận mật khẩu mới"
          dependencies={['newPassword']}
          rules={[
            { required: true, message: 'Vui lòng xác nhận mật khẩu mới' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('newPassword') === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error('Mật khẩu xác nhận không khớp'));
              },
            }),
          ]}
        >
          <Input.Password placeholder="Nhập lại mật khẩu mới" />
        </Form.Item>
      </Form>
    </Modal>
  );
};
