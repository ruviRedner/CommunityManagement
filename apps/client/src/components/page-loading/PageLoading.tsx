import { Spin } from 'antd';

import styles from '../../styles/Page.module.scss';

export const PageLoading = ({ label }: { label: string }) => (
  <div className={styles.loading} role="status">
    <div className={styles.loadingIndicator}>
      <Spin size="large" />
      <span className={styles.loadingLabel}>{label}</span>
    </div>
  </div>
);
