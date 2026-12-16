"""Quanto cada criterio pontua de verdade — diagnostico da fila com 1 produto.

Roda: python video-proxy/diag_score.py
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from curation import load_curation_config, score_product

cfg = load_curation_config({})
print(f"limiares: min {cfg['min_score']} | review {cfg['review_score']} | priority {cfg['priority_score']}")
print(f"pesos:    {cfg['weights']} (soma {sum(cfg['weights'].values())})")
print()

PERFEITO = {
    "item_id": 1,
    "product_name": ("smart wifi bluetooth automatico sensor recarregavel portatil digital "
                     "led rgb inteligente touch multifuncional compacto dobravel luminaria "
                     "projetor camera aspirador organizador suporte"),
    "category": "eletronicos",
    "price": 90.0, "sales": 9000, "image_url": "x", "product_link": "u",
}
print("produto PERFEITO (todas as palavras-chave possiveis):")
v = score_product(PERFEITO, cfg)
for k, x in v["breakdown"].items():
    print(f"   {k:<12} {x:>5}")
print(f"   {'TOTAL':<12} {v['score']:>5}")
print()

REAIS = [
    ("Mini Maquina Seladora Portatil 2 Em 1 Saco Plastico", "eletronicos", 89.9, 3000),
    ("Mini Aspirador de Po Automotivo Portatil Limpeza Car", "eletronicos", 22.88, 1641),
    ("Caixa De Som LED Bluetooth magnetico portatil", "eletronicos", 99.99, 3740),
    ("Luminaria Abajur 3D Led Acrilico De Mesa Criativo", "iluminacao led", 52.86, 0),
    ("Micro Ventilador De Mesa 127V/220V Ventisol 20cm", "eletrodomesticos", 79.9, 6610),
    ("Carregador Sem Fio Por Inducao 30W Carga Rapida", "eletronicos", 39.95, 91),
    ("Processador Compacto Britania 300W Turbo Preto", "eletrodomesticos", 119.9, 5264),
    ("Mini Projetor HY320 Portatil Full HD 1080p", "eletronicos", 230.99, 1256),
]
print("produtos REAIS que a Shopee devolve:")
for nome, cat, preco, vendas in REAIS:
    p = {"item_id": 9, "product_name": nome, "category": cat, "price": preco,
         "sales": vendas, "image_url": "x", "product_link": "u"}
    v = score_product(p, cfg)
    travas = [k for k, x in v["breakdown"].items() if x == 0]
    print(f"   {v['score']:>3}  {nome[:42]:<44} zerados: {','.join(travas) if travas else '-'}")
