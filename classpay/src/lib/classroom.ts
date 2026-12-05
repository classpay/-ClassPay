const API = 'https://classroom.googleapis.com/v1'
export const CLASSROOM_SCOPES =
  'https://www.googleapis.com/auth/classroom.courses.readonly https://www.googleapis.com/auth/classroom.rosters.readonly'

export class TokenError extends Error {}
export interface Course { id: string; name: string; section?: string }
export interface Roster { userId: string; fullName: string }

async function get(path: string, token: string) {
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${token}` } })
  if (r.status === 401) throw new TokenError('La sesión de Google Classroom ha caducado.')
  if (!r.ok) {
    const body = await r.json().catch(() => null)
    throw new Error(body?.error?.message ?? `Google Classroom respondió ${r.status}`)
  }
  return r.json()
}

export async function fetchCourses(token: string): Promise<Course[]> {
  const out: Course[] = []
  let page = ''
  do {
    const d = await get(`/courses?courseStates=ACTIVE&teacherId=me&pageSize=100${page}`, token)
    out.push(...(d.courses ?? []))
    page = d.nextPageToken ? `&pageToken=${encodeURIComponent(d.nextPageToken)}` : ''
  } while (page)
  return out
}

// Se conserva el orden exacto en que la API devuelve a los alumnos.
export async function fetchStudents(courseId: string, token: string): Promise<Roster[]> {
  const out: Roster[] = []
  let page = ''
  do {
    const d = await get(`/courses/${courseId}/students?pageSize=100${page}`, token)
    for (const s of d.students ?? []) out.push({ userId: s.userId, fullName: s.profile?.name?.fullName ?? 'Sin nombre' })
    page = d.nextPageToken ? `&pageToken=${encodeURIComponent(d.nextPageToken)}` : ''
  } while (page)
  return out
}
