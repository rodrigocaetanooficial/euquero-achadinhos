#!/usr/bin/env python3
"""Cria um curation.json de exemplo no diretorio de fila, para inspecionar a
UI sem depender do cron ter rodado. Nao publica nada.

Uso: python seed_curation_fixture.py <dir>
"""
import json, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

BRT = timezone(timedelta(hours=-3))
target = Path(sys.argv[1] if len(sys.argv) > 1 else "/docker/hermes-queue")
target.mkdir(parents=True, exist_ok=True)

now = datetime.now(BRT).isoformat()

candidates = [
    {
        "url": "https://shopee.com.br/product-i.111.222",
        "name": "Mini Aspirador Portatil USB Recarregavel Sem Fio",
        "category": "eletronicos", "price": 79.9, "image": "https://placehold.co/200x200/png?text=Aspirador",
        "sales": 12500, "source": "mais vendidos", "status": "priority", "score": 84, "confidence": 92,
        "breakdown": {"utility": 18, "innovation": 17, "visual": 13, "social": 14, "reputation": 15, "value": 9, "ad_quality": 4},
        "reasons": ["+ Alta utilidade", "+ Produto tecnologico", "+ Bom apelo visual", "+ Excelente avaliacao"],
        "analyzed_at": now,
        "ai": {"utility": 19, "innovation": 18, "visual_appeal": 15, "social_potential": 16,
               "editorial_fit": "high", "reasons": [" resolve problema real", " visual forte em video curto"],
               "bonus": 15, "max_bonus": 15},
    },
    {
        "url": "https://shopee.com.br/product-i.333.444",
        "name": "Luminaria RGB Inteligente Wi-Fi Touch",
        "category": "iluminacao led", "price": 52.0, "image": "https://placehold.co/200x200/png?text=Luminaria",
        "sales": 8300, "source": "trending: mini projetor", "status": "approved", "score": 80, "confidence": 90,
        "breakdown": {"utility": 12, "innovation": 16, "visual": 15, "social": 13, "reputation": 13, "value": 10, "ad_quality": 5},
        "reasons": ["+ Categoria prioritaria (iluminacao led)", "+ Forte apelo visual", "+ Produto tecnologico"],
        "analyzed_at": now,
    },
    {
        "url": "https://shopee.com.br/product-i.555.666",
        "name": "Almofada Decorativa Lisa 40x40",
        "category": "acessorios", "price": 34.5, "image": "https://placehold.co/200x200/png?text=Almofada",
        "sales": 640, "source": "casa e cozinha", "status": "review", "score": 58, "confidence": 78,
        "breakdown": {"utility": 4, "innovation": 0, "visual": 0, "social": 2, "reputation": 6, "value": 9, "ad_quality": 2},
        "reasons": ["- Produto generico", "- Sem apelo visual evidente"],
        "analyzed_at": now,
    },
    {
        "url": "https://shopee.com.br/product-i.777.888",
        "name": "Pururuca Artesanal 500g",
        "category": "alimentos", "price": 25.0, "image": "https://placehold.co/200x200/png?text=Pururuca",
        "sales": 3100, "source": "mais vendidos", "status": "rejected", "score": 0, "confidence": 100,
        "breakdown": {},
        "reasons": ["- Palavra bloqueada: pururuca", "- Nao passa pelos filtros de exclusao"],
        "analyzed_at": now,
    },
    {
        "url": "https://shopee.com.br/product-i.999.000",
        "name": "Capinha de Celular Transparente Antiqueda",
        "category": "acessorios celular", "price": 19.9, "image": "https://placehold.co/200x200/png?text=Capinha",
        "sales": 1200, "source": "trending: acessorios celular", "status": "published", "score": 71, "confidence": 85,
        "breakdown": {"utility": 8, "innovation": 3, "visual": 3, "social": 5, "reputation": 9, "value": 9, "ad_quality": 4},
        "reasons": ["+ Bom custo-beneficio"], "analyzed_at": now,
        "manual_decision": True,
    },
]

(target / "curation.json").write_text(json.dumps({"candidates": candidates}, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"{len(candidates)} candidatos gravados em {target / 'curation.json'}")
