/**
 * The demo screen switcher (PrototypeNav) is for presentations only, so it stays hidden
 * unless the page is opened with `?demo=1`, e.g. `https://…/?demo=1#/sign-in`.
 * The flag is read from the query string, which hash navigation leaves untouched.
 */
export function isDemoMode(search: string = window.location.search): boolean {
  const value = new URLSearchParams(search).get('demo')
  return value === '1' || value === 'true'
}
