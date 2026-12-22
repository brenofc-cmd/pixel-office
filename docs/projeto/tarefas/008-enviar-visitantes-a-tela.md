# 008: Enviar os visitantes à tela

Agente: dev-backend. Depende de: 007.

## Objetivo

- Mensagem `visitors` e campo no `init`, enviados só quando algo muda
- Opção nas configurações para ligar e desligar. Ligada por padrão

## Arquivos permitidos

`src/server/claude-sessions.ts`, `src/server/index.ts` e `config.ts` (só o encaixe), `locales/`, `scripts/smoke.mjs`,
`web/index.html` (só a caixa de seleção nas configurações).

Contrato: no arquivo da 007.

## Critério de pronto

- Tela aberta recebe a lista; sem tela aberta, o comando não roda
- Desligado, nada é lido nem enviado

## Como testar

`npm test` e `node scripts/smoke.mjs`.
