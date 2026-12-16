import { test } from "node:test";
import assert from "node:assert/strict";
import { situacaoPedido } from "../src/mercado/orderStatus";
import { consolidarVendas } from "../src/mercado/vendasCentral";
import { vazio } from "../src/mercado/core";

test("situação do pedido distingue entrega, devolução, reembolso e repasse", () => {
  const casos = [
    ["A caminho", false, "A caminho"], ["Enviado", false, "A caminho"],
    ["Venda entregue", false, "Entregue"], ["Não entregue", false, "Não entregue"],
    ["Venda cancelada. Não envie.", true, "Cancelado"],
    ["Devolução a caminho. Chegará logo", true, "Devolução"],
    ["Devolvido no dia 16 de novembro", true, "Devolução"],
    ["Reclamação encerrada com reembolso para o comprador", true, "Reembolso"],
    ["Está atrasado 11 dias", false, "Atrasado"], ["Envio pendente", false, "A preparar"],
    ["Cancelamento em análise", false, "Em análise"],
    ["Aguardando pagamento", false, "Aguardando pagamento"],
    ["Liberado", false, "Sem rastreio"], ["Entregue à transportadora", false, "Sem rastreio"],
    ["A liberar", false, "Sem rastreio"],
  ] as const;
  for(const [raw, canceled, expected] of casos)
    assert.equal(situacaoPedido(raw, canceled), expected, raw);
});

test("devolução mantém o texto do relatório sem voltar para o faturamento", () => {
  const row = { id:"123456789", data:"2026-12-15", produto:"Produto", anuncio:"MLB12345",
    qtd:1, bruto:2900, liquido:null, modalidade:"Agência",
    situacao:"Em devolução", cancelado:true };
  const [{situacaoOriginal, cancelado, status}] = consolidarVendas({ ...vazio(), historicoML: {
    de:row.data, ate:row.data, origem:"Mercado Livre", linhas:[row],
  }}).vendas;
  assert.equal(status, "Cancelado");
  assert.equal(situacaoPedido(situacaoOriginal!, cancelado), "Devolução");
});
