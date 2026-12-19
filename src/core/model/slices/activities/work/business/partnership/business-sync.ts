import { broadcastEvent } from '@/core/lib/multiplayer'
import type { Business } from '@/core/types'

export function syncBusinessSnapshotsToPartners(
  businesses: Business[],
  partnerSources: Business[],
  senderId: string,
): void {
  const partnerIds = new Set<string>()

  for (const business of [...partnerSources, ...businesses]) {
    const partners = Array.isArray(business.partners) ? business.partners : []
    for (const partner of partners) {
      if (partner.type === 'player' && partner.id !== senderId) {
        partnerIds.add(partner.id)
      }
    }

    if (business.partnerId && business.partnerId !== senderId) {
      partnerIds.add(business.partnerId)
    }
  }

  for (const partnerId of partnerIds) {
    for (const business of businesses) {
      broadcastEvent({
        fromPlayerId: senderId,
        payload: { business, targetPlayerId: partnerId },
        toPlayerId: partnerId,
        type: 'BUSINESS_SYNC',
      })
    }
  }
}
