# 023: Etiqueta dos visitantes sem repetição

Agente: dev-jogo. Entrega 1B, ajuste depois da prova.

O nome da sessão já é a pasta do projeto, então a etiqueta repete a mesma palavra. O dono quer entender a situação só olhando.

- Sessão: nome da pasta em cima; embaixo, o estado e há quanto tempo ("trabalhando · 12 min"). `since` já chega à tela
- Subagente: tipo em cima; embaixo, estado e tempo. O projeto fica no quadro do clique, porque a linha pontilhada já mostra a quem pertence
- Quadro do clique da sessão: sem linha repetida de projeto quando ele é igual ao nome
- O tempo se atualiza sozinho, sem mensagem nova do servidor. Abaixo de 1 min, só o estado
- Arquivos: `web/visitors.js`, `locales/en.json`, `locales/tr.json`
- Pronto quando: capturas com 8 e 20 visitantes, em 1024 e 1366 px, sem estado cortado, e as verificações passam
