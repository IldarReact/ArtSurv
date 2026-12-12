export {
  calculatePlayerRoleEffects,
  getPlayerRoleBusinessImpact,
  getSingleRoleImpact,
  getPlayerRoleSkillGrowth,
  getPlayerWorkIntensityModifiers,
} from './roles/role-effects'
export {
  getEffectiveMaxEmployees,
  getTotalEmployeesCount,
  getPlayerActiveRoles,
  isRoleFilled,
  playerHasRole,
} from './roles/role-utils'
export {
  canPlayerTakeRole,
  checkMinimumStaffing,
  getAutoAssignedManagerialRoles,
  updateAutoAssignedRoles,
} from './roles/staffing-logic'
