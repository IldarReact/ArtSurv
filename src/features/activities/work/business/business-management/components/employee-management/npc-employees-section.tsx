'use client'

import { Users, Trash2, Search } from 'lucide-react'
import React, { useState } from 'react'

import { getRoleConfig } from '@/core/lib/business'
import { getEmployeeStudyEnergyCost } from '@/core/lib/business/employee-study'
import type {
  Business,
  Employee,
  EmployeeAssessment,
  Player,
  Country,
  StudyPrecision,
} from '@/core/types'
import { EmployeeCard } from '@/shared/components/business/employee-card'
import { Slider } from '@/shared/components/slider'

import { ROLE_ICONS, ROLE_LABELS } from '../../constants'

interface NpcEmployeesSectionProps {
  business: Business
  calculateEmployeeSalary: (employee: Employee, country: Country) => number
  canStudyEmployees: boolean
  country: Country
  handleDemoteEmployee: (id: string, name: string, salary: number, stars: number) => void
  handleFireEmployee: (id: string, name: string) => void
  handlePromoteEmployee: (
    id: string,
    name: string,
    salary: number,
    stars: number,
    experience: number,
  ) => void
  player: Player
  managementSkillLevel: number
  studyEmployee: (
    businessId: string,
    employeeId: string,
    precision: StudyPrecision,
  ) => EmployeeAssessment | null
}

function PlayerEmployeeItem({
  calculateEmployeeSalary,
  country,
  employee,
}: {
  calculateEmployeeSalary: (employee: Employee, country: Country) => number
  country: Country
  employee: Employee
}) {
  const cfg = getRoleConfig(employee.role)
  const indexedSalary = calculateEmployeeSalary(employee, country)
  return (
    <EmployeeCard
      experience={employee.experience}
      id={employee.id}
      impact={cfg?.staffImpact ? cfg.staffImpact(employee.stars) : undefined}
      isMe={true}
      isPlayer={true}
      key={employee.id}
      name={employee.name}
      productivity={employee.productivity}
      role={employee.role}
      roleIcon={ROLE_ICONS[employee.role]}
      roleLabel={ROLE_LABELS[employee.role]}
      salary={indexedSalary}
      salaryLabel="/кв"
      stars={employee.stars}
    />
  )
}

function NpcEmployeeItem({
  businessId,
  calculateEmployeeSalary,
  canStudyEmployees,
  country,
  employee,
  handleDemoteEmployee,
  handleFireEmployee,
  handlePromoteEmployee,
  managementSkillLevel,
  studyEmployee,
}: {
  businessId: string
  canStudyEmployees: boolean
  calculateEmployeeSalary: (employee: Employee, country: Country) => number
  country: Country
  employee: Employee
  managementSkillLevel: number
  handleDemoteEmployee: (id: string, name: string, salary: number, stars: number) => void
  handleFireEmployee: (id: string, name: string) => void
  handlePromoteEmployee: (
    id: string,
    name: string,
    salary: number,
    stars: number,
    experience: number,
  ) => void
  studyEmployee: (
    businessId: string,
    employeeId: string,
    precision: StudyPrecision,
  ) => EmployeeAssessment | null
}) {
  const isNpcPlayer = employee.id.startsWith('player_')
  const indexedSalary = calculateEmployeeSalary(employee, country)
  const [isStudyOpen, setIsStudyOpen] = useState(false)
  const [precisionIndex, setPrecisionIndex] = useState(1)
  const studyReport = employee.assessment
  const precisionOptions: StudyPrecision[] = ['low', 'medium', 'high']
  const selectedPrecision = precisionOptions[precisionIndex] ?? 'medium'
  const precisionLabels: Record<StudyPrecision, string> = {
    high: 'Высокая',
    low: 'Низкая',
    medium: 'Средняя',
  }
  const energyCosts: Record<StudyPrecision, number> = {
    high: getEmployeeStudyEnergyCost('high', managementSkillLevel),
    low: getEmployeeStudyEnergyCost('low', managementSkillLevel),
    medium: getEmployeeStudyEnergyCost('medium', managementSkillLevel),
  }

  return (
    <div className="space-y-3">
      <EmployeeCard
        actionIcon={<Trash2 className="w-3 h-3 mr-1" />}
        actionLabel="Уволить"
        actionVariant="destructive"
        id={employee.id}
        isMe={false}
        isPlayer={isNpcPlayer}
        name={employee.name}
        onAction={() => {
          handleFireEmployee(employee.id, employee.name)
        }}
        onSecondaryAction={
          canStudyEmployees
            ? () => {
                setIsStudyOpen((open) => !open)
              }
            : undefined
        }
        role={employee.role}
        roleIcon={ROLE_ICONS[employee.role]}
        roleLabel={ROLE_LABELS[employee.role]}
        salary={indexedSalary}
        salaryLabel="/кв"
        stars={employee.assessment?.estimatedStars}
        starsAreApproximate={employee.assessment !== undefined}
        secondaryActionIcon={canStudyEmployees ? <Search className="w-3 h-3 mr-1" /> : undefined}
        secondaryActionLabel={canStudyEmployees ? 'Изучить' : undefined}
      />

      {canStudyEmployees && isStudyOpen && (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-3">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span>Точность: {precisionLabels[selectedPrecision].toLowerCase()}</span>
            <span>Стоимость: {energyCosts[selectedPrecision]} энергии</span>
          </div>
          <Slider
            aria-label="Точность изучения"
            max={2}
            min={0}
            onValueChange={(values) => {
              setPrecisionIndex(values[0] ?? 1)
            }}
            step={1}
            value={[precisionIndex]}
          />
          <div className="flex justify-between text-xs text-white/50">
            <span>Экономно</span>
            <span>Точнее</span>
          </div>
          <button
            className="rounded-lg bg-blue-500/20 px-4 py-2 text-sm font-semibold text-blue-200 hover:bg-blue-500/30"
            onClick={() => {
              studyEmployee(businessId, employee.id, selectedPrecision)
            }}
            type="button"
          >
            Изучить за {energyCosts[selectedPrecision]} энергии
          </button>

          {studyReport && (
            <div className="border-t border-white/10 pt-3 text-sm text-white/80">
              <p>
                Оценка навыка: {'★'.repeat(studyReport.estimatedStars)}
                {'☆'.repeat(5 - studyReport.estimatedStars)}
              </p>
              <p>Оценка эффективности: около {studyReport.estimatedEfficiency}%</p>
              <p className="text-xs text-white/50">
                Оценка управляющего {studyReport.observerSkillLevel}★, точность:{' '}
                {precisionLabels[studyReport.confidence].toLowerCase()}. Это приблизительные данные.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-xs hover:bg-white/10"
                  onClick={() => {
                    handlePromoteEmployee(
                      employee.id,
                      employee.name,
                      employee.salary,
                      studyReport.estimatedStars,
                      employee.experience,
                    )
                  }}
                  type="button"
                >
                  Повысить по оценке
                </button>
                <button
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-xs hover:bg-white/10"
                  onClick={() => {
                    handleDemoteEmployee(
                      employee.id,
                      employee.name,
                      employee.salary,
                      studyReport.estimatedStars,
                    )
                  }}
                  type="button"
                >
                  Понизить по оценке
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function NpcEmployeesSection({
  business,
  calculateEmployeeSalary,
  canStudyEmployees,
  country,
  handleDemoteEmployee,
  handleFireEmployee,
  handlePromoteEmployee,
  managementSkillLevel,
  player,
  studyEmployee,
}: NpcEmployeesSectionProps) {
  if (business.employees.length === 0) return null

  const playerEmployee = business.employees.find((e) => e.id === `player_${player.id}`)
  const otherEmployees = business.employees.filter((e) => e.id !== `player_${player.id}`)

  return (
    <div>
      <h4 className="text-sm font-semibold text-blue-400 mb-4 uppercase tracking-wider flex items-center gap-2">
        <Users className="w-4 h-4" />
        Нанятый персонал
      </h4>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {playerEmployee && (
          <PlayerEmployeeItem
            calculateEmployeeSalary={calculateEmployeeSalary}
            country={country}
            employee={playerEmployee}
          />
        )}
        {otherEmployees.map((employee) => (
          <NpcEmployeeItem
            businessId={business.id}
            canStudyEmployees={canStudyEmployees}
            calculateEmployeeSalary={calculateEmployeeSalary}
            country={country}
            employee={employee}
            handleDemoteEmployee={handleDemoteEmployee}
            handleFireEmployee={handleFireEmployee}
            handlePromoteEmployee={handlePromoteEmployee}
            key={employee.id}
            managementSkillLevel={managementSkillLevel}
            studyEmployee={studyEmployee}
          />
        ))}
      </div>
    </div>
  )
}
