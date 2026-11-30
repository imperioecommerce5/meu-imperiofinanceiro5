# Atualização pessoal — 30/11/2026

Base: ZIP original do repositório meu-imperiofinanceiro5, commit ca93932ac77512724df539a6f802876c65c69274. Não é o produto comercial.

## Alterações
- Home mantém o layout existente e os patrimônios separados. Os dois cards superiores são Saldo em conta e Contas a pagar (pendências já geradas, inclusive vencidas). Parcelas futuras ainda não geradas continuam na automatização original; não são somadas antecipadamente. A aba Contas mostra a previsão informativa após pagamentos.
- Contas pendentes não reduzem o saldo livre, não bloqueiam transferências e não são deduzidas da base de novos aportes. A função de alocação histórica continua compatível com chamadas antigas explícitas. Distribuições antigas não são recalculadas. Somente pagamentos confirmados diminuem o saldo em conta.
- Minha Produção no menu móvel e lateral: Anne gerencia metas por dia e semana, plataforma, atividades manuais, cronômetro persistido, estados de aprovação, recebimentos agrupados e percentuais. Rhuan acompanha os resultados. Metas começam em zero e percentuais são escolhidos pela Anne. Os valores previstos são informados em reais; o recebimento registra o valor líquido em reais.
- O recebimento exige atividade(s) aprovada(s), integralmente quitada(s). Não há integração automática com plataformas, pagamentos parciais, conversão cambial, notificações, calendário visual completo ou edição/estorno de recebimentos nesta versão. Movimentações vinculadas são protegidas de edição, repetição e exclusão avulsas no extrato. Distribuir depois usa o saldo sem distribuição existente; se insuficiente, a operação é recusada.
- A produção é salva no campo opcional `financeV2.production` no documento familiar existente. Uma única transação revisada do Firestore salva produção e lançamentos. Os dados antigos não exigem migração destrutiva; backups e reset existentes continuam operando sobre todo o documento (incluindo produção). As regras de acesso existentes foram preservadas. A distinção de gerenciamento por perfil é feita na aplicação; não equivale a isolamento de segurança no servidor.
- A estrutura permanece sujeita ao limite preventivo de 850 KB do documento familiar. Não foi feita migração de banco.

## Publicação segura
1. Antes de publicar, abra o app atual e exporte o backup JSON no menu Ajustes. Guarde-o em local privado. NÃO faça reset nem importe um backup de demonstração no ambiente real.
2. Crie uma branch de teste no GitHub (ex.: `atualizacao-producao`). Suba os arquivos do ZIP preservando o caminho `src/finance`, `src/components`, `tests`. Se usar o ZIP de alterações, mescle apenas os arquivos com os existentes. Não apague o repositório.
3. Em Node 22 atualizado, rode `npm ci`, `npm run lint`, `npm run test` e `npm run build`. A instalação das dependências não foi concluída neste ambiente, portanto o build completo, testes de navegador e integração Firebase em produção permanecem pendentes.
4. Abra o Preview da Vercel com `?demo=1` para usar dados fictícios. Não use o Firebase de produção para experimentar reset ou movimentações fictícias. Se quiser teste real de sincronização, use um projeto Firebase de teste e variáveis de ambiente separadas.
5. No modo demo, entre como Anne, defina uma meta de 4h, registre 1h30 (deve faltar 2h30), aprove, receba R$ 100,01 e distribua entre potes. Confirme que o saldo aumenta apenas uma vez. Faça outro recebimento com distribuição posterior; verifique que transferências não aumentam o saldo. Entre como Rhuan e confira leitura. Crie uma conta pendente e confirme que o saldo não muda até marcar como paga.
6. Só após validar o Preview, faça merge para main e publique. Mantenha as variáveis atuais da Vercel e o Firebase atual. Nenhum ajuste de regras ou chave nova é necessário para o campo opcional dentro de financeV2. Não execute deploy de regras sem necessidade.

## Validação realizada neste ambiente
- 48 testes de motor financeiro, produção, evolução e verificações estáticas de interface/arquivos passaram com transpilações TypeScript locais e Node. Inclui 6 testes novos de produção/contas.
- TypeScript em modo strict dos quatro módulos do motor (model, production, productionIntegration, finance-overview) passou.
- Verificação sintática TypeScript/TSX dos arquivos principais modificados passou.
- Não foi possível executar npm ci, o build Vite, testes jsdom, testes de login ou o ambiente real Firebase. Nenhum deploy ou alteração remota foi realizado.
