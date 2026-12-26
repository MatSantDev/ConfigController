// Iniciar com o Windows: o app abre no login direto na bandeja, sem janela.
const HIDDEN = '--na-bandeja'
// o desinstalador apaga a entrada por este nome (build/installer.nsh)
const NAME = 'ConfiguradorUltimate2'

export const hiddenStart = (argv) => argv.includes(HIDDEN)

// falso também quando a pessoa desativou na lista de inicialização do Windows
export const startsWithWindows = (app) => app.getLoginItemSettings().executableWillLaunchAtLogin

export const setStartup = (app, on) => app.setLoginItemSettings({ openAtLogin: on, name: NAME, args: [HIDDEN] })
