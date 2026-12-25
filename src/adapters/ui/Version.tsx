// Pra conferir qual build está aberto. Os dois valores são fixados pelo vite.config.ts.
export function Version() {
  return <span className="fw version" title="Versão e data do build">{`v${__APP_VERSION__} · ${__BUILD_TIME__}`}</span>
}
