import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type Course, type Role, type Session } from './api'
import { SessionContext, useSession, WorkspaceContext } from './session'

export function SessionProvider({ initial, children }: { initial: Session | null; children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(initial)
  const signIn = useCallback(async (role: Role) => {
    const s = await api.signIn(role)
    setSession(s)
    return s
  }, [])
  const signOut = useCallback(async () => {
    await api.signOut()
    setSession(null)
  }, [])
  const value = useMemo(() => ({ session, signIn, signOut }), [session, signIn, signOut])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

/** Loads the course list once and keeps review-queue counts for every instructor screen. */
export function InstructorWorkspace({ children }: { children: ReactNode }) {
  const { session } = useSession()
  const instructor = session?.role === 'instructor' ? session.instructor : null
  const [courses, setCourses] = useState<Course[] | undefined>()
  const [coursesError, setCoursesError] = useState<Error | undefined>()
  const [queueCounts, setQueueCounts] = useState<Record<string, number>>({})
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (!instructor) return
    let live = true
    api.listCourses().then(
      (c) => {
        if (!live) return
        setCourses(c)
        setCoursesError(undefined)
      },
      (e: Error) => live && setCoursesError(e),
    )
    return () => {
      live = false
    }
  }, [instructor, nonce])

  const refreshQueueCount = useCallback((courseId: string) => {
    api.getReviewQueue(courseId).then(
      (q) => setQueueCounts((qc) => ({ ...qc, [courseId]: q.items.length })),
      () => undefined,
    )
  }, [])

  const reloadCourses = useCallback(() => setNonce((n) => n + 1), [])

  const value = useMemo(() => (instructor ? { instructor, courses, coursesError, reloadCourses, queueCounts, refreshQueueCount } : null), [instructor, courses, coursesError, reloadCourses, queueCounts, refreshQueueCount])
  if (!value) return null
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}
