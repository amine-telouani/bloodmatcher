import { useId, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react'

type Option = readonly [value: string, label: string]

export function WorkspaceFilter({ label, value, options, onChange }: {
  label: string
  value: string
  options: readonly Option[]
  onChange: (value: string) => void
}) {
  const id = useId()
  const selected = Math.max(0, options.findIndex(([key]) => key === value))
  const [active, setActive] = useState<number | null>(null)
  const open = active !== null

  function choose(index: number) {
    setActive(null)
    onChange(options[index][0])
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const key = event.key
    if (key === 'Tab') {
      setActive(null)
      return
    }
    if (key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      setActive(null)
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      setActive(active === null ? selected : Math.max(0, Math.min(options.length - 1, active + (key === 'ArrowDown' ? 1 : -1))))
    } else if (key === 'Home' || key === 'End') {
      event.preventDefault()
      setActive(key === 'Home' ? 0 : options.length - 1)
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      if (active === null) setActive(selected)
      else choose(active)
    } else if (/^[a-z]$/i.test(key) && !event.ctrlKey && !event.altKey && !event.metaKey) {
      const match = options.findIndex(([, text]) => text.toLowerCase().startsWith(key.toLowerCase()))
      if (match >= 0) { event.preventDefault(); setActive(match) }
    }
  }

  return <div className="ws-filter">
    <span className="ws-filter-label" id={`${id}-label`}>{label}</span>
    <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open}
      aria-labelledby={`${id}-label`} aria-controls={`${id}-options`}
      aria-activedescendant={open ? `${id}-item-${active}` : undefined}
      className="ws-filter-trigger" onKeyDown={onKeyDown} onBlur={() => setActive(null)}
      onClick={() => setActive(open ? null : selected)}>
      <SlidersHorizontal size={16} aria-hidden="true" />
      <span>{options[selected][1]}</span>
      <ChevronDown className="ws-filter-chevron" size={16} aria-hidden="true" />
    </button>
    <ul role="listbox" id={`${id}-options`} aria-labelledby={`${id}-label`} hidden={!open} className="ws-filter-options">
      {options.map(([key, text], index) => <li id={`${id}-item-${index}`} key={key} role="option"
        aria-selected={selected === index} data-active={active === index}
        onMouseEnter={() => setActive(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index)}>
        <span>{text}</span>{selected === index && <Check size={16} aria-hidden="true" />}
      </li>)}
    </ul>
  </div>
}
