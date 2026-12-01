# Gestão de Capturas — organização e microanimações

Base: aplicativo pessoal atualizado e pacotes incrementais anteriores, incluindo Capturas – Registro Manual.

## Instalação
1. Faça backup dos dados financeiros no aplicativo atual.
2. Extraia o ZIP e envie a pasta `src` à raiz do repositório existente, substituindo os dois arquivos correspondentes.
3. Faça commit e confirme a conclusão do deploy na Vercel.
4. Abra a aba Gestão de Capturas e confira a ordem, o registro manual, a aprovação e o calendário.

## Alterações
- Saldo de gravações aprovadas (com transferência) no topo.
- Dia selecionado com navegação por setas e configuração recolhível de metas diárias/semanais.
- Produtividade do dia, registro manual, calendário, atividades do dia (mais recentes primeiro), resumo mensal, histórico e plataformas.
- Microanimações locais: saldo quando muda, progresso circular, feedback de meta alcançada, entrada dos cartões/registros, mudança de mês, abertura do formulário de transferência e diálogo de aprovação, feedback após salvamento, toque de botões.
- Respeita a configuração de movimento reduzido do dispositivo. Não instala bibliotecas novas nem altera preferências de tema.

## Preservação e validação
- Não há alteração do Firebase, modelo de dados, lógica de aprovações, transferências, metas, compensação, cronômetro legado (não exibido) ou navegação global.
- Os 12 testes de núcleo de `tests/production.test.ts` passaram, com transpile TypeScript para CommonJS e execução pelo Node 22. Sintaxe do TSX, parsing do CSS, ordem das seções e escopo dos seletores novos também foram conferidos.
- Build Vite completo e testes de interface em navegador não foram executados (dependências do projeto não estão instaladas no ambiente). Confirme o deploy e a aparência real antes de utilizar com dados reais.
- A atualização é incremental e pressupõe as versões anteriores já publicadas. Nenhum arquivo remoto ou dado real foi modificado.
