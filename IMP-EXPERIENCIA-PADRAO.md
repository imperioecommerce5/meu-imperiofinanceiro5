# Padrão IMP de experiência (proposta, 29/12/2026)

Origem: checklist de 20 itens do reel de Jorge Guilherme (@jorgedaweb), fornecido por Rhuan, e a referência de menu inferior flutuante. O princípio vale para os futuros apps IMP, respeitando função, identidade e autorização de cada app. Revisão do **IMP-Finance pessoal aprovada para publicação em 29/12/2026**, junto com a adaptação ao IMP Seller. Não transportar mudanças a outros projetos sem aprovação específica.

## Padrão
- Resposta visual imediata, foco acessível e estados de salvamento discretos; nunca afirmar sucesso antes da confirmação do armazenamento.
- Skeleton no carregamento, mensagens de erro úteis e estados vazios com ações; ligação de retorno em páginas não encontradas.
- Busca tolerante a acentos, com espera breve ao digitar, filtros combináveis e atalhos em desktop; preservar contexto.
- Menu sempre acessível: cápsula de cinco destinos no mobile (Início, Extrato, +, Contas, Mais), menu fixo desktop, orientação e espaçamento seguros no tablet.
- Seleção múltipla e exportação, listas/tabelas conforme a tarefa. Ações destrutivas têm confirmação, seleção delimitada e possibilidade de restaurar quando aplicável. Proteção de registros vinculados e meses fechados.
- Rascunho local por sessão, separado por perfil; nenhum lançamento financeiro entra no saldo sem confirmar. Guardar mudanças válidas de modo confiável; evitar duplicidade por clique/envio repetido.
- Validação antes de enviar e mensagem no campo, dados preservados em falha. Usar validação e limites no servidor quando apropriado.
- Identificar perfil/conta. Para apps comerciais, permissões verificadas no servidor e identificação do plano real; indicação só se houver programa de indicação. Não inventar assinatura para app pessoal.
- Design compartilhado: grafite e dourado champagne no Finance (tema Imperial Black), componentes e comportamento consistentes; cada app mantém sua identidade e cores. Responsividade sem rolagem lateral, reduzir animações se solicitado.

## O que não mudar nesta revisão
Nenhum dado, saldo, fórmula de cálculo, integração de autenticação/Firestore, regra de negócio ou publicação dos outros apps. A tela de seleção de perfil não equivale a autenticação forte; segurança e mudanças de acesso requerem revisão separada antes de produção comercial.

