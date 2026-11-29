import { useId } from 'react'
import { WORDMARK_DROPS, WORDMARK_HEIGHT, WORDMARK_LETTERS, WORDMARK_WIDTH } from './wordmarkPath'

export const BRAND = {
  red: '#E3263B', crimson: '#A8142B', deep: '#4A0B16', pink: '#FFC9D0',
  blush: '#F7828F', ink: '#22161A', cream: '#FFF5F3', night: '#1C1013',
}

type MarkProps = {
  size?: number
  detail?: 'full' | 'simple'
  title?: string
  className?: string
  inverse?: boolean
  monochrome?: 'ink' | 'white'
}

/** The embracing figures remain legible at navigation and app-icon sizes. */
export function LogoMark({ size = 64, title = 'Blood Matcher', className, inverse = false, monochrome }: MarkProps) {
  const maskId = useId()
  const background = monochrome === 'ink' ? BRAND.ink : inverse || monochrome === 'white' ? '#FFFFFF' : '#BD000B'
  const figures = inverse ? '#BD000B' : '#FFFFFF'
  const silhouettes = <>
    <circle cx="38" cy="30" r="12" />
    <circle cx="65" cy="40" r="10" />
    <path d="M8 78 C6 64 12 47 24 43 C38 38 44 52 52 57 C57 61 61 54 67 51 C78 45 90 52 92 65 C93 71 91 78 87 83 C89 72 86 64 81 64 C74 64 68 73 58 73 C47 73 39 65 32 60 C23 54 14 59 11 67 C9 71 8 75 8 78 Z" />
    <path d="M33 76 C30 73 29 76 31 81 L40 99 L45 99 L54 83 C47 82 39 79 33 76 Z" />
  </>
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? 'img' : undefined} aria-label={title || undefined} aria-hidden={title ? undefined : true} focusable="false" className={className}>
      {monochrome && <mask id={maskId} x="0" y="0" width="100" height="100" maskUnits="userSpaceOnUse">
        <rect width="100" height="100" fill="white" /><g fill="black">{silhouettes}</g>
      </mask>}
      <circle cx="50" cy="50" r="50" fill={background} mask={monochrome ? `url(#${maskId})` : undefined} />
      {!monochrome && <g fill={figures}>{silhouettes}</g>}
    </svg>
  )
}

type WordmarkProps = { tone?: 'light' | 'dark'; size?: number; className?: string; monochrome?: boolean; decorative?: boolean }
export function Wordmark({ tone = 'light', size = 18, className, monochrome, decorative }: WordmarkProps) {
  const lettering = tone === 'dark' ? '#FFFFFF' : BRAND.ink
  const accent = monochrome ? lettering : tone === 'dark' ? BRAND.blush : '#BD000B'
  return <svg width={size * WORDMARK_WIDTH / WORDMARK_HEIGHT} height={size}
    viewBox={`0 0 ${WORDMARK_WIDTH} ${WORDMARK_HEIGHT}`} className={className}
    role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : 'Blood Matcher'} aria-hidden={decorative || undefined} focusable="false">
    <path fill={lettering} fillRule="evenodd" d={WORDMARK_LETTERS} />
    <path fill={accent} fillRule="evenodd" d={WORDMARK_DROPS} />
  </svg>
}

type LogoProps = { tone?: 'light' | 'dark'; layout?: 'horizontal' | 'stacked'; size?: number; className?: string; monochrome?: boolean }
export function Logo({ tone = 'light', layout = 'horizontal', size = 40, className, monochrome }: LogoProps) {
  return (
    <span className={className} style={{ display: 'inline-flex', flexDirection: layout === 'stacked' ? 'column' : 'row', alignItems: 'center', gap: size * 0.2 }} role="img" aria-label="Blood Matcher">
      <LogoMark size={size} title="" inverse={tone === 'dark'} monochrome={monochrome ? tone === 'dark' ? 'white' : 'ink' : undefined} />
      <Wordmark tone={tone} monochrome={monochrome} size={size * (layout === 'stacked' ? 0.42 : 0.5)} decorative />
    </span>
  )
}

type AppIconProps = { size?: number; tone?: 'light' | 'dark' | 'red' }
export function AppIcon({ size = 120, tone = 'light' }: AppIconProps) {
  return <LogoMark size={size} inverse={tone === 'red'} monochrome={tone === 'dark' ? 'white' : undefined} title="Blood Matcher" />
}
