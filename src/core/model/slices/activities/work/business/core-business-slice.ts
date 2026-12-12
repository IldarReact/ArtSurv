import type { GameStateCreator } from '../../../types'
import type { BusinessSlice } from '../../../types/business.types'
import { handleOpenBusiness, handleOpenBranch } from './core-business/creation-logic'
import {
  handleCloseBusiness,
  handleFreezeBusiness,
  handleUnfreezeBusiness,
  handleDepositToBusinessWallet,
} from './core-business/lifecycle-logic'

export const createCoreBusinessSlice: GameStateCreator<Partial<BusinessSlice>> = (set, get) => ({
  closeBusiness: (businessId, approvedProposalId) => {
    handleCloseBusiness(get, set, businessId, approvedProposalId)
  },

  depositToBusinessWallet: (businessId: string, amount: number) => {
    handleDepositToBusinessWallet(get, set, businessId, amount)
  },

  freezeBusiness: (businessId, approvedProposalId) => {
    handleFreezeBusiness(get, set, businessId, approvedProposalId)
  },

  openBranch: (sourceBusinessId, approvedProposalId) => {
    handleOpenBranch(get, set, sourceBusinessId, approvedProposalId)
  },

  openBusiness: (business, upfrontCost) => {
    handleOpenBusiness(get, set, business, upfrontCost)
  },

  unfreezeBusiness: (businessId, approvedProposalId) => {
    handleUnfreezeBusiness(get, set, businessId, approvedProposalId)
  },
})
