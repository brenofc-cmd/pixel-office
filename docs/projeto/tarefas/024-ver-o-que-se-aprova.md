# 024: Ver o que se aprova e o que parou

Agente: dev-frontend. Achados da 021. Só tela.

- Pedido de permissão mostra o que vai ser feito: o comando inteiro (Bash), o arquivo (Edit, Write) ou os dados da ferramenta, antes dos botões.
  A descrição do agente fica abaixo, marcada como dele. Texto longo rola dentro do cartão, nunca some sem aviso
- "Esperando você" no 🎯 mostra também: tarefa em andamento cujo funcionário está livre, sem pedido pendente, há mais de 30 s:
  "{name} parou sem entregar: {title}", com atalho para a conversa. Não aparece com o escritório pausado ou parado
- Arquivos: `web/` (menos `office.js` e `visitors.js`), `locales/`. Se o comando não chegar à tela, dizer e parar
- Pronto quando: capturas em português dos dois casos, comando com HTML não executa, e as verificações passam
