# Meu Império Financeiro — Central de Capturas

Atualização incremental cumulativa sobre Meu-Imperio-Financeiro-Capturas-Exclusao.zip. O pacote contém os arquivos alterados da área de capturas e seus testes; não é um novo aplicativo completo. Use o repositório do app pessoal, não o app comercial Seu Império Financeiro.

## Instalação
1. Faça um backup dos dados pelo aplicativo antes da publicação e preserve uma cópia do repositório atual.
2. Extraia o ZIP na raiz do mesmo repositório, mantendo os caminhos src/finance/, src/components/ e tests/. Substitua os arquivos correspondentes. Não apague os outros arquivos do projeto.
3. Faça commit e push para o GitHub; acompanhe o deploy da Vercel.
4. Após o deploy, confira os registros existentes e faça um teste de ponta a ponta antes de operar com valores reais. Não é necessário redefinir o Firebase ou limpar os registros.

## Novidades
- Apenas o cabeçalho original da página, sem o card de título duplicado.
- Central Minhas capturas acima do calendário. Pendentes, A receber, Recebidas, Reprovadas e Todas, com contadores globais independentes da data selecionada. Pendentes aberta por padrão; busca por atividade, plataforma ou data; ordenação recente/antiga; idade das pendências.
- Aprovação individual ou em lote (cada gravação tem o próprio valor), confirmação de recebimento individual ou em lote. Operações em lote são atômicas no estado do aplicativo: qualquer item inválido rejeita o lote inteiro. Não executam operação bancária.
- Menu de ações com edição, reprovação, retorno para pendentes e exclusão conforme o estado e os vínculos financeiros. Valores aprovados ainda podem ser alterados se não vinculados a pagamentos. Edição de duração em minutos e segundos, nome e plataforma, sem mudar a data original.
- Datas de gravação, aprovação (novas aprovações) e recebimento são independentes. Registros antigos sem data de aprovação não ganham data inventada. O calendário mantém a consulta de produtividade por data sem controlar a lista de aprovações.
- Preservados: saldo, metas, registro manual, compensação, transferências, histórico, proteção dos lançamentos vinculados e exclusão segura da versão anterior. Layout responsivo, temas existentes e respeito à preferência de movimento reduzido.

## Validação
31 testes de núcleo aprovados (25 anteriores + 6 novos). O TypeScript do núcleo passou na verificação sem emissão. Sintaxe dos TSX verificada com o compilador TypeScript. A verificação foi realizada com o modelo financeiro recuperado de versões anteriores compatíveis. O build completo com as dependências do repositório, a renderização no navegador e a sincronização real com Firebase/Vercel não foram executados. O pacote não modifica regras do Firebase, credenciais ou configurações de deploy.
