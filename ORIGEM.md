# Código reaproveitado

Base: https://github.com/MiguelSanzBr/8bitdo-ultimate2-linux (pasta `web/`, commit 8d3944e), licença MIT em [LICENSE](LICENSE).

De lá vêm `src/domain`, `src/application`, `src/adapters` (WebHID, joystick, demo) e a interface em `src/adapters/ui`.

Acréscimos nossos: macros, backup completo com restauração, vibração, giroscópio, cores do anel de fogo e cor fixa,
teste ao vivo, manual, salvamento automático opcional, edição de passos, diagnóstico de conexão e seletor de dispositivo mais aberto para o Windows.
A biblioteca [Nefarius.ViGEm.Client](https://github.com/nefarius/ViGEm.NET) (MIT) acompanha o programa, em resources/bridge.
