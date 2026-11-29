import Landing from '../animation/landing'

type Props = Partial<typeof args> & { onNavigate?: (path: string) => void; embedded?: boolean }

export default function Home({ onNavigate, embedded }: Props) {
  const navigate = onNavigate ?? ((path: string) => {
    window.location.assign('/?screen=' + encodeURIComponent(path))
  })
  return <Landing onNavigate={navigate} embedded={embedded} />
}

export const args = {}
export const argTypes = {}
