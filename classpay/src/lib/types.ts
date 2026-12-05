export type Status = 'pending' | 'paid' | 'unpaid'
export type Transport = 'bus' | 'walking'
export interface ClassRow { id: string; google_course_id: string; name: string; section: string | null; students: { count: number }[] }
export interface StudentRow { id: string; class_id: string; full_name: string; position: number }
export interface PaymentList {
  id: string; class_id: string; title: string; due_date: string; price: number
  transport: Transport; activity_date: string; activity_time: string; created_at: string
}
export interface Entry { id: string; list_id: string; student_id: string; status: Status; notes: string | null }
