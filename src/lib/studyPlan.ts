import { addDays, format, parseISO } from 'date-fns'

export type Difficulty = 'Easy' | 'Medium' | 'Hard'
export type PreferredTime = 'Morning' | 'Afternoon' | 'Evening'
export type StudyDay = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'

export interface SubjectInput {
  id: string
  name: string
  examDate: string
  difficulty: Difficulty
  confidence: number
  estimatedChapters: number
  estimatedRevisionHours: number
}

export interface StudyPlanInput {
  subjects: SubjectInput[]
  dailyStudyHours: number
  studyDays: StudyDay[]
  preferredTime: PreferredTime
  studentName: string
}

export interface StudyTask {
  id: string
  subject: string
  day: string
  date: string
  type: 'Revision' | 'Practice Questions' | 'Mock Test' | 'Final Revision'
  duration: number
  completed: boolean
  status: 'Pending' | 'Completed' | 'Skipped'
  notes: string
}

export interface StudyPlan {
  studentName: string
  generatedAt: string
  dailyStudyHours: number
  preferredTime: PreferredTime
  tasks: StudyTask[]
  bufferDates: string[]
}

const difficultyWeight: Record<Difficulty, number> = {
  Easy: 1,
  Medium: 2,
  Hard: 3,
}

const confidenceWeight = (confidence: number) => Math.max(1, 6 - confidence)

export function generateStudyPlan(input: StudyPlanInput): StudyPlan {
  const sortedSubjects = [...input.subjects].sort((a, b) => {
    const aDate = parseISO(a.examDate)
    const bDate = parseISO(b.examDate)
    const aDays = differenceInDays(new Date(), aDate)
    const bDays = differenceInDays(new Date(), bDate)
    const aScore = difficultyWeight[a.difficulty] + confidenceWeight(a.confidence) + Math.max(0, 30 - aDays)
    const bScore = difficultyWeight[b.difficulty] + confidenceWeight(b.confidence) + Math.max(0, 30 - bDays)
    return bScore - aScore
  })

  const tasks: StudyTask[] = []
  const startDate = new Date()
  const planDays = 35
  const dayLookup = new Map<string, number>()
  const weekdayLookup = new Map<string, number>()
  const reservedDates = new Set<string>()

  input.subjects.forEach((subject) => {
    const examDate = parseISO(subject.examDate)
    reservedDates.add(format(addDays(examDate, -1), 'yyyy-MM-dd'))
  })

  sortedSubjects.forEach((subject) => {
    const sessionCount = Math.max(2, Math.ceil(subject.estimatedRevisionHours / 2))
    const subjectTasks = [] as StudyTask[]

    for (let index = 0; index < sessionCount; index += 1) {
      const taskType = index === sessionCount - 1 ? 'Final Revision' : index % 2 === 0 ? 'Revision' : 'Practice Questions'
      const assignedDay = findNextStudyDay(startDate, planDays, input.studyDays, dayLookup, weekdayLookup, input.dailyStudyHours, reservedDates)
      const taskDate = addDays(startDate, assignedDay)
      const dayKey = format(taskDate, 'yyyy-MM-dd')
      const weekdayKey = format(taskDate, 'EEEE')
      const currentHours = dayLookup.get(dayKey) ?? 0
      const currentWeekdayHours = weekdayLookup.get(weekdayKey) ?? 0
      if (assignedDay < 0 || reservedDates.has(dayKey) || currentHours + 1 > input.dailyStudyHours || currentWeekdayHours + 1 > input.dailyStudyHours) {
        continue
      }
      dayLookup.set(dayKey, currentHours + 1)
      weekdayLookup.set(weekdayKey, currentWeekdayHours + 1)
      subjectTasks.push({
        id: `${subject.id}-${index}`,
        subject: subject.name,
        day: format(taskDate, 'EEEE'),
        date: dayKey,
        type: taskType,
        duration: 1,
        completed: false,
        status: 'Pending',
        notes: `${subject.name} focus session`,
      })
    }

    const mockTestDayOffset = findNextStudyDay(startDate, planDays, input.studyDays, dayLookup, weekdayLookup, input.dailyStudyHours, reservedDates)
    const mockTestDate = addDays(startDate, mockTestDayOffset)
    const mockTestKey = format(mockTestDate, 'yyyy-MM-dd')
    const mockTestWeekday = format(mockTestDate, 'EEEE')
    const mockTestCurrentHours = dayLookup.get(mockTestKey) ?? 0
    const mockTestCurrentWeekdayHours = weekdayLookup.get(mockTestWeekday) ?? 0
    const mockTest = {
      id: `${subject.id}-mock`,
      subject: subject.name,
      day: format(mockTestDate, 'EEEE'),
      date: mockTestKey,
      type: 'Mock Test' as const,
      duration: 1,
      completed: false,
      status: 'Pending' as const,
      notes: `Mock test for ${subject.name}`,
    }
    if (mockTestDayOffset >= 0 && !reservedDates.has(mockTestKey) && mockTestCurrentHours + 1 <= input.dailyStudyHours && mockTestCurrentWeekdayHours + 1 <= input.dailyStudyHours) {
      dayLookup.set(mockTestKey, mockTestCurrentHours + 1)
      weekdayLookup.set(mockTestWeekday, mockTestCurrentWeekdayHours + 1)
      tasks.push(...subjectTasks, mockTest)
    } else {
      tasks.push(...subjectTasks)
    }
  })

  return {
    studentName: input.studentName,
    generatedAt: format(new Date(), 'yyyy-MM-dd'),
    dailyStudyHours: input.dailyStudyHours,
    preferredTime: input.preferredTime,
    tasks: tasks.sort((a, b) => a.date.localeCompare(b.date)),
    bufferDates: Array.from(reservedDates),
  }
}

function differenceInDays(start: Date, end: Date) {
  const ms = end.getTime() - start.getTime()
  return Math.round(ms / (1000 * 60 * 60 * 24))
}

function findNextStudyDay(
  startDate: Date,
  planDays: number,
  studyDays: StudyDay[],
  dayLookup: Map<string, number>,
  weekdayLookup: Map<string, number>,
  dailyStudyHours: number,
  reservedDates: Set<string>
) {
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  for (let offset = 0; offset < planDays; offset += 1) {
    const candidate = addDays(startDate, offset)
    const dayName = dayNames[candidate.getDay()]
    if (!studyDays.includes(dayName as StudyDay)) {
      continue
    }
    const key = format(candidate, 'yyyy-MM-dd')
    const weekdayKey = format(candidate, 'EEEE')
    const currentHours = dayLookup.get(key) ?? 0
    const currentWeekdayHours = weekdayLookup.get(weekdayKey) ?? 0
    if (!reservedDates.has(key) && currentHours < dailyStudyHours && currentWeekdayHours < dailyStudyHours) {
      return offset
    }
  }
  return -1
}
