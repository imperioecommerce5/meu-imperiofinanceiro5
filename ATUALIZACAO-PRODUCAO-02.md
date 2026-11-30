# Minha Produção — revisão 02

Atualização incremental sobre o ZIP completo anterior (30/11). Extraia o ZIP incremental na raiz do repositório, mantendo as pastas. Faça backup pelo aplicativo antes de publicar na branch main. Não altere Firebase ou Vercel.

- Um botão de saldo aprovado em todos os meses; escolha um valor em reais e um único pote/patrimônio de destino. Pode repetir até zerar o saldo. Confirme apenas dinheiro efetivamente recebido; uma aprovação isolada não aumenta o saldo bancário. Valores aprovados sem valor informado precisam ser preenchidos na atividade. Recebimentos antigos já contabilizados e ainda não distribuídos são exibidos separadamente dentro do mesmo botão e usados primeiro, como transferência interna. Não são lançados novamente como receita.
- Cronômetro usa formato ISO de data no fuso de São Paulo, nome padrão Gravação, visual HH:MM:SS, opção de descartar; continua utilizando timestamps persistidos. Finalização exige pelo menos um segundo. Registro individual continua limitado a 24h e fica na data de início.
- Exclusão confirmada de atividades não vinculadas a recebimentos, com recálculo da produção. Atividades já vinculadas ficam protegidas para preservar o extrato.
- Calendário mensal, navegação e seleção do dia; sábado e domingo sem meta. Compensação opcional ao próximo dia útil; sexta vai para segunda. Pode desfazer. A compensação recalcula se as horas ou a meta do dia de origem forem alteradas; não duplica a pendência. O calendário usa as metas semanais atuais quando não há meta específica por data.
- A lógica antiga de percentuais e recebimentos permanece no motor para compatibilidade com dados e testes, mas não aparece na interface.

Validação: 33 testes de produção, finanças e evolução passaram com compilação TypeScript independente. Núcleo de produção/integração/modelo passou em tsc. Sintaxe TSX validada via transpileModule; não houve build completo com dependências nem teste em navegador/Firebase real nesta sessão. Após o deploy, confira cronômetro, exclusão, calendário e envio com valores pequenos. Nenhum dado real ou repositório remoto foi alterado.
