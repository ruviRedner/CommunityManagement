import { PlusOutlined } from '@ant-design/icons';
import { Button, Typography } from 'antd';

import { ChargeCard } from '../../components/charge-card/ChargeCard';
import { CHARGES } from './charges.data';
import styles from './ChargesPage.module.scss';

const { Title, Text } = Typography;

export const ChargesPage = () => {
  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <div>
          <Title className={styles.title} level={2}>
            חיובים
          </Title>

          <Text type="secondary">ניהול חיובים ותשלומים</Text>
        </div>

        <Button
          aria-label="הוספת חיוב"
          icon={<PlusOutlined />}
          shape="circle"
          size="large"
          type="primary"
        />
      </div>

      <div className={styles.list}>
        {CHARGES.map((charge) => (
          <ChargeCard key={charge.id} {...charge} />
        ))}
      </div>
    </section>
  );
};