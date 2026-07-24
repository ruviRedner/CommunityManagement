import {
  CheckCircleOutlined,
  DollarOutlined,
  PlusOutlined,
  UserAddOutlined,
} from '@ant-design/icons';

export const HISTORY_ITEMS = [
  {
    id: '1',
    title: 'חיוב שולם',
    description: 'משה כהן שילם ₪180 עבור עלייה לתורה',
    date: '24.07.2026 בשעה 12:30',
    icon: <CheckCircleOutlined />,
  },
  {
    id: '2',
    title: 'נוצר חיוב חדש',
    description: 'נוסף חיוב בסך ₪72 עבור דוד אברהם',
    date: '24.07.2026 בשעה 11:15',
    icon: <PlusOutlined />,
  },
  {
    id: '3',
    title: 'נוספה הוצאה',
    description: 'הוצאה בסך ₪250 עבור קידוש שבת',
    date: '23.07.2026 בשעה 18:40',
    icon: <DollarOutlined />,
  },
  {
    id: '4',
    title: 'נוסף חבר חדש',
    description: 'יוסף לוי נוסף לרשימת חברי הקהילה',
    date: '22.07.2026 בשעה 09:10',
    icon: <UserAddOutlined />,
  },
] as const;