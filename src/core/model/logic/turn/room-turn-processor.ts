import { getRoleConfig } from '@/core/lib/business/employee-roles.config'
import { canStudyBusinessEmployees } from '@/core/lib/business/employee-study'
import type {
  PlayerTurnResult,
  PlayerTurnSubmission,
} from '@/core/lib/multiplayer/host-turn-coordinator'
import type {
  PlayerTurnSubmittedEvent,
  RoomTurnResultState,
} from '@/core/lib/multiplayer/multiplayer.types'
import type { Business, SharedPartnerRoleSnapshot } from '@/core/types/business.types'

import type { GameStore } from '../../slices/types'
import { processTurn } from './turn-orchestrator'

export function processRoomTurn(
  sharedState: GameStore,
  submission: PlayerTurnSubmittedEvent['payload'],
): RoomTurnResultState {
  if (submission.turn !== sharedState.turn) {
    throw new Error(
      `Cannot process turn ${String(submission.turn)} while room is on turn ${String(sharedState.turn)}`,
    )
  }

  if (submission.state.turn !== submission.turn) {
    throw new Error(
      `Submitted state turn ${String(submission.state.turn)} does not match submission turn ${String(submission.turn)}`,
    )
  }

  if (!submission.state.player) {
    throw new Error('Cannot process a room turn without a player')
  }

  let state: GameStore = {
    ...sharedState,
    ...submission.state,
    countries: sharedState.countries,
    globalEvents: sharedState.globalEvents,
    globalMarket: sharedState.globalMarket,
    marketEvents: sharedState.marketEvents,
  }

  processTurn(
    () => state,
    (partial) => {
      const patch = typeof partial === 'function' ? partial(state) : partial
      state = { ...state, ...patch }
    },
  )

  return {
    countries: state.countries,
    endReason: state.endReason,
    gameStatus: state.gameStatus,
    globalEvents: state.globalEvents,
    globalMarket: state.globalMarket,
    history: state.history,
    inflationNotification: state.inflationNotification,
    lifeEvents: state.lifeEvents,
    marketEvents: state.marketEvents,
    notifications: state.notifications,
    pendingApplications: state.pendingApplications,
    pendingFreelanceApplications: state.pendingFreelanceApplications,
    player: state.player,
    turn: state.turn,
    year: state.year,
  }
}

function getSharedPartnerRoleSnapshot(
  playerId: string,
  business: Business,
  playerSkills: NonNullable<RoomTurnResultState['player']>['personal']['skills'],
): SharedPartnerRoleSnapshot {
  const roles = [
    ...business.playerRoles.managerialRoles,
    ...(business.playerRoles.operationalRole ? [business.playerRoles.operationalRole] : []),
    ...(business.playerEmployment ? [business.playerEmployment.role] : []),
  ]
  const uniqueRoles = [...new Set(roles)]
  const skillLevels: SharedPartnerRoleSnapshot['skillLevels'] = {}

  uniqueRoles.forEach((role) => {
    const skillName = getRoleConfig(role)?.skillGrowth?.name
    const skill = skillName ? playerSkills.find((item) => item.name === skillName) : undefined
    if (skillName && skill) skillLevels[skillName] = skill.level
  })

  return {
    effortPercent: business.playerEmployment?.effortPercent,
    experience: business.playerEmployment?.experience ?? 0,
    playerId,
    playerWorkIntensity: business.playerWorkIntensity ?? 'balanced',
    productivity: business.playerEmployment?.productivity ?? 100,
    roles: uniqueRoles,
    salary: business.playerEmployment?.salary ?? 0,
    skillLevels,
  }
}

function getBusinessShare(business: Business, playerId: string): number {
  return (
    business.playerShare ?? business.partners.find((partner) => partner.id === playerId)?.share ?? 0
  )
}

export function processRoomTurnSubmissions(
  sharedState: GameStore,
  submissions: PlayerTurnSubmission<PlayerTurnSubmittedEvent['payload']>[],
): PlayerTurnResult<RoomTurnResultState>[] {
  const businessesById = new Map<
    string,
    { business: Business; playerId: string; submission: PlayerTurnSubmittedEvent['payload'] }[]
  >()

  submissions.forEach(({ state: submission }) => {
    const player = submission.state.player
    if (!player) return

    player.businesses.forEach((business) => {
      const isPartner = business.partners.some(
        (partner) => partner.type === 'player' && partner.id === player.id,
      )
      if (
        !isPartner ||
        business.partners.filter((partner) => partner.type === 'player').length < 2
      ) {
        return
      }

      const entries = businessesById.get(business.id) ?? []
      entries.push({ business, playerId: player.id, submission })
      businessesById.set(business.id, entries)
    })
  })

  const sharedBusinessLeaders = new Map<string, string>()
  const preparedSubmissions = submissions.map(({ playerId, state: submission }) => {
    const player = submission.state.player
    if (!player) return { playerId, state: submission }

    const sharedBusinesses = new Map<
      string,
      { business: Business; playerId: string; roles: SharedPartnerRoleSnapshot[] }
    >()

    businessesById.forEach((entries, businessId) => {
      const distinctPlayers = new Set(entries.map((entry) => entry.playerId))
      if (distinctPlayers.size < 2) return

      const leader = [...entries].sort((a, b) => {
        const shareDifference =
          getBusinessShare(b.business, b.playerId) - getBusinessShare(a.business, a.playerId)
        return shareDifference || a.playerId.localeCompare(b.playerId)
      })[0]
      const roles = entries.map((entry) => {
        const entryPlayer = entry.submission.state.player
        if (!entryPlayer) throw new Error('Shared business submission is missing a player')
        const entryBusiness = entryPlayer.businesses.find((item) => item.id === businessId)
        if (!entryBusiness) throw new Error(`Shared business ${businessId} disappeared`)
        return getSharedPartnerRoleSnapshot(
          entryPlayer.id,
          entryBusiness,
          entryPlayer.personal.skills,
        )
      })

      sharedBusinessLeaders.set(businessId, leader.playerId)
      sharedBusinesses.set(businessId, {
        business: leader.business,
        playerId: leader.playerId,
        roles,
      })
    })

    const businesses = player.businesses.map((business) => {
      const shared = sharedBusinesses.get(business.id)
      if (!shared) return business

      return {
        ...shared.business,
        lastRoleEnergyCost: business.lastRoleEnergyCost,
        lastRoleSanityCost: business.lastRoleSanityCost,
        playerEmployment: business.playerEmployment,
        playerInvestment: business.playerInvestment,
        playerRoles: business.playerRoles,
        playerShare: business.playerShare,
        playerWorkIntensity: business.playerWorkIntensity,
        sharedPartnerRoles: shared.roles,
      }
    })

    return {
      playerId,
      state: {
        ...submission,
        state: { ...submission.state, player: { ...player, businesses } },
      },
    }
  })

  const results = preparedSubmissions.map(({ playerId, state }) => ({
    playerId,
    result: processRoomTurn(sharedState, state),
  }))

  return results.map((result) => {
    const player = result.result.player
    if (!player) return result

    const businesses = player.businesses.map((business) => {
      const leaderId = sharedBusinessLeaders.get(business.id)
      if (!leaderId) return business

      const leaderBusiness = results
        .find((entry) => entry.result.player?.id === leaderId)
        ?.result.player?.businesses.find((item) => item.id === business.id)
      if (!leaderBusiness) return business

      const { sharedPartnerRoles: _sharedPartnerRoles, ...commonBusiness } = leaderBusiness
      const canViewAssessment = canStudyBusinessEmployees(commonBusiness, player)
      return {
        ...commonBusiness,
        employees: commonBusiness.employees.map((employee) => {
          if (canViewAssessment) return employee
          const { assessment: _assessment, ...publicEmployee } = employee
          return publicEmployee
        }),
        lastRoleEnergyCost: business.lastRoleEnergyCost,
        lastRoleSanityCost: business.lastRoleSanityCost,
        playerEmployment: business.playerEmployment,
        playerInvestment: business.playerInvestment,
        playerRoles: business.playerRoles,
        playerShare: business.playerShare,
        playerWorkIntensity: business.playerWorkIntensity,
      }
    })

    return {
      ...result,
      result: { ...result.result, player: { ...player, businesses } },
    }
  })
}
