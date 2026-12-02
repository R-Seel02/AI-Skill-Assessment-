import { createContext, useContext } from 'react'
import type { Course, InstructorProfile, Role, Session, StudentProfile } from './api'

export type SessionContextValue = {
  session: Session | null
  signIn: (role: Role) => Promise<Session>
  signOut: () => Promise<void>
}

export const SessionContext = createContext<SessionContextValue | null>(null)

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}

export function useStudent(): StudentProfile {
  const { session } = useSession()
  if (session?.role !== 'student') throw new Error('Not signed in as a student')
  return session.student
}

export type WorkspaceValue = {
  instructor: InstructorProfile
  courses: Course[] | undefined
  coursesError: Error | undefined
  reloadCourses: () => void
  /** Number of held diagnoses per course, once loaded. */
  queueCounts: Record<string, number>
  refreshQueueCount: (courseId: string) => void
}

export const WorkspaceContext = createContext<WorkspaceValue | null>(null)

/** Course list and review-queue counts shared by every instructor screen. */
export function useWorkspace() {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspace must be used inside InstructorWorkspace')
  return ctx
}
