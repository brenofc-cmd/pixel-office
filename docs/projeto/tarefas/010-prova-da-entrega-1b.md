# 010: Prova da Entrega 1B

Agente: dev-qa. Depende de: 009.

## Objetivo

Abrir uma sessão real do Claude Code em outro projeto e ver no escritório o que acontece. Pedir ok do dono se for preciso gastar cota.

## Critério de pronto

- Sessão e subagente aparecem em até 10 segundos, com estado certo, e somem ao terminar
- Fechar o terminal remove o personagem
- Nenhum conteúdo de conversa nas mensagens do servidor, nos registros ou nos dados gravados

## Resultado (2026-12-22): reprovada uma vez, no critério de privacidade

- Passou: sessão real visível em 1,2 s, subagente em 1,7 s, estados certos, subagente some 1,3 s depois de terminar, personagem some 3,8 s
  depois de encerrar o processo. Funcionário do escritório não aparece em dobro. Gasto: cerca de US$ 0,12 (parte estimada)
- Falhou: o `name` da sessão vira um título gerado da conversa, e o escritório o enviava à tela. A `description` do subagente é do mesmo tipo
- Correção: não ler nem enviar nenhum dos dois. Sessão mostra a pasta do projeto; subagente, o tipo e o projeto

## Segunda prova (2026-12-22): aprovada

Sessão real na tela em até 3,4 s e subagente em até 2,5 s; os dois somem em até 3,6 s. Nenhum texto da conversa nas mensagens, na tela, nos
registros ou nos dados. Gasto somado das duas provas: cerca de US$ 0,33 (estimativa). Não verificado: subagentes em modo de equipe.
