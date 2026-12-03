# Meu Império Financeiro — Calculadora flutuante + tarefa

Base: última atualização Lista Recolhível (ProductionPanel.tsx, production.css), sobre Central de Capturas (production.ts).

## Aplicação
1. Extraia o ZIP.
2. No repositório do aplicativo pessoal, substitua `src/finance/ProductionPanel.tsx`, `src/finance/production.css` e `src/finance/production.ts` pelos arquivos deste pacote.
3. Adicione `src/finance/FloatingCalculator.tsx` e `src/finance/captureCalculator.ts` na mesma pasta. Não apague os demais arquivos.
4. Faça commit e acompanhe o deploy Vercel. No projeto completo, execute `npm run build` antes de publicar, se possível.

## Alterações
- Calculadora convencional, inicialmente minimizada; botão e janela arrastáveis por toque ou mouse. Arraste o cabeçalho para mover a janela; use o botão de menos para minimizar. Posição arrastada lembrada localmente, conta mantida ao minimizar enquanto permanece na Gestão de Capturas.
- Operações básicas, decimal com vírgula, porcentagem, inversão de sinal, apagar dígito, AC, repetição de igualdade. Operações sequenciais de calculadora básica.
- Sem alterações em Firebase, lançamentos, permissões, metas, calendário, filtros ou recebimentos. A calculadora não grava valores no financeiro. Não exige novas dependências.
- A calculadora fica temporariamente oculta durante os diálogos nativos de aprovação/edição (para não bloquear o diálogo) e reaparece ao fechá-los.
- Adicionada a opção “Limpar o banheiro” na lista de atividades existentes, após “Limpar a cozinha”.

## Validação local
14 cenários de cálculo passaram; motor TypeScript verificado com `tsc --strict --noEmit`; sintaxe TS/TSX e CSS verificada. O pacote é incremental, não contém o projeto inteiro nem as dependências; build completo e teste visual em celular/desktop ainda precisam ser realizados no projeto final.
