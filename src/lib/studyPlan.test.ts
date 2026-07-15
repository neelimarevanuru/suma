import { describe, expect, it } from 'vitest'
import { generateStudyPlan } from './studyPlan'

describe('generateStudyPlan', () => {
  it('creates a schedule that respects daily limits and buffers', () => {
    const subjects = [
      {
        id: '1',
        name: 'Mathematics',
        examDate: '2026-08-20',
        difficulty: 'Hard' as const,
        confidence: 2,
        estimatedChapters: 8,
        estimatedRevisionHours: 10,
      },
      {
        id: '2',
        name: 'History',
        examDate: '2026-08-14',
        difficulty: 'Medium' as const,
        confidence: 4,
        estimatedChapters: 5,
        estimatedRevisionHours: 6,
      },
    ]

    const plan = generateStudyPlan({
      subjects,
      dailyStudyHours: 3,
      studyDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      preferredTime: 'Morning',
      studentName: 'Ava',
    })

    expect(plan.tasks.length).toBeGreaterThan(0)
    expect(plan.tasks.every((task) => task.duration === 1)).toBe(true)
    expect(plan.tasks.some((task) => task.type === 'Mock Test')).toBe(true)
    expect(plan.tasks.some((task) => task.type === 'Final Revision')).toBe(true)

    const dayHours = new Map<string, number>()
    plan.tasks.forEach((task) => {
      dayHours.set(task.day, (dayHours.get(task.day) ?? 0) + task.duration)
    })

    for (const [day, hours] of dayHours.entries()) {
      expect(hours).toBeLessThanOrEqual(3)
      expect(day).not.toContain('buffer')
    }
  })
})
