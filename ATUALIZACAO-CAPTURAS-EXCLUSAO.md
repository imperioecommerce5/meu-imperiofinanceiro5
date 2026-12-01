# Gestão de Capturas — exclusão de lançamentos

Atualização incremental cumulativa sobre Capturas Motion, incluindo a confirmação individual de recebimentos da versão Recebimentos. Faça backup pelo aplicativo antes de publicar. Extraia o ZIP e envie os arquivos mantendo os caminhos originais no mesmo repositório GitHub.

- O comando visível é **Excluir captura**, inclusive para atividades aprovadas ou recebidas. A exclusão retira a atividade, as horas e o valor dos totais ativos, além da confirmação de recebimento correspondente. Uma confirmação é solicitada antes da exclusão.
- Se houver transferências vinculadas exclusivamente à captura, os lançamentos financeiros correspondentes são excluídos na mesma operação, desde que não afetem meses fechados nem agravem saldos negativos. Não há ação bancária real. Se uma transferência for compartilhada com outras capturas, a exclusão individual fica bloqueada; é possível excluir explicitamente a transferência no histórico e depois excluir a captura. Recebimentos antigos agrupados com outras atividades são protegidos.
- O histórico exibe os recebimentos confirmados e as transferências ativas. Registros excluídos não aparecem nesse histórico nem nos totais. Marcadores internos de exclusão e registros financeiros excluídos são preservados para compatibilidade e prevenção de duplicidade/restauração isolada. Nenhum comando de estorno aparece na interface de Capturas.
- Aprovação com valor, confirmação de recebimento, transferência personalizada, 11 atividades, registro manual, calendário, metas, compensação, animações e temas permanecem. Nenhuma mudança na configuração do Firebase.

## Validação
25 testes de núcleo executados com sucesso (19 anteriores adaptados e 6 novos), inclusive exclusão de capturas recebidas, exclusão com transferências exclusivas, proteção de transferências compartilhadas, dinheiro utilizado e meses fechados, e compatibilidade com backup. TypeScript do núcleo verificado com tsc, sintaxe dos componentes TSX verificada por transpileModule. Build integral e teste em navegador/Firebase ainda não executados. Confira o deploy da Vercel e valide o fluxo antes de usar com dados reais.
