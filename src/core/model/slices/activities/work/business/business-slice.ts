import type { GameStateCreator, BusinessSlice } from '../../../types'
import { handleResolveBusinessLegalCase } from './employees/quality-logic'

export const createBusinessSlice: GameStateCreator<BusinessSlice> = (set, get) => ({
  // Delegated to `employees-slice`
  addEmployeeToBusiness: (
    businessId,
    employeeName,
    role,
    salary,
    playerId,
    extraData,
    approvedProposalId,
  ) => {
    const s = get()
    if (typeof s.addEmployeeToBusiness === 'function') {
      s.addEmployeeToBusiness(
        businessId,
        employeeName,
        role,
        salary,
        playerId,
        extraData,
        approvedProposalId,
      )
    }
  },

  addPartnerToBusiness: (businessId, partnerId, partnerName, share, investment) => {
    const s = get()
    if (typeof s.addPartnerToBusiness === 'function') {
      s.addPartnerToBusiness(businessId, partnerId, partnerName, share, investment)
    }
  },

  // Delegated to `shared-business-slice`
  addSharedBusiness: (business) => {
    const s = get()
    if (typeof s.addSharedBusiness === 'function') {
      s.addSharedBusiness(business)
    }
  },

  assignPlayerRole: (businessId, role) => {
    const s = get()
    if (typeof s.assignPlayerRole === 'function') {
      s.assignPlayerRole(businessId, role)
    }
  },

  // Delegated to `pricing-production-slice`
  changePrice: (businessId, newPrice, approvedProposalId) => {
    const s = get()
    if (typeof s.changePrice === 'function') {
      s.changePrice(businessId, newPrice, approvedProposalId)
    }
  },

  closeBusiness: (businessId, approvedProposalId) => {
    const s = get()
    if (typeof s.closeBusiness === 'function') {
      s.closeBusiness(businessId, approvedProposalId)
    }
  },

  depositToBusinessWallet: (businessId, amount) => {
    const s = get()
    if (typeof s.depositToBusinessWallet === 'function') {
      s.depositToBusinessWallet(businessId, amount)
    }
  },

  // Delegated to `employees-slice`
  fireEmployee: (businessId, employeeId, approvedProposalId) => {
    const s = get()
    if (typeof s.fireEmployee === 'function') {
      s.fireEmployee(businessId, employeeId, approvedProposalId)
    }
  },

  freezeBusiness: (businessId, approvedProposalId) => {
    const s = get()
    if (typeof s.freezeBusiness === 'function') {
      s.freezeBusiness(businessId, approvedProposalId)
    }
  },

  // Delegated to `employees-slice`
  hireEmployee: (businessId, candidate) => {
    const s = get()
    if (typeof s.hireEmployee === 'function') {
      s.hireEmployee(businessId, candidate)
    }
  },

  hireFamilyMember: (_businessId, _familyMemberId, _role) => {
    // Not implemented yet
    void _businessId
    void _familyMemberId
    void _role
  },

  // Delegated to `employees-slice`
  joinBusinessAsEmployee: (businessId, role, salary) => {
    const s = get()
    if (typeof s.joinBusinessAsEmployee === 'function') {
      s.joinBusinessAsEmployee(businessId, role, salary)
    }
  },

  // Delegated to `employees-slice`
  leaveBusinessJob: (businessId) => {
    const s = get()
    if (typeof s.leaveBusinessJob === 'function') {
      s.leaveBusinessJob(businessId)
    }
  },

  openBranch: (sourceBusinessId, approvedProposalId) => {
    const s = get()
    if (typeof s.openBranch === 'function') {
      s.openBranch(sourceBusinessId, approvedProposalId)
    }
  },

  openBusiness: (business, upfrontCost) => {
    const s = get()
    if (typeof s.openBusiness === 'function') {
      s.openBusiness(business, upfrontCost)
    }
  },

  proposeAction: (businessId, type, payload) => {
    const s = get()
    if (typeof s.proposeAction === 'function') {
      s.proposeAction(businessId, type, payload)
    }
  },

  resolveBusinessLegalCase: (businessId, qualityId, strategy) => {
    handleResolveBusinessLegalCase(get(), set, businessId, qualityId, strategy)
  },

  // Delegated to `pricing-production-slice`
  setAutoPurchase: (businessId, amount, approvedProposalId) => {
    const s = get()
    if (typeof s.setAutoPurchase === 'function') {
      s.setAutoPurchase(businessId, amount, approvedProposalId)
    }
  },

  setEmployeeEffort: (businessId, employeeId, effortPercent) => {
    const s = get()
    if (typeof s.setEmployeeEffort === 'function') {
      s.setEmployeeEffort(businessId, employeeId, effortPercent)
    }
  },

  // Delegated to `employees-slice`
  setPlayerEmploymentSalary: (businessId, salary, approvedProposalId) => {
    const s = get()
    if (typeof s.setPlayerEmploymentSalary === 'function') {
      s.setPlayerEmploymentSalary(businessId, salary, approvedProposalId)
    }
  },

  // Delegated to `roles-slice`
  setPlayerManagerialRoles: (businessId, roles) => {
    const s = get()
    if (typeof s.setPlayerManagerialRoles === 'function') {
      s.setPlayerManagerialRoles(businessId, roles)
    }
  },

  // Delegated to `roles-slice`
  setPlayerOperationalRole: (businessId, role) => {
    const s = get()
    if (typeof s.setPlayerOperationalRole === 'function') {
      s.setPlayerOperationalRole(businessId, role)
    }
  },

  setPlayerWorkIntensity: (businessId, intensity) => {
    const s = get()
    if (typeof s.setPlayerWorkIntensity === 'function') {
      s.setPlayerWorkIntensity(businessId, intensity)
    }
  },

  // Delegated to `pricing-production-slice`
  setQuantity: (businessId, newQuantity, approvedProposalId) => {
    const s = get()
    if (typeof s.setQuantity === 'function') {
      s.setQuantity(businessId, newQuantity, approvedProposalId)
    }
  },

  // ✅ Multiplayer Actions implementation

  studyEmployee: (businessId, employeeId, precision) => {
    const s = get()
    if (typeof s.studyEmployee === 'function') {
      return s.studyEmployee(businessId, employeeId, precision)
    }
    return null
  },

  unassignPlayerRole: (businessId, role) => {
    const s = get()
    if (typeof s.unassignPlayerRole === 'function') {
      s.unassignPlayerRole(businessId, role)
    }
  },

  unfreezeBusiness: (businessId, approvedProposalId) => {
    const s = get()
    if (typeof s.unfreezeBusiness === 'function') {
      s.unfreezeBusiness(businessId, approvedProposalId)
    }
  },

  // Delegated to `employees-slice`
  updateEmployeeInBusiness: (businessId, employeeId, updates, approvedProposalId) => {
    const s = get()
    if (typeof s.updateEmployeeInBusiness === 'function') {
      s.updateEmployeeInBusiness(businessId, employeeId, updates, approvedProposalId)
    }
  },
})
