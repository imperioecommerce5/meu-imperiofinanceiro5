# Gestão de Capturas — registro manual e aprovação

Atualização incremental sobre Temas e Capturas. Envie os arquivos mantendo as pastas src/finance e tests. Não substitua o Firebase nem remova dados.

- Seletor com as 11 atividades solicitadas, minutos inteiros de 1 a 1440 e atalhos 15/30/45/60.
- Cronômetro removido da interface. Registros já concluídos preservados. Um contador antigo não finalizado não entra nas horas; registre manualmente os minutos efetivos se necessário. O formato legado permanece compatível para leitura de backups.
- Aprovação abre modal com valor obrigatório positivo em reais. Status e valor são salvos juntos; cancelar não altera o registro. Correção de valor permitida antes de qualquer transferência, conforme proteção existente.
- Valor aprovado não gera receita até transferência confirmada. Metas, calendário, compensações, plataformas, temas e navegação preservados.
- 12 testes de produção passaram (incluindo 2 novos). Núcleo TypeScript compilado e sintaxe TSX validada. Build Vite completo e teste em navegador não executados.

Antes do commit, exporte backup. Após deploy, registre atividade de teste, cancele a aprovação e confira se nada mudou; aprove com valor e confira saldo; teste transferência somente com valores reais recebidos.
