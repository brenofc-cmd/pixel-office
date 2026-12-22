# 007: Ler as sessões do Claude Code

Agente: dev-backend. Depende de: Entrega 1 fechada.

## Objetivo

Arquivo novo `src/server/claude-sessions.ts` que descobre quem está trabalhando fora do escritório.

- Sessões: `claude agents --json`, a cada poucos segundos e só com alguma tela aberta. Nunca duas chamadas ao mesmo tempo
- Subagentes: `~/.claude/projects/<projeto>/<sessão>/subagents/*.meta.json`, só das sessões vivas
- Saída por agente: id, sessão mãe, nome ou tipo, descrição curta, projeto (nome da pasta), estado, desde quando
- Os funcionários do próprio escritório não aparecem de novo como visitantes
- Sem Claude Code instalado, comando com erro ou formato diferente: lista vazia e motivo, sem derrubar o servidor

## Arquivos permitidos

`src/server/claude-sessions.ts` (novo), `scripts/test-claude-sessions.mjs` (novo), `package.json` (só a linha `test`).

## Critério de pronto

- Com dados falsos: sessão ocupada, esperando e parada; subagente ativo e terminado; JSON inválido; pasta inexistente
- Nenhum trecho de conversa aparece na saída nem nos registros: o teste procura um texto marcado e não acha
- Nada é escrito em `~/.claude`

## Como testar

`npm test`, com comando e pasta falsos. Uma leitura real nesta máquina, mostrando só quantidade e estados.
