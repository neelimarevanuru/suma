import { useEffect, useMemo, useState } from 'react'
import { useForm, type SubmitHandler } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CalendarDays, CheckCircle2, Clock3, Sparkles, TrendingUp, Plus, Trash2, MoonStar, SunMedium, Download, RotateCcw } from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LineChart, Line } from 'recharts'
import { format, isToday, parseISO } from 'date-fns'
import { Layout } from './components/Layout'
import { generateStudyPlan, type StudyPlan, type SubjectInput, type PreferredTime, type StudyDay } from './lib/studyPlan'
import { loadCompletedTasks, loadPlan, loadSettings, loadStudentProfile, loadSubjects, saveCompletedTasks, savePlan, saveSettings, saveStudentProfile, saveSubjects } from './lib/storage'
import { loadPlannerData, savePlannerData } from './lib/api'
import type { PlannerSettings, SubjectFormValues } from './types'

const subjectSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Subject name is required'),
  examDate: z.string().min(1, 'Exam date is required'),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  confidence: z.number().int().min(1).max(5),
  estimatedChapters: z.number().int().min(1),
  estimatedRevisionHours: z.number().int().min(1),
})

const formSchema = z.object({
  studentName: z.string().min(1, 'Student name is required'),
  dailyStudyHours: z.number().int().min(1).max(8),
  preferredTime: z.enum(['Morning', 'Afternoon', 'Evening']),
  studyDays: z.array(z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])).min(1),
  subjects: z.array(subjectSchema).min(1),
})

type FormValues = z.infer<typeof formSchema>

const weekDays: StudyDay[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const difficultyColors = { Easy: '#4f46e5', Medium: '#2563eb', Hard: '#7c3aed' }

function App() {
  const [page, setPage] = useState<'landing' | 'planner' | 'dashboard' | 'calendar' | 'progress' | 'settings'>('landing')
  const [settings, setSettings] = useState<PlannerSettings>(loadSettings())
  const [plan, setPlan] = useState<StudyPlan | null>(loadPlan())
  const [completedTaskIds, setCompletedTaskIds] = useState<string[]>(loadCompletedTasks())
  const [message, setMessage] = useState('')

  const { register, handleSubmit, setValue, watch, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      studentName: loadStudentProfile(),
      dailyStudyHours: 3,
      preferredTime: 'Morning' as PreferredTime,
      studyDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      subjects: loadSubjects().length > 0 ? loadSubjects() : [{ id: crypto.randomUUID(), name: '', examDate: '', difficulty: 'Medium', confidence: 3, estimatedChapters: 5, estimatedRevisionHours: 4 }],
    },
  })

  const watchedSubjects = watch('subjects')
  const watchedStudyDays = watch('studyDays')

  useEffect(() => {
    const restoreFromStorage = async () => {
      const savedSubjects = loadSubjects()
      const savedStudent = loadStudentProfile()
      document.documentElement.classList.toggle('dark', settings.theme === 'dark')
      if (savedSubjects.length) {
        setValue('subjects', savedSubjects as FormValues['subjects'])
      }
      if (savedStudent) {
        setValue('studentName', savedStudent)
      }

      if (savedStudent) {
        const remoteData = await loadPlannerData(savedStudent)
        if (remoteData?.plan) {
          setPlan(remoteData.plan)
          savePlan(remoteData.plan)
        }
        if (remoteData?.subjects) {
          setValue('subjects', remoteData.subjects)
          saveSubjects(remoteData.subjects)
        }
        if (remoteData?.completedTasks) {
          setCompletedTaskIds(remoteData.completedTasks)
          saveCompletedTasks(remoteData.completedTasks)
        }
      }
    }

    void restoreFromStorage()
  }, [setValue, settings.theme])

  const dashboardStats = useMemo(() => {
    if (!plan) return null
    const completed = plan.tasks.filter((task) => completedTaskIds.includes(task.id)).length
    const pending = plan.tasks.filter((task) => !completedTaskIds.includes(task.id)).length
    const completion = plan.tasks.length ? Math.round((completed / plan.tasks.length) * 100) : 0
    const upcomingExams = loadSubjects().slice(0, 3)
    const hoursBySubject = plan.tasks.reduce<Record<string, number>>((acc, task) => {
      acc[task.subject] = (acc[task.subject] ?? 0) + task.duration
      return acc
    }, {})
    const chartData = Object.entries(hoursBySubject).map(([name, hours]) => ({ name, hours }))
    const weeklyProgress = Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setDate(date.getDate() - (6 - index))
      const key = format(date, 'yyyy-MM-dd')
      const done = plan.tasks.filter((task) => task.date === key && completedTaskIds.includes(task.id)).length
      return { day: format(date, 'EEE'), value: done }
    })
    return { completed, pending, completion, upcomingExams, chartData, weeklyProgress }
  }, [completedTaskIds, plan])

  const onSubmit: SubmitHandler<FormValues> = async (data) => {
    const planSubjects: SubjectInput[] = data.subjects.map((subject) => ({
      id: subject.id ?? crypto.randomUUID(),
      name: subject.name,
      examDate: subject.examDate,
      difficulty: subject.difficulty,
      confidence: Number(subject.confidence),
      estimatedChapters: Number(subject.estimatedChapters),
      estimatedRevisionHours: Number(subject.estimatedRevisionHours),
    }))
    const generatedPlan = generateStudyPlan({
      studentName: data.studentName,
      dailyStudyHours: data.dailyStudyHours,
      preferredTime: data.preferredTime,
      studyDays: data.studyDays,
      subjects: planSubjects,
    })
    setPlan(generatedPlan)
    savePlan(generatedPlan)
    saveStudentProfile(data.studentName)
    saveSubjects(data.subjects as SubjectFormValues[])
    saveSettings(settings)
    saveCompletedTasks(completedTaskIds)
    await savePlannerData({
      studentName: data.studentName,
      profile: { studentName: data.studentName, dailyStudyHours: data.dailyStudyHours, preferredTime: data.preferredTime, studyDays: data.studyDays },
      subjects: data.subjects,
      plan: generatedPlan,
      completedTasks: completedTaskIds,
      settings,
    })
    setPage('dashboard')
    setMessage('Study plan generated successfully and saved to MongoDB.')
  }

  const toggleTask = (taskId: string) => {
    const next = completedTaskIds.includes(taskId) ? completedTaskIds.filter((id) => id !== taskId) : [...completedTaskIds, taskId]
    setCompletedTaskIds(next)
    saveCompletedTasks(next)
    setMessage('Progress updated.')
  }

  const addSubject = () => {
    const next = [...(watch('subjects') ?? []), { id: crypto.randomUUID(), name: '', examDate: '', difficulty: 'Medium' as const, confidence: 3, estimatedChapters: 5, estimatedRevisionHours: 4 }]
    setValue('subjects', next)
  }

  const removeSubject = (index: number) => {
    const next = (watch('subjects') ?? []).filter((_, itemIndex) => itemIndex !== index)
    setValue('subjects', next)
  }

  const updateTheme = () => {
    const nextTheme: PlannerSettings['theme'] = settings.theme === 'light' ? 'dark' : 'light'
    const updated: PlannerSettings = { ...settings, theme: nextTheme }
    setSettings(updated)
    saveSettings(updated)
  }

  const resetPlanner = () => {
    setPlan(null)
    setCompletedTaskIds([])
    saveCompletedTasks([])
    localStorage.removeItem('examplanner-plan')
    localStorage.removeItem('examplanner-subjects')
    localStorage.removeItem('examplanner-student-profile')
    reset({ studentName: '', dailyStudyHours: 3, preferredTime: 'Morning', studyDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], subjects: [{ id: crypto.randomUUID(), name: '', examDate: '', difficulty: 'Medium', confidence: 3, estimatedChapters: 5, estimatedRevisionHours: 4 }] })
    setMessage('Planner reset.')
  }

  const exportPlan = () => {
    if (!plan) return
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'exam-planner.json'
    link.click()
    URL.revokeObjectURL(url)
    setMessage('Plan exported successfully.')
  }

  const todayTasks = plan?.tasks.filter((task) => isToday(parseISO(task.date))) ?? []
  const calendarEvents = (plan?.tasks ?? []).map((task) => ({
    ...task,
    color: task.subject === 'Buffer Day' ? '#64748b' : difficultyColors[loadSubjects().find((subject) => subject.name === task.subject)?.difficulty ?? 'Medium'],
    status: completedTaskIds.includes(task.id) ? 'green' : task.subject === 'Buffer Day' ? 'slate' : 'blue',
  }))

  return (
    <Layout activePage={page} onNavigate={(next) => setPage(next)}>
      {page === 'landing' && (
        <section className="space-y-12">
          <div className="grid gap-8 rounded-[32px] border border-slate-200 bg-white p-8 shadow-[0_20px_80px_-30px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[1.1fr_0.9fr] md:p-12">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                <Sparkles className="h-4 w-4" /> Adaptive revision planning
              </div>
              <div className="space-y-4">
                <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">ExamPlanner AI</h1>
                <p className="max-w-xl text-lg text-slate-600 dark:text-slate-300">Generate smart adaptive revision schedules for your exams with a calm, modern workspace that keeps you focused.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => setPage('planner')} className="rounded-full bg-indigo-600 px-5 py-3 font-medium text-white shadow-lg shadow-indigo-600/20">Continue</button>
                <button type="button" onClick={() => setPage('planner')} className="rounded-full bg-slate-900 px-5 py-3 font-medium text-white shadow-sm dark:bg-slate-700">Create Study Plan</button>
                <button type="button" onClick={() => setPage('dashboard')} className="rounded-full border border-slate-300 px-5 py-3 font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200">View Demo</button>
              </div>
            </div>
            <div className="rounded-[28px] bg-gradient-to-br from-indigo-600 via-blue-600 to-sky-500 p-6 text-white shadow-xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.25em] text-indigo-100">Today</p>
                  <h2 className="mt-2 text-2xl font-semibold">Balanced revision rhythm</h2>
                </div>
                <CalendarDays className="h-10 w-10" />
              </div>
              <div className="mt-8 space-y-3 rounded-2xl bg-white/20 p-4 backdrop-blur">
                <div className="flex items-center justify-between text-sm"><span>Next milestone</span><span>Mock test</span></div>
                <div className="flex items-center justify-between text-sm"><span>Focus</span><span>Hard subjects first</span></div>
                <div className="flex items-center justify-between text-sm"><span>Buffer</span><span>1 day reserved</span></div>
              </div>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            {['Smart Planning', 'Adaptive Revision', 'Progress Tracking', 'Calendar View'].map((feature) => (
              <div key={feature} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="font-semibold">{feature}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">An elegant planning assistant for students who want calm, realistic study habits.</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {page === 'planner' && (
        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-indigo-600">Student input</p>
                <h2 className="text-2xl font-semibold">Create your study plan</h2>
              </div>
              <div className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">MVP prototype</div>
            </div>
            <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Student Name
                  <input {...register('studentName')} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none ring-0 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800" />
                  {errors.studentName && <p className="text-sm text-rose-500">{errors.studentName.message}</p>}
                </label>
                <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Available Study Hours / Day
                  <input type="number" min="1" max="8" {...register('dailyStudyHours', { valueAsNumber: true })} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800" />
                </label>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                  Preferred Study Time
                  <select {...register('preferredTime')} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800">
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                    <option value="Evening">Evening</option>
                  </select>
                </label>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Available Study Days</p>
                  <div className="flex flex-wrap gap-2">
                    {weekDays.map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => {
                          const next = watchedStudyDays.includes(day) ? watchedStudyDays.filter((item) => item !== day) : [...watchedStudyDays, day]
                          setValue('studyDays', next as StudyDay[])
                        }}
                        className={`rounded-full px-3 py-2 text-sm ${watchedStudyDays.includes(day) ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
                      >
                        {day.slice(0, 3)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Subjects</h3>
                  <button type="button" onClick={addSubject} className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-2 text-sm font-medium text-white dark:bg-slate-700">
                    <Plus className="h-4 w-4" /> Add Subject
                  </button>
                </div>
                {(watchedSubjects ?? []).map((subject, index) => (
                  <div key={subject.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="font-medium">Subject {index + 1}</p>
                      <button type="button" onClick={() => removeSubject(index)} className="rounded-full p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                        Subject Name
                        <input {...register(`subjects.${index}.name`)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900" />
                      </label>
                      <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                        Exam Date
                        <input type="date" {...register(`subjects.${index}.examDate`)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900" />
                      </label>
                      <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                        Difficulty
                        <select {...register(`subjects.${index}.difficulty`)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900">
                          <option value="Easy">Easy</option>
                          <option value="Medium">Medium</option>
                          <option value="Hard">Hard</option>
                        </select>
                      </label>
                      <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                        Confidence Level
                        <input type="number" min="1" max="5" {...register(`subjects.${index}.confidence`, { valueAsNumber: true })} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900" />
                      </label>
                      <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                        Estimated Chapters
                        <input type="number" min="1" {...register(`subjects.${index}.estimatedChapters`, { valueAsNumber: true })} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900" />
                      </label>
                      <label className="space-y-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                        Estimated Revision Hours
                        <input type="number" min="1" {...register(`subjects.${index}.estimatedRevisionHours`, { valueAsNumber: true })} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900" />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
              <button type="submit" className="w-full rounded-full bg-indigo-600 px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-600/20">Generate Study Plan</button>
            </form>
          </div>

          <div className="rounded-[32px] border border-slate-200 bg-gradient-to-br from-slate-900 to-indigo-900 p-6 text-white shadow-sm">
            <h3 className="text-xl font-semibold">Why the plan works</h3>
            <ul className="mt-6 space-y-4 text-sm text-slate-200">
              <li className="rounded-2xl bg-white/10 p-4"><strong>Priority:</strong> the engine scores each subject by difficulty, confidence, and exam proximity.</li>
              <li className="rounded-2xl bg-white/10 p-4"><strong>Balance:</strong> hard and easy subjects alternate to keep the schedule realistic.</li>
              <li className="rounded-2xl bg-white/10 p-4"><strong>Buffer:</strong> one catch-up day is reserved ahead of each exam.</li>
              <li className="rounded-2xl bg-white/10 p-4"><strong>Daily limit:</strong> no session exceeds your study-hour cap.</li>
            </ul>
          </div>
        </section>
      )}

      {page === 'dashboard' && plan && (
        <section className="space-y-6">
          {message && <div className="rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-200">{message}</div>}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Today\'s Tasks', value: todayTasks.length, icon: Clock3 },
              { label: 'Upcoming Exams', value: dashboardStats?.upcomingExams.length ?? 0, icon: CalendarDays },
              { label: 'Study Hours This Week', value: `${(dashboardStats?.chartData.reduce((sum, item) => sum + item.hours, 0) ?? 0)}h`, icon: TrendingUp },
              { label: 'Completion %', value: `${dashboardStats?.completion ?? 0}%`, icon: CheckCircle2 },
            ].map((item) => (
              <div key={item.label} className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">{item.label}</p>
                  <item.icon className="h-5 w-5 text-indigo-500" />
                </div>
                <p className="mt-4 text-2xl font-semibold">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-indigo-600">Today's focus</p>
                  <h3 className="text-xl font-semibold">Upcoming sessions</h3>
                </div>
                <div className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">{plan.studentName}</div>
              </div>
              <div className="mt-6 space-y-3">
                {plan.tasks.slice(0, 6).map((task) => (
                  <div key={task.id} className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                    <div>
                      <p className="font-medium">{task.subject} · {task.type}</p>
                      <p className="text-sm text-slate-500">{task.day} · {task.date}</p>
                    </div>
                    <button type="button" onClick={() => toggleTask(task.id)} className={`rounded-full px-3 py-2 text-sm ${completedTaskIds.includes(task.id) ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
                      {completedTaskIds.includes(task.id) ? 'Done' : 'Mark Done'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-sm font-medium text-indigo-600">Daily motivation</p>
              <blockquote className="mt-3 text-xl font-semibold">“Small consistent study blocks create remarkable results.”</blockquote>
              <div className="mt-6 rounded-2xl bg-indigo-50 p-4 text-sm text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
                <p><strong>Revision countdown:</strong> {Math.max(1, plan.tasks.length - completedTaskIds.length)} tasks remaining.</p>
              </div>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-lg font-semibold">Completed vs Remaining</h3>
              <div className="mt-4 h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={[{ name: 'Completed', value: dashboardStats?.completed ?? 0 }, { name: 'Remaining', value: dashboardStats?.pending ?? 0 }]} dataKey="value" nameKey="name" outerRadius={90}>
                      <Cell fill="#4f46e5" />
                      <Cell fill="#cbd5e1" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-lg font-semibold">Hours per Subject</h3>
              <div className="mt-4 h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboardStats?.chartData ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="hours" fill="#2563eb" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-lg font-semibold">Weekly Progress</h3>
              <div className="mt-4 h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dashboardStats?.weeklyProgress ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="value" stroke="#4f46e5" strokeWidth={3} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      )}

      {page === 'calendar' && plan && (
        <section className="space-y-6">
          <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-indigo-600">Calendar view</p>
                <h2 className="text-2xl font-semibold">Monthly and daily planning</h2>
              </div>
              <div className="text-sm text-slate-500">Colored by subject and task status</div>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {calendarEvents.map((task) => (
                <button key={task.id} type="button" className="rounded-2xl border border-slate-200 p-4 text-left shadow-sm transition hover:-translate-y-1 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{task.subject}</span>
                    <span className={`h-3 w-3 rounded-full ${task.status === 'green' ? 'bg-emerald-500' : task.status === 'red' ? 'bg-rose-500' : 'bg-blue-500'}`} />
                  </div>
                  <p className="mt-2 text-sm text-slate-500">{task.type} · {task.day}</p>
                  <p className="mt-2 text-sm text-slate-600">{task.notes}</p>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {page === 'progress' && plan && (
        <section className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { label: 'Overall Progress', value: `${dashboardStats?.completion ?? 0}%`, accent: 'bg-indigo-600' },
              { label: 'Daily Progress', value: `${Math.min(100, Math.round(((todayTasks.filter((task) => completedTaskIds.includes(task.id)).length / Math.max(1, todayTasks.length)) * 100))) }%`, accent: 'bg-emerald-600' },
              { label: 'Study Streak', value: '5 days', accent: 'bg-sky-600' },
            ].map((item) => (
              <div key={item.label} className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className={`mb-3 h-2 w-full rounded-full ${item.accent}`} />
                <p className="text-sm text-slate-500">{item.label}</p>
                <p className="mt-2 text-2xl font-semibold">{item.value}</p>
              </div>
            ))}
          </div>
          <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xl font-semibold">Task tracker</h3>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">{dashboardStats?.completed ?? 0} completed</span>
            </div>
            <div className="space-y-3">
              {plan.tasks.map((task) => (
                <div key={task.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 md:flex-row md:items-center md:justify-between dark:border-slate-700">
                  <div>
                    <p className="font-medium">{task.subject}</p>
                    <p className="text-sm text-slate-500">{task.type} · {task.day}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={completedTaskIds.includes(task.id)} onChange={() => toggleTask(task.id)} />
                    <span className="text-sm text-slate-600">{completedTaskIds.includes(task.id) ? 'Completed' : 'Pending'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {page === 'settings' && (
        <section className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-indigo-600">Settings</p>
              <h2 className="text-2xl font-semibold">Customize your planner</h2>
            </div>
            <button type="button" onClick={updateTheme} className="rounded-full border border-slate-300 p-3 text-slate-700 dark:border-slate-700 dark:text-slate-200">
              {settings.theme === 'light' ? <MoonStar className="h-5 w-5" /> : <SunMedium className="h-5 w-5" />}
            </button>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <span>Dark mode</span>
              <input type="checkbox" checked={settings.theme === 'dark'} onChange={updateTheme} />
            </label>
            <label className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <span>Notifications</span>
              <input type="checkbox" checked={settings.notificationsEnabled} onChange={() => setSettings({ ...settings, notificationsEnabled: !settings.notificationsEnabled })} />
            </label>
            <label className="flex items-center justify-between rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <span>Calendar sync</span>
              <input type="checkbox" checked={settings.calendarSyncEnabled} onChange={() => setSettings({ ...settings, calendarSyncEnabled: !settings.calendarSyncEnabled })} />
            </label>
            <button type="button" onClick={exportPlan} className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 p-4 text-left font-medium dark:border-slate-700">
              <Download className="h-4 w-4" /> Export plan
            </button>
          </div>
          <button type="button" onClick={resetPlanner} className="mt-6 flex items-center gap-2 rounded-full bg-rose-500 px-4 py-2 text-sm font-medium text-white">
            <RotateCcw className="h-4 w-4" /> Reset planner
          </button>
        </section>
      )}
    </Layout>
  )
}

export default App
