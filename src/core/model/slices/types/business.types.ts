import type {
  Business,
  EmployeeCandidate,
  EmployeeRole,
  Employee,
  PlayerWorkIntensity,
  BusinessQualityStrategy,
  EmployeeAssessment,
  StudyPrecision,
} from '@/core/types'
import type { BusinessChangeType } from '@/core/types/business.types'

export interface BusinessSlice {
  addEmployeeToBusiness: (
    businessId: string,
    employeeName: string,
    role: EmployeeRole,
    salary: number,
    playerId?: string,
    extraData?: Partial<Employee>,
    approvedProposalId?: string,
  ) => void
  // ✅ Multiplayer Business Actions
  addPartnerToBusiness: (
    businessId: string,
    partnerId: string,
    partnerName: string,
    share: number,
    investment: number,
  ) => void
  addSharedBusiness: (business: Business) => void
  assignPlayerRole: (businessId: string, role: EmployeeRole) => void

  changePrice: (businessId: string, newPrice: number, approvedProposalId?: string) => void
  closeBusiness: (businessId: string, approvedProposalId?: string) => void
  depositToBusinessWallet: (businessId: string, amount: number) => void
  fireEmployee: (businessId: string, employeeId: string, approvedProposalId?: string) => void
  freezeBusiness: (businessId: string, approvedProposalId?: string) => void
  hireEmployee: (businessId: string, candidate: EmployeeCandidate) => void
  hireFamilyMember: (businessId: string, familyMemberId: string, role: EmployeeRole) => void
  // ✅ Player Employment in Business
  joinBusinessAsEmployee: (businessId: string, role: EmployeeRole, salary: number) => void
  leaveBusinessJob: (businessId: string) => void
  openBranch: (sourceBusinessId: string, approvedProposalId?: string) => void
  // Actions
  openBusiness: (business: Business, upfrontCost: number) => void
  proposeAction: (
    businessId: string,
    changeType: BusinessChangeType,
    data: { newPrice?: number; newQuantity?: number; amount?: number },
  ) => void
  setAutoPurchase: (businessId: string, amount: number, approvedProposalId?: string) => void

  setEmployeeEffort: (businessId: string, employeeId: string, effortPercent: number) => void
  setPlayerEmploymentSalary: (
    businessId: string,
    salary: number,
    approvedProposalId?: string,
  ) => void
  studyEmployee: (
    businessId: string,
    employeeId: string,
    precision: StudyPrecision,
  ) => EmployeeAssessment | null
  // New actions
  setPlayerManagerialRoles: (businessId: string, roles: EmployeeRole[]) => void
  setPlayerOperationalRole: (businessId: string, role: EmployeeRole | null) => void
  setPlayerWorkIntensity: (businessId: string, intensity: PlayerWorkIntensity) => void
  resolveBusinessLegalCase: (
    businessId: string,
    qualityId: string,
    strategy: BusinessQualityStrategy,
  ) => void

  setQuantity: (businessId: string, newQuantity: number, approvedProposalId?: string) => void
  unassignPlayerRole: (businessId: string, role: EmployeeRole) => void
  unfreezeBusiness: (businessId: string, approvedProposalId?: string) => void
  updateEmployeeInBusiness: (
    businessId: string,
    employeeId: string,
    updates: Partial<Employee>,
    approvedProposalId?: string,
  ) => void
}

export interface PricingProductionSlice {
  changePrice: (businessId: string, newPrice: number, approvedProposalId?: string) => void
  setAutoPurchase: (businessId: string, amount: number, approvedProposalId?: string) => void
  setQuantity: (businessId: string, newQuantity: number, approvedProposalId?: string) => void
}

export interface SharedBusinessSlice {
  addSharedBusiness: (business: Business) => void
}
