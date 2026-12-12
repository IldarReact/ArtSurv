import { canStudyBusinessEmployees } from '@/core/lib/business/employee-study'
import type { Business, Player } from '@/core/types'
import type {
  BusinessEmployeePublicData,
  BusinessUpdateChanges,
  BusinessUpdatedEvent,
} from '@/core/types/events.types'

import { broadcastEvent } from './index'

export function broadcastBusinessUpdate(
  business: Business,
  player: Player,
  changes: BusinessUpdateChanges,
  options: Partial<Pick<BusinessUpdatedEvent['payload'], 'approvedProposalId'>> & {
    toPlayerId?: string
  } = {},
) {
  if (Object.keys(changes).length === 0) return

  const isShared =
    (Array.isArray(business.partners) &&
      business.partners.some((partner) => partner.type === 'player' && partner.id !== player.id)) ||
    (business.partnerId !== undefined && business.partnerId !== player.id)
  if (!isShared) return

  broadcastEvent({
    fromPlayerId: player.id,
    payload: {
      ...options,
      businessId: business.id,
      changes,
    },
    toPlayerId: options.toPlayerId,
    type: 'BUSINESS_UPDATED',
  })
}

/**
 * Отправляет широковещательное сообщение об обновлении списка сотрудников бизнеса
 */
export function getBusinessEmployeePublicData(
  business: Business,
  player: Player,
): BusinessEmployeePublicData[] {
  const canShareAssessment = canStudyBusinessEmployees(business, player)
  return business.employees.map(({ assessment, avatar, id, name, role, salary }) => ({
    ...(canShareAssessment && assessment ? { assessment } : {}),
    avatar,
    id,
    name,
    role,
    salary,
  }))
}

export function broadcastBusinessEmployeesUpdate(
  business: Business,
  player: Player,
  approvedProposalId?: string,
) {
  broadcastBusinessUpdate(
    business,
    player,
    {
      employees: getBusinessEmployeePublicData(business, player),
    },
    approvedProposalId ? { approvedProposalId } : {},
  )
}

export function broadcastBusinessQualitiesUpdate(business: Business, player: Player) {
  broadcastBusinessUpdate(business, player, {
    businessQualities: business.businessQualities,
    eventsHistory: business.eventsHistory,
    walletBalance: business.walletBalance,
  })
}
