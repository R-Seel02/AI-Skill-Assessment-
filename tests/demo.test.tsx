import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../src/App'
import { isDemoMode } from '../src/lib/demo'

const setSearch = (search: string) => window.history.replaceState(null, '', `/${search}${window.location.hash}`)

afterEach(() => setSearch(''))

async function signInAs(role: 'student' | 'instructor') {
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(`Continue as an? ${role}`, 'i') }))
}

describe('isDemoMode', () => {
  it.each([
    ['', false],
    ['?demo=0', false],
    ['?other=1', false],
    ['?demo=1', true],
    ['?demo=true', true],
  ])('%s → %s', (search, expected) => {
    expect(isDemoMode(search)).toBe(expected)
  })
})

describe('Demo screen switcher', () => {
  it('is hidden by default', async () => {
    await signInAs('instructor')
    await screen.findByRole('heading', { level: 1, name: 'My Courses' })
    expect(screen.queryByRole('navigation', { name: 'Demo screens' })).not.toBeInTheDocument()
  })

  it('shows with ?demo=1', async () => {
    setSearch('?demo=1')
    await signInAs('instructor')
    await screen.findByRole('heading', { level: 1, name: 'My Courses' })
    expect(screen.getByRole('navigation', { name: 'Demo screens' })).toBeInTheDocument()
  })
})

describe('Screens are reachable without the switcher', () => {
  it('instructor: My Courses → Course setup', async () => {
    await signInAs('instructor')
    await screen.findByRole('heading', { level: 1, name: 'My Courses' })
    fireEvent.click(screen.getByRole('button', { name: /Continue setup/ }))
    expect(await screen.findByText(/^Course setup/, { selector: 'h1' })).toBeInTheDocument()
  })

  it.each([
    ['Dashboard', /College Algebra/],
    ['Student Progress', /^Student Progress$/],
    ['Reports', /^Reports$/],
    ['Settings', /^Mastery settings$/],
  ])('instructor nav: %s', async (label, heading) => {
    await signInAs('instructor')
    await screen.findByRole('heading', { level: 1, name: 'My Courses' })
    fireEvent.click(screen.getAllByRole('button', { name: new RegExp(`^${label}$`) })[0])
    expect(await screen.findByText(heading, { selector: 'h1' })).toBeInTheDocument()
  })

  it('student: dashboard → feedback report', async () => {
    await signInAs('student')
    await screen.findByRole('heading', { level: 1, name: /Good afternoon/ })
    fireEvent.click(screen.getByRole('button', { name: /Open feedback/ }))
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/student\/reports\//))
  })
})
