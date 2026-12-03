import { useState } from 'react';
import { Alert, Button, Form, Input, Space, Typography } from 'antd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReminderMemberUpdate } from '@community-management/shared-types';

import {
  getReminderMemberSettings,
  updateReminderMemberSettings,
} from '../../api/whatsapp/whatsapp.api';
import { QUERY_KEYS } from '../../constants/query-keys.constants';
import { invalidateQueryKeys } from '../../utils/invalidate-query-keys';

const consentLabels = {
  active: 'קיימת הסכמה מתועדת',
  missing: 'אין הסכמה מתועדת',
  revoked: 'ההסכמה בוטלה',
};

export function MemberReminderSettings({ memberId }: { memberId: string }) {
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState<string>();
  const [evidence, setEvidence] = useState('');
  const [givenAt, setGivenAt] = useState('');
  const key = [...QUERY_KEYS.members.all, memberId, 'whatsapp'];
  const settings = useQuery({
    queryKey: key,
    queryFn: () => getReminderMemberSettings(memberId),
  });
  const update = useMutation({
    mutationFn: (input: ReminderMemberUpdate) =>
      updateReminderMemberSettings(memberId, input),
    onSuccess: async (data) => {
      queryClient.setQueryData(key, data);
      setPhone(undefined);
      setEvidence('');
      setGivenAt('');
      await invalidateQueryKeys(queryClient, [
        QUERY_KEYS.members.all,
        QUERY_KEYS.charges.all,
        QUERY_KEYS.history.all,
      ]);
    },
  });

  if (settings.isPending) return <p>טוען הגדרות ווטסאפ…</p>;
  if (settings.isError)
    return <Alert type="error" title="לא ניתן לטעון הגדרות ווטסאפ" />;
  const saved = settings.data;
  const displayedPhone = phone ?? saved.phone;
  const editingPhone = displayedPhone !== saved.phone;

  return (
    <section>
      <Typography.Title level={4}>
        תזכורות ווטסאפ · סימולציה מקומית
      </Typography.Title>
      <p role="status">{consentLabels[saved.consent]}</p>
      {update.isError && (
        <Alert
          type="error"
          title="לא ניתן לשמור. בדקו את המספר, מועד ההסכמה והפרטים השמורים."
        />
      )}
      <Form layout="vertical">
        <Form.Item label="מספר לתזכורות" htmlFor="reminder-member-phone">
          <Space.Compact style={{ width: '100%' }}>
            <Input
              id="reminder-member-phone"
              dir="ltr"
              inputMode="tel"
              value={displayedPhone}
              onChange={(event) => setPhone(event.target.value)}
            />
            <Button
              disabled={!editingPhone || !displayedPhone.trim()}
              loading={update.isPending}
              onClick={() =>
                update.mutate({ action: 'phone', phone: displayedPhone })
              }
            >
              שמור מספר
            </Button>
          </Space.Compact>
        </Form.Item>
        {saved.consent === 'active' ? (
          <Button
            danger
            loading={update.isPending}
            disabled={editingPhone}
            onClick={() =>
              update.mutate({ action: 'revoke', phone: saved.phone })
            }
          >
            בטל הסכמה
          </Button>
        ) : (
          <>
            <Form.Item
              label="מקור ואסמכתה להסכמה שכבר ניתנה"
              htmlFor="reminder-consent-evidence"
            >
              <Input
                id="reminder-consent-evidence"
                maxLength={200}
                value={evidence}
                onChange={(event) => setEvidence(event.target.value)}
              />
            </Form.Item>
            <Form.Item label="מועד מתן ההסכמה" htmlFor="reminder-consent-date">
              <Input
                id="reminder-consent-date"
                type="datetime-local"
                value={givenAt}
                onChange={(event) => setGivenAt(event.target.value)}
              />
            </Form.Item>
            <Button
              loading={update.isPending}
              disabled={
                editingPhone || !saved.phone || !evidence.trim() || !givenAt
              }
              onClick={() =>
                update.mutate({
                  action: 'record',
                  phone: saved.phone,
                  evidence,
                  givenAt: new Date(givenAt).toISOString(),
                })
              }
            >
              תעד הסכמה
            </Button>
          </>
        )}
      </Form>
    </section>
  );
}
