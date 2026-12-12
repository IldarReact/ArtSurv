import type { Player } from '@/core/types'

import { sanitizeNumber } from '../financial-helpers'

export function calculatePaidBusinessSalary(player: Player): number {
  return player.businesses.reduce((salary, business) => {
    if (business.state !== 'active') return salary
    return salary + sanitizeNumber(business.lastQuarterSummary?.playerSalaryPaid)
  }, 0)
}
