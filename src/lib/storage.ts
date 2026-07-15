import type { PlannerSettings, SubjectFormValues } from '../types'
import type { StudyPlan } from './studyPlan'

const STUDENT_KEY = 'examplanner-student-profile'
const SUBJECTS_KEY = 'examplanner-subjects'
const PLAN_KEY = 'examplanner-plan'
const SETTINGS_KEY = 'examplanner-settings'
const TASKS_KEY = 'examplanner-completed-tasks'

export function saveStudentProfile(studentName: string) {
  localStorage.setItem(STUDENT_KEY, JSON.stringify(studentName))
}

export function loadStudentProfile() {
  const value = localStorage.getItem(STUDENT_KEY)
  return value ? JSON.parse(value) : ''
}

export function saveSubjects(subjects: SubjectFormValues[]) {
  localStorage.setItem(SUBJECTS_KEY, JSON.stringify(subjects))
}

export function loadSubjects() {
  const value = localStorage.getItem(SUBJECTS_KEY)
  return value ? (JSON.parse(value) as SubjectFormValues[]) : []
}

export function savePlan(plan: StudyPlan) {
  localStorage.setItem(PLAN_KEY, JSON.stringify(plan))
}

export function loadPlan() {
  const value = localStorage.getItem(PLAN_KEY)
  return value ? (JSON.parse(value) as StudyPlan) : null
}

export function saveSettings(settings: PlannerSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

export function loadSettings(): PlannerSettings {
  const value = localStorage.getItem(SETTINGS_KEY)
  return value
    ? (JSON.parse(value) as PlannerSettings)
    : { theme: 'light', notificationsEnabled: true, calendarSyncEnabled: false }
}

export function saveCompletedTasks(taskIds: string[]) {
  localStorage.setItem(TASKS_KEY, JSON.stringify(taskIds))
}

export function loadCompletedTasks() {
  const value = localStorage.getItem(TASKS_KEY)
  return value ? (JSON.parse(value) as string[]) : []
}
