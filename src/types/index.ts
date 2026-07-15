export interface SubjectFormValues {
  id?: string
  name: string
  examDate: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  confidence: number
  estimatedChapters: number
  estimatedRevisionHours: number
}

export interface PlannerSettings {
  theme: 'light' | 'dark'
  notificationsEnabled: boolean
  calendarSyncEnabled: boolean
}
