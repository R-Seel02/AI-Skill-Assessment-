import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../src/App'
import { mockApi as api } from '../src/api/mock/mockApi'

async function signInAs(role: 'student' | 'instructor') {
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(`Continue as an? ${role}`, 'i') }))
}

describe('Demo data is consistent across screens', () => {
  it('each section lists as many students as My Courses says are enrolled', async () => {
    await api.signIn('instructor')
    for (const c of await api.listCourses()) {
      if (c.mapStatus !== 'Approved') continue
      expect((await api.getClassProgress(c.id)).students).toHaveLength(c.students)
      expect((await api.getCloReport(c.id)).studentsAssessed).toBe(c.students)
    }
  })

  it('every review queue token belongs to a student in that class', async () => {
    await api.signIn('instructor')
    const tokens = new Set((await api.getClassProgress('m2')).students.map((s) => s.token))
    const { items } = await api.getReviewQueue('m2')
    expect(items.length).toBeGreaterThan(0)
    for (const item of items) expect(tokens).toContain(item.token)
  })

  it("shows the demo date with the right weekday for 2026", async () => {
    await api.signIn('student')
    const { today } = await api.getStudentHome()
    const [weekday, rest] = today.split(', ')
    const date = new Date(`${rest}, 2026`)
    expect(date.toLocaleDateString('en-US', { weekday: 'long' })).toBe(weekday)
  })
})

describe('Controls that look clickable do something', () => {
  it('Help & tips opens a list of tips', async () => {
    await signInAs('student')
    await screen.findByRole('heading', { level: 1, name: /Good afternoon/ })
    const help = screen.getByRole('button', { name: /Help & tips/ })
    expect(help).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(help)
    expect(help).toHaveAttribute('aria-expanded', 'true')
    expect(within(document.getElementById('help-tips')!).getAllByRole('listitem').length).toBeGreaterThan(0)
  })

  it('the photo zoom button zooms in and out', async () => {
    await signInAs('student')
    await screen.findByRole('heading', { level: 1, name: /Good afternoon/ })
    window.location.hash = '#/student/assignments/ps4/problems/p4/submit'
    fireEvent.click(await screen.findByRole('button', { name: 'Sample photo' }))
    const submit = screen.getByRole('button', { name: /Check my work/ })
    await waitFor(() => expect(submit).toBeEnabled())
    fireEvent.click(submit)
    const zoom = await screen.findByRole('button', { name: 'Zoom in' })
    expect(zoom).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(zoom)
    expect(screen.getByRole('button', { name: 'Zoom out' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('has no search boxes that do nothing in the page headers', async () => {
    await signInAs('instructor')
    await screen.findByRole('heading', { level: 1, name: 'My Courses' })
    expect(screen.queryByPlaceholderText(/Search Skills, CLOs/)).not.toBeInTheDocument()
  })

  it('shows the term as a label, not a button that does nothing', async () => {
    await signInAs('instructor')
    await waitFor(() => expect(window.location.hash).toBe('#/instructor/courses'))
    window.location.hash = '#/instructor/courses/m2/dashboard'
    await screen.findByText(/College Algebra/, { selector: 'h1' })
    expect(screen.queryByRole('button', { name: /Fall 2026/ })).not.toBeInTheDocument()
    expect(screen.getAllByText(/Fall 2026/).length).toBeGreaterThan(0)
  })
})
