import { useNavigate } from 'react-router-dom';
import { useRef, useState } from 'react';
import { Alert, Button, Form, Input, Typography } from 'antd';
import type { LoginInput } from '@community-management/shared-types';
import styles from './LoginPage.module.scss';
import { useAuth } from '../../providers/AuthProvider';
export function LoginPage() {
  const { signIn, message } = useAuth();
  const navigate = useNavigate();
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<LoginInput>();
  const submit = async (input: LoginInput) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      if (await signIn(input)) navigate('/', { replace: true });
    } finally {
      form.setFieldValue('password', '');
      locked.current = false;
      setBusy(false);
    }
  };
  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <Typography.Title level={1}>התחברות מנהל</Typography.Title>
        {message && <Alert title={message} type="error" role="alert" />}
        <Form layout="vertical" form={form} onFinish={submit} disabled={busy}>
          <Form.Item
            name="username"
            label="שם משתמש"
            rules={[{ required: true }]}
          >
            <Input autoComplete="username" maxLength={64} />
          </Form.Item>
          <Form.Item name="password" label="סיסמה" rules={[{ required: true }]}>
            <Input.Password autoComplete="current-password" maxLength={128} />
          </Form.Item>
          <Button
            block
            type="primary"
            aria-label="התחבר"
            htmlType="submit"
            loading={busy}
            disabled={busy}
          >
            התחבר
          </Button>
        </Form>
      </section>
    </main>
  );
}
