import {
  canStudyBusinessEmployees,
  isRoleFilled,
  playerHasRole,
  resolveBusinessLegalCase,
} from '@/core/lib/business'
import { broadcastBusinessQualitiesUpdate } from '@/core/lib/multiplayer/broadcast-utils'
import type { BusinessQualityStrategy } from '@/core/types/business.types'

import type { GameStore } from '../../../../types'
import { updateBusinessInState } from '../utils/business-state-utils'

export function handleResolveBusinessLegalCase(
  state: GameStore,
  set: (fn: (state: GameStore) => Partial<GameStore>) => void,
  businessId: string,
  qualityId: string,
  strategy: BusinessQualityStrategy,
): void {
  const player = state.player
  if (!player) return

  const business = player.businesses.find((item) => item.id === businessId)
  if (!business) {
    state.pushNotification({
      message: 'Не удалось найти бизнес с этим юридическим делом.',
      title: 'Дело не найдено',
      type: 'error',
    })
    return
  }

  if (!canStudyBusinessEmployees(business, player)) {
    state.pushNotification({
      message: 'Работать с делом может владелец или руководитель бизнеса.',
      title: 'Нет доступа',
      type: 'error',
    })
    return
  }

  if (!isRoleFilled(business, 'lawyer')) {
    state.pushNotification({
      message: 'Для работы с делом назначьте или наймите юриста.',
      title: 'Нужен юрист',
      type: 'warning',
    })
    return
  }

  const lawyerSkill = player.personal.skills.find((skill) => skill.name === 'Юриспруденция')
  const employeeStars = business.employees
    .filter((employee) => employee.role === 'lawyer')
    .map((employee) => employee.stars)
  const lawyerStars = Math.max(
    playerHasRole(business, 'lawyer') ? (lawyerSkill?.level ?? 1) : 0,
    ...employeeStars,
  )

  const resolution = resolveBusinessLegalCase(business, qualityId, lawyerStars, strategy)
  if (resolution.status === 'not-found') {
    state.pushNotification({
      message: 'Это дело уже закрыто или больше не существует.',
      title: 'Дело не найдено',
      type: 'warning',
    })
    return
  }
  if (resolution.status === 'insufficient-funds') {
    state.pushNotification({
      message: 'На счёте бизнеса не хватает средств для выбранной стратегии.',
      title: 'Недостаточно средств',
      type: 'error',
    })
    return
  }

  if (
    !state.performTransaction(
      { energy: -resolution.energyCost },
      { title: 'Работа над юридическим делом' },
    )
  ) {
    return
  }

  const actionEvent = {
    description:
      resolution.status === 'delayed'
        ? 'Юрист продлил срок рассмотрения дела.'
        : resolution.status === 'resolved'
          ? 'Юрист успешно завершил разбирательство.'
          : 'Юрист не смог завершить разбирательство.',
    effects: { money: resolution.walletBalance - (business.walletBalance ?? 0) },
    id: `legal_case_${qualityId}_${String(state.turn)}_${resolution.status}`,
    title:
      resolution.status === 'delayed'
        ? 'Юридическое дело отложено'
        : resolution.status === 'resolved'
          ? 'Юридическое дело решено'
          : 'Неудачное разбирательство',
    turn: state.turn,
    type: resolution.status === 'resolved' ? ('positive' as const) : ('negative' as const),
  }
  const eventsHistory = [...business.eventsHistory, actionEvent]

  updateBusinessInState(set, businessId, (currentBusiness) => ({
    ...currentBusiness,
    businessQualities: resolution.qualities,
    eventsHistory,
    walletBalance: resolution.walletBalance,
  }))

  const updatedBusiness = {
    ...business,
    businessQualities: resolution.qualities,
    eventsHistory,
    walletBalance: resolution.walletBalance,
  }
  broadcastBusinessQualitiesUpdate(updatedBusiness, player)

  const messages = {
    delayed: {
      message: 'Срок дела продлён на квартал. Юристу придётся вернуться к нему позже.',
      title: 'Дело отложено',
      type: 'info' as const,
    },
    failed: {
      message: 'Юрист проиграл разбирательство. Дело остаётся открытым.',
      title: 'Дело не решено',
      type: 'warning' as const,
    },
    resolved: {
      message: 'Юридическое дело закрыто.',
      title: 'Дело решено',
      type: 'success' as const,
    },
  }
  const notification = messages[resolution.status]
  state.pushNotification(notification)
}
