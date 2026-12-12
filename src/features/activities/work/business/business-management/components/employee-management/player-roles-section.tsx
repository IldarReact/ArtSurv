'use client'

import { UserPlus, Trash2 } from 'lucide-react'
import React, { useEffect, useState } from 'react'

import { getRoleConfig } from '@/core/lib/business'
import type { EmployeeRoleConfig } from '@/core/lib/business/employee-roles.config'
import {
  getPlayerWorkIntensityModifiers,
  getSingleRoleImpact,
} from '@/core/lib/business/player-roles'
import type { EmployeeRole, Business, Player } from '@/core/types'
import type { PlayerWorkIntensity } from '@/core/types/business.types'
import type { Skill } from '@/core/types/skill.types'
import { EmployeeCard } from '@/shared/components/business/employee-card'
import { Slider } from '@/shared/components/slider'

import { ROLE_ICONS, ROLE_LABELS } from '../../constants'

interface PlayerRolesSectionProps {
  activePlayerRoles: EmployeeRole[]
  business: Business
  handleUnassignRole: (role: EmployeeRole) => void
  player: Player
  playerSkills: Skill[]
  setPlayerEmploymentSalary: (businessId: string, value: number) => void
  setPlayerWorkIntensity: (businessId: string, intensity: PlayerWorkIntensity) => void
  workIntensity: PlayerWorkIntensity
}

function getPlayerSkillInfo(playerSkills: Skill[], roleCfg: EmployeeRoleConfig | null | undefined) {
  const skillName = roleCfg?.skillGrowth?.name
  const playerSkill = skillName ? playerSkills.find((s) => s.name === skillName) : null

  const skillEntries: [string, number][] = playerSkills.map((s) => [s.id, s.level * 20])
  const skills: Record<string, number> = Object.fromEntries([['efficiency', 100], ...skillEntries])

  const skillGrowth = roleCfg?.skillGrowth
    ? {
        name: roleCfg.skillGrowth.name,
        progress: playerSkill?.progress ?? 0,
        progressPerQuarter: roleCfg.skillGrowth.progressPerQuarter,
      }
    : undefined

  return { playerSkill, skillGrowth, skills }
}

function PlayerRoleItem({
  business,
  handleUnassignRole,
  player,
  playerSkills,
  role,
  setPlayerEmploymentSalary,
  workIntensity,
}: {
  role: EmployeeRole
} & Omit<PlayerRolesSectionProps, 'activePlayerRoles' | 'setPlayerWorkIntensity'>) {
  const isEmployed = business.playerEmployment?.role === role
  const roleCfg = getRoleConfig(role)

  const { playerSkill, skillGrowth, skills } = getPlayerSkillInfo(playerSkills, roleCfg)

  const costs = roleCfg?.playerEffects
    ? {
        energy: Math.round(
          Math.abs(roleCfg.playerEffects.energy ?? 0) *
            getPlayerWorkIntensityModifiers(workIntensity).energyMultiplier,
        ),
        sanity: Math.round(
          Math.abs(roleCfg.playerEffects.sanity ?? 0) *
            getPlayerWorkIntensityModifiers(workIntensity).energyMultiplier,
        ),
      }
    : undefined

  const stars = playerSkill?.level ?? 0

  return (
    <EmployeeCard
      actionIcon={<Trash2 className="w-3 h-3 mr-1" />}
      actionLabel="Покинуть роль"
      actionVariant="destructive"
      className="bg-linear-to-br from-purple-500/10 to-blue-500/10 border-purple-500/30 shadow-lg"
      costs={costs}
      id={`player_${player.id}_${role}`}
      impact={getSingleRoleImpact(role, playerSkills, workIntensity)}
      isMe={true}
      isPlayer={true}
      key={`player-role-${role}`}
      name={player.name}
      onAction={() => {
        handleUnassignRole(role)
      }}
      onSalaryChange={
        isEmployed
          ? (value: number) => {
              setPlayerEmploymentSalary(business.id, value)
            }
          : undefined
      }
      role={role}
      roleIcon={ROLE_ICONS[role]}
      roleLabel={ROLE_LABELS[role]}
      salary={isEmployed ? (business.playerEmployment?.salary ?? 0) : 0}
      salaryLabel="/кв"
      skillGrowth={skillGrowth}
      skills={skills}
      stars={stars}
    />
  )
}

export function PlayerRolesSection({
  activePlayerRoles,
  business,
  handleUnassignRole,
  player,
  playerSkills,
  setPlayerEmploymentSalary,
  setPlayerWorkIntensity,
  workIntensity,
}: PlayerRolesSectionProps) {
  const intensities: PlayerWorkIntensity[] = ['light', 'balanced', 'hard']
  const intensityLabels: Record<PlayerWorkIntensity, string> = {
    balanced: 'Средне',
    hard: 'Интенсивно',
    light: 'Легко',
  }
  const [selectedIntensity, setSelectedIntensity] = useState(workIntensity)
  const selectedIndex = Math.max(0, intensities.indexOf(selectedIntensity))

  useEffect(() => {
    setSelectedIntensity(workIntensity)
  }, [workIntensity])

  if (activePlayerRoles.length === 0) return null

  return (
    <div>
      <h4 className="text-sm font-semibold text-purple-400 mb-4 uppercase tracking-wider flex items-center gap-2">
        <UserPlus className="w-4 h-4" />
        Ваше участие в бизнесе
      </h4>
      <div className="mb-5 rounded-xl border border-white/10 bg-white/5 p-4">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span>Интенсивность вашей работы</span>
          <span className="font-semibold text-purple-200">
            {intensityLabels[selectedIntensity]}
          </span>
        </div>
        <Slider
          aria-label="Интенсивность работы в бизнесе"
          max={2}
          min={0}
          onValueChange={(values) => {
            const nextIntensity = intensities[values[0] ?? 1] ?? 'balanced'
            setSelectedIntensity(nextIntensity)
          }}
          onValueCommit={(values) => {
            const nextIntensity = intensities[values[0] ?? 1] ?? 'balanced'
            setPlayerWorkIntensity(business.id, nextIntensity)
          }}
          step={1}
          value={[selectedIndex]}
        />
        <div className="mt-2 flex justify-between text-xs text-white/50">
          <span>Меньше энергии</span>
          <span>Больше результат</span>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {activePlayerRoles.map((role) => (
          <PlayerRoleItem
            business={business}
            handleUnassignRole={handleUnassignRole}
            key={`player-role-${role}`}
            player={player}
            playerSkills={playerSkills}
            role={role}
            setPlayerEmploymentSalary={setPlayerEmploymentSalary}
            workIntensity={workIntensity}
          />
        ))}
      </div>
    </div>
  )
}
