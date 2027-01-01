// Abas dentro de uma tela, para mostrar um assunto por vez.
export function SubTabs<T extends string>({ label, tabs, value, onChange }: { label: string; tabs: readonly (readonly [T, string])[]; value: T; onChange: (next: T) => void }) {
  return (
    <div className="subtabs" role="group" aria-label={label}>
      {tabs.map(([key, text]) => <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>{text}</button>)}
    </div>
  )
}
