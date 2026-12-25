// Atualização pelas releases do GitHub. Só a versão instalada se atualiza: o portátil é um arquivo solto.
import updater from 'electron-updater'

const CHECK_EVERY_MS = 6 * 60 * 60_000

export const canUpdate = ({ packaged, env }) => packaged && !env.PORTABLE_EXECUTABLE_FILE

// texto do item no menu da bandeja; null = sem item
export function updateLabel({ status, version }) {
  if (status === 'ready') return `Reiniciar para atualizar (${version})`
  if (status === 'downloading') return `Baixando a versão ${version}…`
  if (status === 'checking') return 'Procurando atualização…'
  return 'Procurar atualização'
}

export function createUpdater({ onChange, notify }) {
  const { autoUpdater } = updater
  let state = { status: 'idle' }
  // só avisa o resultado quando foi a pessoa que pediu
  let asked = false
  const set = (next) => {
    state = next
    onChange()
  }
  const answer = (content) => {
    if (asked) notify('Atualização', content)
    asked = false
  }

  autoUpdater.on('update-available', ({ version }) => set({ status: 'downloading', version }))
  autoUpdater.on('update-not-available', () => {
    set({ status: 'idle' })
    answer('Você já está na versão mais nova.')
  })
  autoUpdater.on('update-downloaded', ({ version }) => {
    asked = false
    set({ status: 'ready', version })
    notify('Atualização pronta', `A versão ${version} será instalada ao sair. Para instalar agora, use o menu do ícone.`)
  })
  // sem internet ou sem release: fica como está e tenta de novo depois
  autoUpdater.on('error', (error) => {
    console.error(error)
    set({ status: 'idle' })
    answer('Não deu para procurar atualização. Confira a internet e tente mais tarde.')
  })

  function check(byUser = false) {
    if (state.status !== 'idle') return
    asked = byUser
    set({ status: 'checking' })
    autoUpdater.checkForUpdates().catch(() => {})
  }

  check()
  setInterval(check, CHECK_EVERY_MS)

  return {
    state: () => state,
    check: () => check(true),
    install: () => autoUpdater.quitAndInstall(true, true),
  }
}
