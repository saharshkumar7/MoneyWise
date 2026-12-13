import { useSyncExternalStore } from 'react'

export const ROUTES = ['dashboard', 'history', 'goal', 'coach'] as const
export type Route = (typeof ROUTES)[number]

const read = (): Route => ROUTES.find((route) => location.hash === `#/${route}`) ?? 'dashboard'

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, read)
}

export function goTo(route: Route) {
  location.hash = `/${route}`
  window.scrollTo(0, 0)
}
