const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001'

export async function savePlannerData(payload: unknown) {
  try {
    const response = await fetch(`${API_BASE}/api/planner`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return response.json()
  } catch (error) {
    console.error('Failed to persist planner data', error)
    return { success: false }
  }
}

export async function loadPlannerData(studentName: string) {
  try {
    const response = await fetch(`${API_BASE}/api/planner/${encodeURIComponent(studentName)}`)
    return response.json()
  } catch (error) {
    console.error('Failed to load planner data', error)
    return null
  }
}
