import type { GameStateCreator } from '../../../types'
import type { BusinessSlice } from '../../../types/business.types'
import {
  handleJoinBusinessAsEmployee,
  handleLeaveBusinessJob,
  handleSetPlayerEmploymentSalary,
  handleUpdateEmployeeInBusiness,
} from './employees/employment-logic'
import {
  handleHireEmployee,
  handleFireEmployee,
  handleAddEmployeeToBusiness,
  handleHireFamilyMember,
} from './employees/hire-logic'
import { handleStudyEmployee } from './employees/study-logic'

export const createEmployeesSlice: GameStateCreator<Partial<BusinessSlice>> = (set, get) => ({
  addEmployeeToBusiness: (
    businessId,
    employeeName,
    role,
    salary,
    playerId,
    extraData,
    approvedProposalId,
  ) => {
    handleAddEmployeeToBusiness(
      get(),
      set,
      businessId,
      employeeName,
      role,
      salary,
      playerId,
      extraData,
      approvedProposalId,
    )
  },

  fireEmployee: (businessId, employeeId, approvedProposalId) => {
    handleFireEmployee(get(), set, businessId, employeeId, approvedProposalId)
  },

  hireEmployee: (businessId, candidate) => {
    handleHireEmployee(get(), set, businessId, candidate)
  },

  hireFamilyMember: (businessId, familyMemberId, role) => {
    handleHireFamilyMember(get(), set, businessId, familyMemberId, role)
  },

  joinBusinessAsEmployee: (businessId, role, salary) => {
    handleJoinBusinessAsEmployee(get(), set, businessId, role, salary)
  },

  leaveBusinessJob: (businessId) => {
    handleLeaveBusinessJob(get(), set, businessId)
  },

  setPlayerEmploymentSalary: (businessId, salary, approvedProposalId) => {
    handleSetPlayerEmploymentSalary(get(), set, businessId, salary, approvedProposalId)
  },

  studyEmployee: (businessId, employeeId, precision) =>
    handleStudyEmployee(get(), set, businessId, employeeId, precision),

  updateEmployeeInBusiness: (businessId, employeeId, updates, approvedProposalId) => {
    handleUpdateEmployeeInBusiness(get(), set, businessId, employeeId, updates, approvedProposalId)
  },
})
