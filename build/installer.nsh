; Desinstalar tira o app da inicializacao do Windows; atualizar mantem a escolha.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "ConfiguradorUltimate2"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "ConfiguradorUltimate2"
  ${endIf}
!macroend
