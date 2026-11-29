import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom'
import Home from './1WUQztQZipTVEmugphuJqM.frame'
import Login from './8xqE7k7wCsciXcaxWgwbsu.frame'
import Register from './q3JT8iSzqzc9WuaNHhyM84.frame'
import NotFound from './kDGeYDgpar9A2bHfAUa964.frame'
import { Workspace } from './workspace/Workspace'
import { Navbar } from './animation/shared/components/Navbar'
import { NavProvider } from './animation/shared/nav/Nav'
import './uwLMheeBsvj2QXnbEePLDQ.prototype/index.css'
import './public-pages.css'

function PublicLayout({ path, hash, locationKey, go, children }: {
  path: string
  hash: string
  locationKey: string
  go: (destination: string) => void
  children: ReactNode
}) {
  const content = useRef<HTMLDivElement>(null)
  const previousPath = useRef(path)
  const active = path === '/register' ? '/register' : ['/login', '/forgot-password', '/reset-password'].includes(path) ? '/login' : undefined

  useLayoutEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null
    if (target) {
      target.scrollIntoView()
    } else if (previousPath.current !== path) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      content.current?.focus({ preventScroll: true })
    }
    previousPath.current = path
  }, [path, hash, locationKey])

  return <div className="public-shell">
    <a href="#public-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-cream">Skip to content</a>
    <NavProvider navigate={go}><Navbar variant="public" active={active} /></NavProvider>
    <div ref={content} key={path} id="public-content" tabIndex={-1}
      className={`public-route${active ? ' public-route--account' : ''}`}>{children}</div>
  </div>
}

function App() {
  const { pathname, search, hash, key } = useLocation()
  const navigate = useNavigate()
  const aliases: Record<string, string> = {
    'home': '/', 'sign-in': '/login', register: '/register',
    'donor-dashboard': '/donor', 'hospital-dashboard': '/hospital', admin: '/admin',
  }
  const page = pathname.match(/^\/pages\/([^/]+)(?:\/index\.html|\/)?$/)?.[1]
  const legacy = pathname === '/' ? new URLSearchParams(search).get('screen') : null
  const path = page ? aliases[page] ?? pathname : legacy ?? pathname
  const role = path.match(/^\/(preview\/)?(donor|hospital|admin)(?:\/|$)/)
  if (role) {
    const name = role[2] as 'donor' | 'hospital' | 'admin'
    const preview = Boolean(role[1]) && import.meta.env.DEV
    if (role[1] && !preview) return <NotFound onNavigate={navigate} />
    return <Workspace key={`${preview}/${name}`} role={name} preview={preview} path={path} />
  }
  const go = (destination: string) => {
    navigate(destination)
    if (!destination.includes('#')) window.scrollTo({ top: 0, behavior: 'instant' })
  }
  let pageContent: ReactNode
  if (path === '/' || path === '/design-preview' || path === '/states') {
    pageContent = <Home onNavigate={go} embedded />
  } else if (path === '/login' || path === '/forgot-password' || path === '/reset-password') {
    pageContent = <Login onNavigate={go} embedded />
  } else if (path === '/register') {
    const initialRole = new URLSearchParams(search).get('role') === 'hospital' ? 'hospital' : 'donor'
    pageContent = <Register key={initialRole} initialRole={initialRole} onNavigate={go} embedded />
  } else {
    return <NotFound onNavigate={go} />
  }
  return <PublicLayout path={path} hash={hash} locationKey={key} go={go}>{pageContent}</PublicLayout>
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><App /></BrowserRouter>)
