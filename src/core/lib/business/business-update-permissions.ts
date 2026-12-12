import type { BusinessPartner } from '@/core/types/business.types'

export interface BusinessUpdateAuthorizationInput {
  actorId: string
  approvedProposal?: {
    approverId: string
    businessId: string
    initiatorId: string
    isApproved: boolean
  }
  assessmentOnlyUpdate?: boolean
  business?: {
    id: string
    partners: Pick<BusinessPartner, 'id' | 'share'>[]
    playerShare?: number
  }
  connectedPlayerIds: ReadonlySet<string>
  hostPlayerId: string
  requestedProposalId?: string
  targetPlayerId?: string
}

export interface BusinessUpdateAuthorization {
  allowed: boolean
  reason?: string
}

export function authorizeBusinessUpdate({
  actorId,
  approvedProposal,
  assessmentOnlyUpdate,
  business,
  connectedPlayerIds,
  hostPlayerId,
  requestedProposalId,
  targetPlayerId,
}: BusinessUpdateAuthorizationInput): BusinessUpdateAuthorization {
  if (!connectedPlayerIds.has(actorId)) {
    return { allowed: false, reason: 'Не удалось определить отправителя действия.' }
  }

  if (targetPlayerId && !connectedPlayerIds.has(targetPlayerId)) {
    return { allowed: false, reason: 'Получатель действия не находится в комнате.' }
  }

  if (!business) {
    return {
      allowed: false,
      reason: 'Хост не может подтвердить права на этот бизнес; обновление отклонено.',
    }
  }

  const actorShare =
    business.partners.find((partner) => partner.id === actorId)?.share ??
    (actorId === hostPlayerId ? (business.playerShare ?? 100) : 0)

  if (business.partners.length === 0) {
    return actorId === hostPlayerId
      ? { allowed: true }
      : {
          allowed: false,
          reason: 'Действие отклонено: бизнес не является общим с отправителем.',
        }
  }

  if (assessmentOnlyUpdate && actorShare > 0) return { allowed: true }
  if (actorShare > 50) return { allowed: true }
  if (actorShare < 50) {
    return {
      allowed: false,
      reason: 'Недостаточно прав: требуется доля больше 50% или одобренное предложение.',
    }
  }

  const hasApprovedProposal =
    requestedProposalId !== undefined &&
    approvedProposal?.isApproved === true &&
    approvedProposal.businessId === business.id &&
    approvedProposal.approverId === actorId &&
    approvedProposal.initiatorId !== actorId

  return hasApprovedProposal
    ? { allowed: true }
    : {
        allowed: false,
        reason: 'Недостаточно прав: требуется доля больше 50% или одобренное предложение.',
      }
}
