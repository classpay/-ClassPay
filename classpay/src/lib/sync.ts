import { supabase } from './supabase'
import { fetchCourses, fetchStudents } from './classroom'

// Sincroniza clases y alumnos (con su posición original) desde Classroom hacia Supabase.
export async function syncClassroom(token: string, userId: string) {
  const courses = await fetchCourses(token)
  if (courses.length) {
    const { error } = await supabase.from('classes').upsert(
      courses.map((c) => ({ user_id: userId, google_course_id: c.id, name: c.name, section: c.section ?? null })),
      { onConflict: 'user_id,google_course_id' },
    )
    if (error) throw error
  }
  const { data: rows, error: e2 } = await supabase.from('classes').select('id,google_course_id').eq('user_id', userId)
  if (e2) throw e2
  const byCourse = new Map((rows ?? []).map((r) => [r.google_course_id as string, r.id as string]))

  await Promise.all(courses.map(async (c) => {
    const classId = byCourse.get(c.id)
    if (!classId) return
    const roster = await fetchStudents(c.id, token) // si falla, lanza antes de tocar nada
    if (roster.length) {
      const { error } = await supabase.from('students').upsert(
        roster.map((s, i) => ({ user_id: userId, class_id: classId, google_user_id: s.userId, full_name: s.fullName, position: i })),
        { onConflict: 'class_id,google_user_id' },
      )
      if (error) throw error
    }
    const { data: existing } = await supabase.from('students').select('id,google_user_id').eq('class_id', classId)
    const keep = new Set(roster.map((s) => s.userId))
    const gone = (existing ?? []).filter((s) => !keep.has(s.google_user_id)).map((s) => s.id)
    if (gone.length) await supabase.from('students').delete().in('id', gone)
  }))
}
