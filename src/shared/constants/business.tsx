import {
  Award,
  TrendingUp,
  DollarSign,
  Star,
  Activity,
  Users,
  Scale,
  UserCheck,
} from 'lucide-react'
import React from 'react'

import type { EmployeeRole } from '@/core/types'

export const ROLE_LABELS: Record<EmployeeRole, string> = {
  accountant: 'Бухгалтер',
  ad_manager: 'Менеджер по рекламе',
  cleaner: 'Уборщик',
  content_creator: 'Контент-мейкер',
  cook: 'Повар',
  hr: 'HR-менеджер',
  lawyer: 'Юрист',
  manager: 'Управляющий',
  marketer: 'Маркетолог',
  salesperson: 'Продавец',
  technician: 'Техник',
  warehouse: 'Склад',
  worker: 'Рабочий',
}

export const ROLE_ICONS: Record<EmployeeRole, React.ReactNode> = {
  accountant: <DollarSign className="w-4 h-4" />,
  ad_manager: <TrendingUp className="w-4 h-4" />,
  cleaner: <Activity className="w-4 h-4" />,
  content_creator: <Star className="w-4 h-4" />,
  cook: <Award className="w-4 h-4" />,
  hr: <UserCheck className="w-4 h-4" />,
  lawyer: <Scale className="w-4 h-4" />,
  manager: <Award className="w-4 h-4" />,
  marketer: <Star className="w-4 h-4" />,
  salesperson: <TrendingUp className="w-4 h-4" />,
  technician: <Activity className="w-4 h-4" />,
  warehouse: <Users className="w-4 h-4" />,
  worker: <Users className="w-4 h-4" />,
}

export const ROLE_DESCRIPTIONS: Record<EmployeeRole, string> = {
  accountant: 'Бухгалтерия и финансы',
  ad_manager: 'Реклама и привлечение клиентов',
  cleaner: 'Чистота и привлекательность бизнеса',
  content_creator: 'Контент и узнаваемость бренда',
  cook: 'Приготовление блюд и качество обслуживания',
  hr: 'Управление персоналом',
  lawyer: 'Юридическое сопровождение',
  manager: 'Управление бизнесом',
  marketer: 'Маркетинг и реклама',
  salesperson: 'Продажи и работа с клиентами',
  technician: 'Техническая поддержка',
  warehouse: 'Закупки и управление запасами',
  worker: 'Работа в бизнесе',
}
