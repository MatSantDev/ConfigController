# Configurador 8BitDo Ultimate 2

Configurador em português para o controle 8BitDo Ultimate 2 Wireless, para usar
no lugar do 8BitDo Ultimate Software V2. É uma página que roda no Chrome ou
Edge, no Windows e no Linux, e conversa com o controle por WebHID.

A interface e a comunicação com o controle vêm do projeto
[8bitdo-ultimate2-linux](https://github.com/MiguelSanzBr/8bitdo-ultimate2-linux),
de Miguel Sanz (licença MIT). Detalhes em [ORIGEM.md](ORIGEM.md).

## Situação

| Parte | Situação |
|---|---|
| Teste ao vivo dos botões | **testado no controle real, no Windows** (na versão anterior da tela) |
| Manual | pronto |
| Conectar e ler a configuração | **ainda não testado no controle real** |
| Gravar botões, sticks, gatilhos, vibração, luzes, giroscópio | testado só com o controle simulado |
| Macros e backup/restauração | testado só com o controle simulado |

Baixe um backup (aba Perfil) antes de gravar qualquer coisa. O protocolo não é
oficial.

## Usar

Abra `dist/index.html` com dois cliques no Chrome ou Edge. Se a pasta `dist`
não existir, gere-a (abaixo).

1. Ligue o controle no cabo ou no receptor 2.4G, em modo XInput.
2. Feche o Ultimate Software V2.
3. Clique em **Conectar controle** e escolha o 8BitDo na janela.

**Abrir modo demo** mostra todas as telas sem controle nenhum.

## Desenvolver no Windows

1. Instale o [Node.js LTS](https://nodejs.org) (versão 24.15 ou mais nova) e, se
   quiser o histórico, o [Git](https://git-scm.com).
2. Abra o PowerShell na pasta do projeto.

```powershell
npm install
```

```powershell
npm test
```

```powershell
npm run dev
```

`npm run dev` abre o app em um endereço local que atualiza sozinho a cada
mudança. Para gerar o arquivo único em `dist/index.html`:

```powershell
npm run build
```

Não copie a pasta `node_modules` entre Linux e Windows: apague-a e rode
`npm install` de novo.

## Próximos passos

1. Conectar no controle real. Se falhar, a tela mostra um relatório do
   dispositivo: ele diz o que o Windows está entregando ao navegador.
2. Seguir a lista de testes no Notion ("Testes: Configurador 8BitDo Ultimate 2").
3. Conferir se `dist/index.html` aberto como arquivo (`file://`) consegue usar o
   WebHID. Se não conseguir, use `npm run dev` ou publique a pasta `dist` em um
   endereço `https`.

## Documentação

- [Como o código está organizado](docs/ARQUITETURA.md)
- [Design original](docs/superpowers/specs/2026-12-25-configurador-ultimate2-design.md)
- [Protocolo do controle](https://github.com/MiguelSanzBr/8bitdo-ultimate2-linux/blob/main/docs/PROTOCOL.md) (projeto de origem)
