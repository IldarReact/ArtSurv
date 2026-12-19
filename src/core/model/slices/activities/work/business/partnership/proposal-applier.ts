import { getPlayerShare } from '@/core/lib/business/partnership-permissions'
import type { Business, Employee, EmployeeRole, EmployeeStars } from '@/core/types/business.types'
import type { BusinessUpdateChanges } from '@/core/types/events.types'

import type { GameStore } from '../../../../types'
import type { BusinessChangeProposal } from '../partnership-business-slice.types'

function getBusiness(state: GameStore, businessId: string): Business | undefined {
  return state.player?.businesses.find((business) => business.id === businessId)
}

function matchesEmployeeUpdates(
  employee: Employee | undefined,
  updates: Partial<Pick<Employee, 'role' | 'salary' | 'stars'>>,
): boolean {
  return (
    employee !== undefined &&
    (updates.role === undefined || employee.role === updates.role) &&
    (updates.salary === undefined || employee.salary === updates.salary) &&
    (updates.stars === undefined || employee.stars === updates.stars)
  )
}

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
    case 'price': {
      if (typeof data.newPrice !== 'number') return null
      applyPriceChange(state, businessId, data.newPrice, proposal.id)
      const expectedPrice =
        typeof state.changePrice === 'function'
          ? Math.max(1, Math.min(10, Math.round(data.newPrice)))
          : data.newPrice
      if (getBusiness(state, businessId)?.price !== expectedPrice) return null
      approveAndSet(() => ({}))
      return { price: data.newPrice }
    }

    case 'quantity': {
      if (typeof data.newQuantity !== 'number') return null
      applyQuantityChange(state, businessId, data.newQuantity, proposal.id)
      const expectedQuantity =
        typeof state.setQuantity === 'function'
          ? Math.max(0, Math.round(data.newQuantity))
          : data.newQuantity
      if (getBusiness(state, businessId)?.quantity !== expectedQuantity) {
        return null
      }
      approveAndSet(() => ({}))
      return { quantity: data.newQuantity }
    }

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
      if (business.state === 'frozen') return null
      state.freezeBusiness(businessId, proposal.id)
      if (getBusiness(state, businessId)?.state !== 'frozen') return null
      approveAndSet(() => ({}))
      return { state: 'frozen' }

    case 'unfreeze': {
      if (business.state !== 'frozen') return null
      state.unfreezeBusiness(businessId, proposal.id)
      const unfrozenBusiness = getBusiness(state, businessId)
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
        const updatedBusiness = getBusiness(state, businessId)
        if (
          !updatedBusiness ||
          updatedBusiness.autoPurchaseAmount !== data.autoPurchaseAmount ||
          updatedBusiness.inventory.autoPurchaseAmount !== data.autoPurchaseAmount
        ) {
          return null
        }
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
      if (
        !matchesEmployeeUpdates(
          getBusiness(state, businessId)?.employees.find(
            (employee) => employee.id === data.employeeId,
          ),
          { salary: data.employeeSalary },
        )
      ) {
        return null
      }
      approveAndSet(() => ({}))
      return {}

    case 'open_branch':
    case 'branch':
      if (typeof state.openBranch !== 'function') return null
      {
        const businessIds = new Set(state.player.businesses.map((item) => item.id))
        state.openBranch(businessId, proposal.id)
        if (!state.player.businesses.some((item) => !businessIds.has(item.id))) return null
      }
      approveAndSet(() => ({}))
      return {}

    case 'close_business':
      if (typeof state.closeBusiness !== 'function') return null
      state.closeBusiness(businessId, proposal.id)
      if (getBusiness(state, businessId)) return null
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
): BusinessUpdateChanges | null {
  if (typeof data.employeeRole !== 'string') return null
  const business = getBusiness(state, businessId)
  if (!business) return null
  const employeeIds = new Set(business.employees.map((employee) => employee.id))
  const employeeName = data.employeeName ?? 'Unknown'
  const employeeSalary = data.employeeSalary ?? 0

  state.addEmployeeToBusiness(
    businessId,
    employeeName,
    data.employeeRole as EmployeeRole,
    employeeSalary,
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
  const updatedBusiness = getBusiness(state, businessId)
  const playerEmployeeId = data.isMe ? `player_${proposal.initiatorId}` : undefined
  const employeeWasAdded = updatedBusiness?.employees.some(
    (employee) =>
      (playerEmployeeId
        ? employee.id === playerEmployeeId
        : !employeeIds.has(employee.id) &&
          employee.name === employeeName &&
          employee.salary === employeeSalary) && employee.role === data.employeeRole,
  )
  if (!employeeWasAdded) return null

  approveAndSet(() => ({}))
  return {}
}

function handleChangeRole(
  state: GameStore,
  businessId: string,
  data: BusinessChangeProposal['data'],
  proposal: BusinessChangeProposal,
  approveAndSet: (updateFn: (state: GameStore) => Partial<GameStore>) => void,
): BusinessUpdateChanges | null {
  if (typeof data.employeeRole !== 'string') return null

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
    if (
      !matchesEmployeeUpdates(
        getBusiness(state, businessId)?.employees.find(
          (employee) => employee.id === `player_${proposal.initiatorId}`,
        ),
        {
          role: data.employeeRole as EmployeeRole,
          salary: data.employeeSalary ?? 0,
        },
      )
    ) {
      return null
    }
  } else if (data.employeeId) {
    const employeeUpdates = {
      role: data.employeeRole as EmployeeRole,
      ...(data.employeeSalary !== undefined ? { salary: data.employeeSalary } : {}),
    }
    state.updateEmployeeInBusiness(businessId, data.employeeId, employeeUpdates, proposal.id)
    if (
      !matchesEmployeeUpdates(
        getBusiness(state, businessId)?.employees.find(
          (employee) => employee.id === data.employeeId,
        ),
        employeeUpdates,
      )
    ) {
      return null
    }
  } else {
    return null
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
): BusinessUpdateChanges | null {
  if (!data.fireEmployeeId) return null

  if (data.isMe) {
    if (!getBusiness(state, businessId)?.playerEmployment) return null
    state.leaveBusinessJob(businessId)
    if (getBusiness(state, businessId)?.playerEmployment) return null
  } else {
    if (
      !getBusiness(state, businessId)?.employees.some(
        (employee) => employee.id === data.fireEmployeeId,
      )
    ) {
      return null
    }
    state.fireEmployee(businessId, data.fireEmployeeId, proposal.id)
    if (
      getBusiness(state, businessId)?.employees.some(
        (employee) => employee.id === data.fireEmployeeId,
      )
    ) {
      return null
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
): BusinessUpdateChanges | null {
  if (!data.employeeId || (data.newSalary === undefined && data.newStars === undefined)) {
    return null
  }
  const updates: Partial<Pick<Employee, 'salary' | 'stars'>> = {}
  if (data.newSalary !== undefined) updates.salary = data.newSalary
  if (data.newStars !== undefined) updates.stars = data.newStars as EmployeeStars
  state.updateEmployeeInBusiness(businessId, data.employeeId, updates, proposal.id)
  if (
    !matchesEmployeeUpdates(
      getBusiness(state, businessId)?.employees.find((employee) => employee.id === data.employeeId),
      updates,
    )
  ) {
    return null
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
  if (!Number.isFinite(amount) || amount <= 0) return null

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
  }

  return null
}
