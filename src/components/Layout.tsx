import { CalendarDays, LayoutGrid, ListTodo, Sparkles, Settings, BookOpen, Brain } from 'lucide-react'
import type { ReactNode } from 'react'

interface LayoutProps {
  children: ReactNode
  activePage: 'landing' | 'planner' | 'dashboard' | 'calendar' | 'progress' | 'settings'
  onNavigate: (page: LayoutProps['activePage']) => void
}

const navItems = [
  { id: 'landing', label: 'Home', icon: Sparkles },
  { id: 'planner', label: 'Planner', icon: BookOpen },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'progress', label: 'Progress', icon: ListTodo },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const

export function Layout({ children, activePage, onNavigate }: LayoutProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <button type="button" onClick={() => onNavigate('landing')} className="flex items-center gap-3 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm dark:bg-slate-100 dark:text-slate-900">
            <Brain className="h-4 w-4" />
            ExamPlanner AI
          </button>
          <nav className="hidden gap-2 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activePage === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id as LayoutProps['activePage'])}
                  className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  )
}
