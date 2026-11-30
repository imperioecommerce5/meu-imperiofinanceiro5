# Atualização visual — Meu Império Financeiro pessoal

Aplicar sobre a versão Gestão de Capturas que já está publicada. O pacote contém somente os arquivos modificados/adicionados. Não substitua as configurações do Firebase ou Vercel.

## Alterações
- Ajustes > Aparência: Imperial Black, Emerald, Titanium, Midnight e Pearl White, além de Original escuro e Original claro. A escolha é local por perfil (`imperio_appearance_v1_voce` e `imperio_appearance_v1_esposa`). Não sincroniza entre dispositivos. O atalho sol/lua permanece e recupera o último tema do modo oposto. A preferência anterior é usada quando ainda não há seleção individual.
- Gestão de Capturas: carteira em destaque, progresso circular, calendário aprimorado, cronômetro em estilo nativo com botões de iniciar/pausar/continuar/finalizar, registro manual e ajustes recolhíveis. Ações existentes preservadas. Nenhuma alteração nos cálculos, permissões, esquema de dados ou navegação inferior.

## Publicação
1. Exporte um backup pelo aplicativo. Extraia o ZIP.
2. Envie `src` e `tests` ao GitHub, preservando os caminhos. O arquivo de instruções é opcional.
3. Confirme o deploy da Vercel. Se falhar, reverta o commit.
4. Teste com ambos os perfis: seleção dos temas, atualização da página, alternância sol/lua, calendário, cronômetro, registro manual e transferência. Confira a interface em iPhone/iPad.

## Validação local
37 testes de núcleo executados (preferências, finanças, evolução e produção), todos aprovados. Sintaxe TS/TSX e parsing CSS aprovados. Não foi possível instalar todas as dependências (cache npm incompleto); build Vite, validação completa de tipos e teste visual em navegador não executados. O tema é aplicado às telas autenticadas; a tela de seleção de perfis permanece original. As cores semânticas específicas de patrimônio, status e categorias são preservadas sempre que aplicável.
