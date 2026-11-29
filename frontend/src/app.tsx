import { createRoot } from 'react-dom/client'
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom'
import Home from './1WUQztQZipTVEmugphuJqM.frame'
import Login from './8xqE7k7wCsciXcaxWgwbsu.frame'
import Register from './q3JT8iSzqzc9WuaNHhyM84.frame'
import NotFound from './kDGeYDgpar9A2bHfAUa964.frame'
import { Workspace } from './workspace/Workspace'
import './uwLMheeBsvj2QXnbEePLDQ.prototype/index.css'

function App() {
  const { pathname, search } = useLocation()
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
  const go = (destination: string) => { navigate(destination); window.scrollTo(0, 0) }
  if (path === '/' || path === '/design-preview' || path === '/states') return <Home onNavigate={go} />
  if (path === '/login' || path === '/forgot-password' || path === '/reset-password') return <Login onNavigate={go} />
  if (path === '/register') {
    const initialRole = new URLSearchParams(search).get('role') === 'hospital' ? 'hospital' : 'donor'
    return <Register key={initialRole} initialRole={initialRole} onNavigate={go} />
  }
  return <NotFound onNavigate={go} />
}

createRoot(document.getElementById('root')!).render(<BrowserRouter><App /></BrowserRouter>)
