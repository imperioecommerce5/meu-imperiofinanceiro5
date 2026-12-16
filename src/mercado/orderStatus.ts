export const situacoesPedido = [
  "A preparar", "A caminho", "Entregue", "Atrasado", "Não entregue",
  "Devolução", "Reembolso", "Em análise", "Aguardando pagamento",
  "Cancelado", "Sem rastreio",
] as const;
export type SituacaoPedido = typeof situacoesPedido[number];

const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "")
  .toLowerCase().trim().replace(/[_-]/g," ").replace(/\s+/g," ");

export function situacaoPedido(texto: string, cancelado: boolean): SituacaoPedido {
  const s = normalize(texto);
  if (/^(cancelad[oa]s?|venda cancelada|pedido cancelado|voce cancelou|cancelled|canceled)\b/.test(s)) return "Cancelado";
  if (/cancelamento em analise|pending cancel|estamos analisando|^reclamacao em andamento|^mediacao em andamento/.test(s)) return "Em análise";
  if (/\bdevolucao\b|\bdevolv(?:er|id[oa]s?|eram)\b|^return(?:ed|ing)?$/.test(s)) return "Devolução";
  if (/\breembols\w*\b|devolvemos o dinheiro|^refunded$/.test(s)) return "Reembolso";
  if (cancelado) return "Cancelado";
  if (/\batrasad[oa]s?\b/.test(s)) return "Atrasado";
  if (/^nao entreg|^not delivered$|envio extraviado|^lost$/.test(s)) return "Não entregue";
  if (/^(?:venda |pedido )?entregue(?:$|[.!]| (?:no dia|em [0-9]|ao comprador)\b)|^delivered$/.test(s)) return "Entregue";
  if (/^(?:a caminho|em transito|enviad[oa]|despachad[oa])(?:$|\b)|^shipped$/.test(s)) return "A caminho";
  if (/^(?:envio pendente|pronto para enviar|pronto para despacho|a preparar|a enviar|aguardando envio|ready to ship)(?:$|\b)/.test(s)) return "A preparar";
  if (/^(?:aguardando pagamento|pagamento em processamento|parcialmente pago|payment required|payment in process)(?:$|\b)/.test(s)) return "Aguardando pagamento";
  return "Sem rastreio";
}
