import { getPlayerShare } from '@/core/lib/business/partnership-permissions'
import type { Business, EmployeeRole, EmployeeStars } from '@/core/types/business.types'
import type { BusinessUpdateChanges } from '@/core/types/events.types'

import type { GameStore } from '../../../../types'
import type { BusinessChangeProposal } from '../partnership-business-slice.types'

function applyPriceChange(
  state: GameStore,
  businessId: string,
  newPrice: number,
  approvedProposalId: string,
) {
  if (typeof state.changePrice === 'function') {
    state.changePrice(businessId, newPrice, approvedProposalId)
    return
  }
  state.updatePlayer((prev) => ({
    businesses: prev.businesses.map((b) => (b.id === businessId ? { ...b, price: newPrice } : b)),
  }))
}

function applyQuantityChange(
  state: GameStore,
  businessId: string,
  newQuantity: number,
  approvedProposalId: string,
) {
  if (typeof state.setQuantity === 'function') {
    state.setQuantity(businessId, newQuantity, approvedProposalId)
    return
  }
  state.updatePlayer((prev) => ({
    businesses: prev.businesses.map((b) =>
      b.id === businessId ? { ...b, quantity: newQuantity } : b,
    ),
  }))
}

function applyAutoPurchase(
  state: GameStore,
  businessId: string,
  autoPurchaseAmount: number,
  approvedProposalId: string,
) {
  if (typeof state.setAutoPurchase === 'function') {
    state.setAutoPurchase(businessId, autoPurchaseAmount, approvedProposalId)
    return
  }
  state.updatePlayer((prev) => ({
    businesses: prev.businesses.map((b) =>
      b.id === businessId
        ? {
            ...b,
            autoPurchaseAmount,
            inventory: {
              ...b.inventory,
              autoPurchaseAmount,
            },
          }
        : b,
    ),
  }))
}

export function applyProposal(
  state: GameStore,
  proposal: BusinessChangeProposal,
  set: (fn: (state: GameStore) => Partial<GameStore>) => void,
): BusinessUpdateChanges | null {
  const { businessId, changeType, data } = proposal
  const business = state.player?.businesses.find((b) => b.id === businessId)

  if (!business || !state.player) return null

  // Common helper to update proposal status and other state
  const approveAndSet = (updateFn: (state: GameStore) => Partial<GameStore>) => {
    set((state) => ({
      ...updateFn(state),
      businessProposals: state.businessProposals.map((p) =>
        p.id === proposal.id ? { ...p, status: 'approved' as const } : p,
      ),
    }))
  }

  switch (changeType) {
    case 'price':
      if (typeof data.newPrice !== 'number') return null
      applyPriceChange(state, businessId, data.newPrice, proposal.id)
      approveAndSet(() => ({}))
      return { price: data.newPrice }

    case 'quantity':
      if (typeof data.newQuantity !== 'number') return null
      applyQuantityChange(state, businessId, data.newQuantity, proposal.id)
      approveAndSet(() => ({}))
      return { quantity: data.newQuantity }

    case 'fund_collection':
      return handleFundCollection(state, business, data, approveAndSet)

    case 'hire_employee':
      return handleHireEmployee(state, businessId, data, proposal, approveAndSet)

    case 'change_role':
      return handleChangeRole(state, businessId, data, proposal, approveAndSet)

    case 'fire_employee':
      return handleFireEmployee(state, businessId, data, proposal, approveAndSet)

    case 'promote_employee':
    case 'demote_employee':
      return handleEmployeePromotion(state, businessId, data, proposal, approveAndSet)

    case 'freeze':
      state.freezeBusiness(businessId, proposal.id)
      approveAndSet(() => ({}))
      return { state: 'frozen' }

    case 'unfreeze': {
      state.unfreezeBusiness(businessId, proposal.id)
      const unfrozenBusiness = state.player.businesses.find((item) => item.id === businessId)
      if (unfrozenBusiness?.state !== 'opening') return null
      approveAndSet(() => ({}))
      return {
        ...(unfrozenBusiness.openingProgress
          ? { openingProgress: unfrozenBusiness.openingProgress }
          : {}),
        state: unfrozenBusiness.state,
      }
    }

    case 'auto_purchase':
      if (data.autoPurchaseAmount !== undefined) {
        applyAutoPurchase(state, businessId, data.autoPurchaseAmount ?? 0, proposal.id)
        approveAndSet(() => ({}))
        return { autoPurchaseAmount: data.autoPurchaseAmount }
      }
      return null

    case 'set_salary':
      if (!data.employeeId || data.employeeSalary === undefined) return null
      state.updateEmployeeInBusiness(
        businessId,
        data.employeeId,
        { salary: data.employeeSalary },
        proposal.id,
      )
      approveAndSet(() => ({}))
      return {}

    case 'open_branch':
    case 'branch':
      if (typeof state.openBranch !== 'function') return null
      state.openBranch(businessId, proposal.id)
      approveAndSet(() => ({}))
      return {}

    case 'close_business':
      if (typeof state.closeBusiness !== 'function') return null
      state.closeBusiness(businessId, proposal.id)
      approveAndSet(() => ({}))
      return { isClosed: true }

    case 'dividend':
    case 'expand_storage':
    case 'marketing_campaign':
    case 'change_name':
    case 'sell_business':
      return null

    default:
      return null
  }
}

function handleHireEmployee(
  state: GameStore,
  businessId: string,
  data: BusinessChangeProposal['data'],
  proposal: BusinessChangeProposal,
  approveAndSet: (updateFn: (state: GameStore) => Partial<GameStore>) => void,
): BusinessUpdateChanges {
  state.addEmployeeToBusiness(
    businessId,
    data.employeeName ?? 'Unknown',
    data.employeeRole as EmployeeRole,
    data.employeeSalary ?? 0,
    data.isMe ? proposal.initiatorId : undefined,
    {
      assessment: data.employeeAssessment,
      experience: data.experience,
      humanTraits: data.humanTraits,
      skills: data.skills,
      stars: data.employeeStars as EmployeeStars,
    },
    proposal.id,
  )
  approveAndSet(() => ({}))
  return {}
}

function handleChangeRole(
  state: GameStore,
  businessId: string,
  data: BusinessChangeProposal['data'],
  proposal: BusinessChangeProposal,
  approveAndSet: (updateFn: (state: GameStore) => Partial<GameStore>) => void,
): BusinessUpdateChanges {
  if (data.isMe) {
    state.addEmployeeToBusiness(
      businessId,
      proposal.initiatorName,
      data.employeeRole as EmployeeRole,
      data.employeeSalary ?? 0,
      proposal.initiatorId,
      {
        assessment: data.employeeAssessment,
        experience: data.experience,
        humanTraits: data.humanTraits,
        skills: data.skills,
        stars: data.employeeStars as EmployeeStars,
      },
      proposal.id,
    )
  } else if (data.employeeId) {
    state.updateEmployeeInBusiness(
      businessId,
      data.employeeId,
      {
        role: data.employeeRole as EmployeeRole,
        salary: data.employeeSalary,
      },
      proposal.id,
    )
  }
  approveAndSet(() => ({}))
  return {}
}

function handleFireEmployee(
  state: GameStore,
  businessId: string,
  data: BusinessChangeProposal['data'],
  proposal: BusinessChangeProposal,
  approveAndSet: (updateFn: (state: GameStore) => Partial<GameStore>) => void,
): BusinessUpdateChanges {
  if (data.fireEmployeeId) {
    if (data.isMe) {
      state.leaveBusinessJob(businessId)
    } else {
      state.fireEmployee(businessId, data.fireEmployeeId, proposal.id)
    }
  }
  approveAndSet(() => ({}))
  return {}
}

function handleEmployeePromotion(
  state: GameStore,
  businessId: string,
  data: BusinessChangeProposal['data'],
  proposal: BusinessChangeProposal,
  approveAndSet: (updateFn: (state: GameStore) => Partial<GameStore>) => void,
): BusinessUpdateChanges {
  if (data.employeeId) {
    state.updateEmployeeInBusiness(
      businessId,
      data.employeeId,
      {
        salary: data.newSalary,
        stars: data.newStars as EmployeeStars,
      },
      proposal.id,
    )
  }
  approveAndSet(() => ({}))
  return {}
}

function handleFundCollection(
  state: GameStore,
  business: Business,
  data: BusinessChangeProposal['data'],
  approveAndSet: (updateFn: (state: GameStore) => Partial<GameStore>) => void,
): BusinessUpdateChanges | null {
  const amount = data.collectionAmount ?? 0
  const playerShare = getPlayerShare(business, state.player?.id ?? '')
  const PERCENT_MIN = 0
  const PERCENT_MAX = 100
  const contribution = Math.round(
    amount * (Math.max(PERCENT_MIN, Math.min(PERCENT_MAX, playerShare)) / PERCENT_MAX),
  )

  if (contribution > 0) {
    // Списываем деньги через транзакцию
    if (
      !state.performTransaction(
        { money: -contribution },
        { title: `Взнос в бизнес ${business.name}` },
      )
    ) {
      return null
    }

    approveAndSet(() => {
      state.updatePlayer((prev) => ({
        businesses: prev.businesses.map((b) =>
          b.id === business.id ? { ...b, walletBalance: (b.walletBalance ?? 0) + contribution } : b,
        ),
      }))
      return {}
    })
    return {
      walletBalance: (business.walletBalance ?? 0) + contribution,
    }
  } else {
    approveAndSet(() => ({}))
    return {}
  }
}
