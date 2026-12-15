import {
  type Central,
  type Estudo,
  type Produto,
  diasAtras,
  canais,
} from "./core";

// Só instanciado na demonstração local. O painel real começa vazio.
export function exemplo(dia: string): Central {
  const caixas: [
    string,
    string,
    number,
    number,
    number,
    number,
    number,
    string,
  ][] = [
    ["Câmera instantânea", "CAM-01", 32, 0, 8400, 15990, 8, "camera"],
    ["Carrinho de corrida", "AUT-06", 7, 0, 1990, 4990, 9, "carro"],
    ["Garrafa térmica", "GAR-03", 48, 0, 2250, 5990, 10, "garrafa"],
    ["Fone Bluetooth", "FON-05", 64, 0, 3750, 8990, 12, "fone"],
    ["Mochila urbana", "MOC-12", 18, 0, 4500, 11490, 6, "mochila"],
    ["Mini projetor", "PRJ-08", 23, 0, 9980, 19890, 8, "projetor"],
    ["Controle sem fio", "CTR-04", 35, 0, 5500, 12990, 8, "controle"],
    ["Caixa de som", "SOM-11", 4, 0, 3300, 8890, 6, "som"],
    ["Relógio esportivo", "REL-07", 21, 0, 4400, 9990, 5, "relogio"],
  ];
  const produtos: Produto[] = caixas.map(
    ([nome, sku, local, full, custo, preco, minimo, icone], pos) => ({
      id: sku,
      nome,
      sku,
      local,
      full,
      custo,
      preco,
      minimo,
      pos,
      icone,
    }),
  );
  const d: Central = { produtos, pedidos: [], estudos: [], movimentos: [] };
  const r: [string, number, number, number, number, number, number][] = [
    ["Mini caminhão articulado", 6490, 2400, 15, 30, 95, 3.1],
    ["Jipe de controle remoto", 12990, 7190, 21, 23, 72, 2.1],
    ["Kit de miniaturas", 4990, 3700, 24, 17, 62, 2.6],
    ["Luminária portátil", 8990, 3500, 8, 19, 78, 3.4],
  ];
  d.estudos = r.map(
    ([nome, preco, custo, anterior, atual, visitas, conversao], i): Estudo => ({
      id: "estudo" + i,
      nome,
      preco,
      custo,
      anterior,
      atual,
      visitas,
      conversao,
      fonte: "Simulação",
      data: dia,
      taxa: 18,
      meta: 15,
      despesas: 650,
      fretes: [550, 990, 750],
      nota: "Cenário fictício para testar os cálculos.",
    }),
  );
  for (let i = 0; i < 30; i++) {
    const p = produtos[(i * 7) % 9],
      qtd = 1 + (i % 4),
      data = diasAtras(dia, Math.floor(i / 2));
    const ref = "DEMO-" + (1050 - i);
    d.pedidos.push({
      id: ref,
      ref,
      produto: p.id,
      data,
      qtd,
      canal: canais[i % 2],
      bruto: qtd * p.preco,
      custo: qtd * (p.custo ?? 0),
      descontos: Math.round(qtd * p.preco * 0.19) + 675,
      status: i < 6 ? "A liberar" : "Liberado",
    });
    d.movimentos.push({
      id: ref,
      produto: p.id,
      tipo: "Venda",
      nota: ref,
      data,
      por: "Demo",
      local: -qtd,
      full: 0,
    });
  }
  for (const p of produtos) {
    const local =
      p.local +
      d.pedidos
        .filter((o) => o.produto === p.id)
        .reduce((n, v) => n + v.qtd, 0);
    d.movimentos.push({
      id: p.id,
      produto: p.id,
      tipo: "Entrada",
      nota: "Saldo inicial",
      data: diasAtras(dia, 17),
      por: "Demo",
      local,
      full: 0,
    });
  }
  return d;
}
