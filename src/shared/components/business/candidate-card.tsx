import { CheckCircle, UserPlus } from 'lucide-react'
import React from 'react'

import { useInflatedPrice } from '@/core/hooks'
import { getRoleConfig } from '@/core/lib/business'
import { estimateEmployeeDetails, toEmployeeAssessment } from '@/core/lib/business/employee-study'
import { useGameStore } from '@/core/model/store'
import type { EmployeeAssessment, EmployeeCandidate } from '@/core/types'
import { EmployeeCard } from '@/shared/components/business/employee-card'
import { ROLE_LABELS, ROLE_ICONS } from '@/shared/constants/business'

interface CandidateCardProps {
  actionIcon?: React.ReactNode
  actionLabel?: string
  actionVariant?: 'default' | 'outline' | 'destructive' | 'secondary' | 'ghost'
  canAfford?: boolean
  candidate: EmployeeCandidate
  className?: string
  isMe?: boolean
  isSelected?: boolean
  onClick?: (assessment?: EmployeeAssessment) => void
}

export function CandidateCard({
  actionIcon,
  actionLabel,
  actionVariant,
  canAfford = true,
  candidate,
  className,
  isMe = false,
  isSelected = false,
  onClick,
}: CandidateCardProps) {
  const managementSkillLevel = useGameStore(
    (state) =>
      state.player?.personal.skills.find((skill) => skill.name === 'Менеджмент')?.level ?? 1,
  )
  const assessment = React.useMemo(
    () => toEmployeeAssessment(estimateEmployeeDetails(candidate, managementSkillLevel, 'medium')),
    [candidate, managementSkillLevel],
  )
  const salaryObject = React.useMemo(
    () => ({ salary: candidate.requestedSalary }),
    [candidate.requestedSalary],
  )
  const displaySalary = useInflatedPrice(salaryObject)

  const isPlayer = candidate.id.startsWith('player_')

  const roleCfg = getRoleConfig(candidate.role)
  const isMeAndIncompatible = isMe && candidate.meetsRequirements === false
  const displayedAssessment = candidate.assessment ?? assessment
  const displayedStars = isMe ? candidate.stars : displayedAssessment.estimatedStars
  const displayedEfficiency = isMe
    ? candidate.skills.efficiency
    : displayedAssessment.estimatedEfficiency

  return (
    <EmployeeCard
      actionIcon={
        isMeAndIncompatible
          ? null
          : (actionIcon ??
            (isSelected ? (
              <CheckCircle className="w-3 h-3 mr-1" />
            ) : (
              <UserPlus className="w-3 h-3 mr-1" />
            )))
      }
      actionLabel={
        isMeAndIncompatible
          ? `Нужен уровень ${String(roleCfg?.minSkillLevel)} ${String(roleCfg?.skillGrowth?.name)}`
          : (actionLabel ?? (isSelected ? 'Выбрано' : 'Выбрать'))
      }
      actionVariant={
        isMeAndIncompatible ? 'ghost' : (actionVariant ?? (isSelected ? 'secondary' : 'default'))
      }
      avatar={candidate.avatar}
      canAfford={canAfford && !isMeAndIncompatible}
      className={`${!canAfford || isMeAndIncompatible ? 'opacity-60' : ''} ${className ?? ''}`}
      experience={candidate.experience}
      id={candidate.id}
      impact={(() => {
        const cfg = getRoleConfig(candidate.role)
        return cfg?.staffImpact ? cfg.staffImpact(displayedStars) : undefined
      })()}
      isMe={isMe}
      isPlayer={isPlayer}
      isSelected={isSelected}
      name={candidate.name}
      onAction={
        isMeAndIncompatible
          ? undefined
          : () => {
              onClick?.(isMe ? undefined : displayedAssessment)
            }
      }
      role={candidate.role}
      roleIcon={ROLE_ICONS[candidate.role]}
      roleLabel={ROLE_LABELS[candidate.role]}
      salary={displaySalary}
      skills={{ efficiency: displayedEfficiency }}
      stars={displayedStars}
      starsAreApproximate={!isMe}
    />
  )
}
