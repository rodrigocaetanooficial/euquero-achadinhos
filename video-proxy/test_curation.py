#!/usr/bin/env python3
"""Tests for curation.py — score, filtros, confianca e leitura da config.

Roda direto: python3 test_curation.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from curation import (load_curation_config, blocked_reason, score_product, classify, _norm,
                      curate, upsert_candidates, approved_up_to, backlog_from_state,
                      save_state, load_state, CURATION_FILE, _count_hits)

CFG = load_curation_config({})

GADGET = {
    "item_id": 1, "product_name": "Mini Compressor de Ar Portatil Digital Recarregavel sem Fio",
    "category": "eletronicos", "price": 89.9, "sales": 4200, "image_url": "https://x/y.jpg",
    "product_link": "https://shopee.com.br/i.1.1",
}
GENERIC = {
    "item_id": 2, "product_name": "Almofada Decorativa Lisa 40x40",
    "category": "acessorios", "price": 29.0, "sales": 900, "image_url": "",
    "product_link": "https://shopee.com.br/i.1.2",
}
FOOD = {
    "item_id": 3, "product_name": "Pururuca Artesanal 500g",
    "category": "alimentos", "price": 25.0, "sales": 3000, "image_url": "https://x/y.jpg",
    "product_link": "https://shopee.com.br/i.1.3",
}


def test_config_defaults():
    assert CFG["enabled"] is True
    assert CFG["min_score"] == 70
    assert CFG["weights"]["utility"] == 20
    assert "pururuca" in CFG["blocked_keywords"]


def test_config_parses_app_style_strings():
    c = load_curation_config({
        "curation_enabled": "false",
        "curation_min_score": "82",
        "curation_simulation": "true",
        "curation_blocked_keywords": "carne seca, farofa",
        "curation_weights": '{"utility": 30, "innovation": 10}',
    })
    assert c["enabled"] is False
    assert c["min_score"] == 82
    assert c["simulation"] is True
    assert c["blocked_keywords"] == ["carne seca", "farofa"]
    assert c["weights"]["utility"] == 30


def test_blocked_keyword():
    assert blocked_reason(FOOD, CFG) == "Palavra bloqueada: pururuca"


def test_blocked_category():
    c = load_curation_config({"curation_blocked_categories": "automotivo"})
    r = blocked_reason({**GADGET, "category": "automotivo"}, c)
    assert r and "automotivo" in r


def test_generic_product_is_not_blocked_but_scores_low():
    assert blocked_reason(GENERIC, CFG) is None
    score = score_product(GENERIC, CFG)["score"]
    gadget = score_product(GADGET, CFG)["score"]
    assert score < gadget
    assert classify(score, CFG) in ("review", "rejected")


def test_gadget_scores_well_and_is_approved():
    v = score_product(GADGET, CFG)
    assert 60 <= v["score"] <= 100
    assert v["confidence"] > 0
    assert v["breakdown"]["utility"] > 0
    assert classify(v["score"], CFG) in ("approved", "priority")
    assert any(r.startswith("+") for r in v["reasons"])


def test_score_is_capped_at_100():
    n = GADGET["product_name"]
    spammy = {**GADGET, "product_name": n + " smart wifi bluetooth recarregavel sensor automatico digital portatil led rgb inteligente touch multifuncional compacto dobravel"}
    assert score_product(spammy, CFG)["score"] <= 100


def test_confidence_drops_without_data():
    rich = score_product(GADGET, CFG)
    poor = score_product({**GADGET, "image_url": "", "sales": 0, "category": ""}, CFG)
    assert poor["confidence"] < rich["confidence"]
    assert poor["confidence"] >= 0


def test_missing_sales_never_invented():
    v = score_product({**GADGET, "sales": 0}, CFG)
    assert any("Sem vendas" in r for r in v["reasons"])
    assert v["breakdown"]["reputation"] == 0


def test_curate_separates_allowed_from_rejected():
    passed, all_v = curate([GADGET, GENERIC, FOOD], CFG, {1: "eletronicos", 2: "acessorios", 3: "alimentos"})
    assert len(all_v) == 3
    urls = {p["url"] for p in passed}
    assert GADGET["product_link"] in urls          # aprovado entra na fila
    assert FOOD["product_link"] not in urls         # bloqueado nao entra
    assert all(x["source"] in ("eletronicos", "acessorios", "alimentos") for x in all_v)


def test_curate_without_autopublish_only_priority():
    cfg = load_curation_config({"curation_autopublish": "false"})
    # um produto mediano (abaixo do prioritario) nao pode entrar sozinho
    plain = {**GADGET, "product_name": "Luminaria de Mesa Simples LED", "sales": 5, "price": 30}
    passed, _ = curate([plain], cfg)
    assert all(p["score"] >= cfg["priority_score"] for p in passed)


def test_below_minimum_action_review():
    cfg = load_curation_config({"curation_below_action": "review"})
    _, all_v = curate([FOOD, GENERIC], cfg)
    assert all(x["status"] in ("review", "rejected") for x in all_v)


def test_upsert_keeps_manual_decision():
    state = {"candidates": [{"url": "u1", "name": "x", "status": "rejected",
                             "manual_decision": True, "feedback": "muito generico"}]}
    new = [{"url": "u1", "name": "x", "status": "approved", "score": 90, "reasons": []}]
    out = upsert_candidates(state, new)
    assert out["candidates"][0]["status"] == "rejected"
    assert out["candidates"][0]["feedback"] == "muito generico"


def test_upsert_adds_new_and_keeps_count():
    state = {"candidates": []}
    out = upsert_candidates(state, [{"url": "a", "name": "A", "status": "approved"},
                                    {"url": "b", "name": "B", "status": "rejected"}])
    assert len(out["candidates"]) == 2
    out = upsert_candidates(out, [{"url": "a", "name": "A", "status": "rejected"}])
    assert len(out["candidates"]) == 2


_GOOD_NAMES = [
    "Mini Aspirador Portatil USB Recarregavel Sem Fio",
    "Luminaria RGB Inteligente Wi-Fi Touch",
    "Carregador Sem Fio Por Inducao 30W Carga Rapida Suporte",
    "Mini Compressor de Ar Portatil Digital Recarregavel",
    "Camera de Seguranca Wifi Interna 360 Visao Noturna",
    "Processador Compacto Britania 300W Turbo Presto",
    "Caixa de Som Bluetooth Portatil Com Led RGB",
    "Organizador de Fios e Cabos Inteligente Mesa",
    "Mini Projetor Portatil Full HD 1080p Wifi",
    "Robo Aspirador Inteligente Sensores Antiqueda",
    "Tomada Inteligente Wifi Medidor de Consumo 16A",
    "Fritadeira Eletrica Compacta Air Fryer 4 Litros",
    "Fone de Ouvido Bluetooth Sem Fio Reducao de Ruido",
    "Teclado Mecanico RGB Sem Fio Compacto Gamer",
    "Umidificador Ultrassonico Inteligente Silencioso",
    "Luminaria Solar de Parede com Sensor de Movimento",
    "Seladora a Vacuo Portatil Recarregavel Cozinha",
    "Suporte Articulado para Monitor Ergonomico Mesa",
    "Fita Led Inteligente RGB 16 Cores Bluetooth",
    "Mini Ventilador de Mesa Portatil Recarregavel",
    "Balança Digital de Cozinha Portatil Alta Precisao",
    "Furadeira Eletrica Compacta Sem Fio 12V",
    "Projetor de Estrelas Galaxia Rotativo Touch",
    "Purificador de Agua Eletrico Portatil Torneira",
    "Dispenser Automatico de Alimento para Pets Sensor",
    "Cortador de Legumes Eletrico Compacto Multifuncao",
    "Interruptor Inteligente Wifi Touch Painel Duplo",
    "Power Bank 20000mah Carregador Rapido Digital",
    "Mini Maquina de Waffles Eletrica Portatil",
    "Lupa de Leitura LED Recarregavel Portatil",
    "Kit Chaveiro Inteligente Localizador Bluetooth",
    "Cafeteira Eletrica Compacta Programavel Timer",
    "Aspirador de Po Portatil Recarregavel Sem Fio",
    "Lampada Inteligente RGB Wi-Fi Dimerizavel 9W",
    "Mini Liquidificador Portatil USB Recarregavel",
    "Sensor de Presenca Inteligente Luminosidade",
    "Caixa Organizadora Empilhavel Compartimentos",
    "Repetidor de Sinal Wi-Fi 5G Compacto",
    "Mini Impressora Termica Bluetooth Portatil",
    "Mouse Vertical Ergonomico Sem Fio Recarregavel",
]


def _gadget(i):
    return {
        "item_id": i,
        "product_name": _GOOD_NAMES[(i - 1) % len(_GOOD_NAMES)],
        "category": "eletronicos",
        "price": 90.0, "sales": 5000,
        "image_url": "https://x/y.jpg",
        "product_link": f"https://shopee.com.br/i.1.{i}",
    }


def test_approved_up_to_fills_the_queue():
    """A fila do dia precisa sair cheia: enche com aprovados ate o alvo."""
    pool = [_gadget(i) for i in range(1, 41)]
    _, verdicts = curate(pool, CFG)
    approved = [v for v in verdicts if v["status"] in ("priority", "approved")]
    assert len(approved) >= 12, f"so {len(approved)} aprovados no pool de 40"

    chosen = approved_up_to(verdicts, pool, 12)
    assert len(chosen) == 12
    # Devolve o BRUTO da API (save_queue precisa de product_name/product_link)
    assert all("product_name" in p and "product_link" in p for p in chosen)
    chosen_ids = {p["item_id"] for p in chosen}
    assert all(v["status"] in ("priority", "approved") for v in verdicts if v["item_id"] in chosen_ids)


def test_approved_up_to_caps_at_target():
    pool = [_gadget(i) for i in range(1, 41)]
    _, verdicts = curate(pool, CFG)
    assert len(approved_up_to(verdicts, pool, 12)) == 12


def test_approved_up_to_returns_fewer_when_pool_is_short():
    """Nao inventa aprovado: se o pool tem 3 bons, a fila sai com 3."""
    pool = [_gadget(i) for i in range(1, 4)]
    _, verdicts = curate(pool, CFG)
    assert len(approved_up_to(verdicts, pool, 12)) == 3


def test_approved_up_to_skips_blocked():
    pool = [_gadget(1), FOOD, _gadget(2)]
    _, verdicts = curate(pool, CFG)
    chosen = approved_up_to(verdicts, pool, 12)
    assert all(p["item_id"] != FOOD["item_id"] for p in chosen)


def test_approved_up_to_keeps_pool_order_for_diversity():
    """Ordem do pool = entrelacamento por categoria, precisa sobreviver."""
    pool = [_gadget(i) for i in range(1, 21)]
    _, verdicts = curate(pool, CFG)
    chosen = approved_up_to(verdicts, pool, 12)
    pool_ids = [p["item_id"] for p in pool]
    assert [p["item_id"] for p in chosen] == [i for i in pool_ids if i in {c["item_id"] for c in chosen}]


def test_approved_up_to_spreads_types_not_shoehorning_one():
    """Regressao 02/10: 4 dos 12 aprovados eram caixa de som.

    O diversify nao segurava esses nomes porque `_PRODUCT_TYPES` nao tinha
    'caixa de som'. Com o tipo conhecido, a fila tem que variar.
    """
    from hermes_daily import _PRODUCT_TYPES, extract_product_type

    som = [
        ("G-speaker Smart Station Luminaria Bluetooth Inteligente", "caixa de som"),
        ("Caixa De Som LED Bluetooth magnetico portatil", "caixa de som"),
        ("Inova Caixa De Som Bluetooth Tws Grave Potente 15h", "caixa de som"),
        ("Caixa de Som Portatil Bluetooth 50W TWS LED/USB/SD/FM", "caixa de som"),
        ("Caxinha de Som G -Speaker COR BRANCA Com Relogio", "caixa de som"),
    ]
    outros = [
        ("Mini Aspirador de Po Automotivo Portatil Sem Fio", "aspirador"),
        ("Triturador Eletrico 4 em 1 USB Sem Fio Cortador", "triturador"),
        ("Mini Liquidificador Portatil Shake 6 Laminas 380ML", "liquidificador"),
        ("Abajur Portatil LED com Bico para Garrafa Luminaria", "abajur"),
        ("Furadeira Eletrica Compacta Sem Fio 12V Parafusadeira", "furadeira"),
        ("Carregador Sem Fio Por Inducao 30W Carga Rapida", "carregador"),
    ]

    pool = []
    verdicts = []
    i = 0
    # todas as caixas de som PRIMEIRO (ordem em que chegavam do pool real)
    for name, _ in som + outros:
        i += 1
        pool.append({"item_id": i, "product_name": name, "product_link": f"u{i}"})
        verdicts.append({"item_id": i, "status": "approved"})

    # primeiro: os tipos agora sao reconhecidos (isso que falhava antes)
    for name, expected in som + outros:
        assert extract_product_type(name) == expected, \
            f"'{name[:40]}' deveria ser tipo '{expected}', veio '{extract_product_type(name)}'"

    chosen = approved_up_to(verdicts, pool, 12, type_of=extract_product_type)
    # 5 itens eram caixa de som: entra 1 (o de melhor nota) + os 6 outros = 7.
    # Antes entravam 4 caixas de som e a fila repetia tipo.
    assert len(chosen) == 7, f"esperado 7 (1 som + 6 outros), veio {len(chosen)}"

    tipos = [extract_product_type(p["product_name"]) for p in chosen]
    repetido = [t for t in set(tipos) if tipos.count(t) > 1]
    assert not repetido, f"tipos repetidos na fila: {repetido}"
    assert tipos[0] == "caixa de som", "a primeira (melhor nota) deve ser a de som"
    assert tipos.count("caixa de som") == 1, "so uma caixa de som na fila"

    # nao inventa item para encher a fila: com 5 sons e 6 outros, saem 7
    assert len(approved_up_to(verdicts, pool, 12, type_of=extract_product_type)) == 7

    # so um tipo disponivel: a fila sai com 1, nao com 3 repetidos. Encher a
    # fila e trabalho do tamanho do pool (per_source), nao da repeticao.
    som_only = [{"item_id": 1, "status": "approved"}]
    assert len(approved_up_to(som_only, [pool[0], pool[1], pool[2]], 3, type_of=extract_product_type)) == 1


def test_blocked_keyword_matches_whole_word_not_substring():
    """Regressao 02/10: 'bala' (doce) casava dentro de 'balanca' (balança
    digital) e a rodada abortou com 0 aprovados em 267 candidatos."""
    assert blocked_reason({"product_name": "Balança Digital Precisão Eletrônica 10kg",
                           "category": "utilidades domesticas"}, CFG) is None
    assert blocked_reason({"product_name": "Pururuca Artesanal 500g",
                           "category": "alimentos"}, CFG) == "Palavra bloqueada: pururuca"
    # palavra composta continua pegando
    assert blocked_reason({"product_name": "Guarda Chuva Comum preto",
                           "category": "acessorios"}, CFG) is not None


def test_blocked_keyword_word_boundary_cases():
    """'bala' no meio de uma palavra maior NAO pode bloquear."""
    for nome in ["Balanca De Cozinha Digital", "Embalagem a Vacuo",
                 "Mini Liquidificador Portatil", "Fita Led Inteligente"]:
        assert blocked_reason({"product_name": nome, "category": "eletronicos"}, CFG) is None, nome


def test_score_reaches_threshold_for_real_shopee_names():
    """Regressao 02/10: a fila do dia salmou 1 produto porque a nota minima
    de 70 era inalcancavel para nomes reais da Shopee (visual zerava em 4 de 8,
    social nunca passava de 7/15). Estes nomes vieram da producao."""
    nomes = [
        ("Mini Maquina Seladora Portatil 2 Em 1 Saco Plastico", 89.9, 3000),
        ("Mini Aspirador de Po Automotivo Portatil Limpeza", 22.88, 1641),
        ("Caixa De Som LED Bluetooth magnetico portatil", 99.99, 3740),
        ("Processador Compacto Britania 300W Turbo Preto", 119.90, 5264),
        ("Mini Projetor HY320 Portatil Full HD 1080p", 230.99, 1256),
        ("Triturador Eletrico 4 em 1 USB Sem Fio Cortador", 52.86, 250),
    ]
    aprovados = 0
    for nome, preco, vendas in nomes:
        p = {"item_id": 1, "product_name": nome, "category": "eletronicos",
             "price": preco, "sales": vendas, "image_url": "x", "product_link": "u"}
        v = score_product(p, CFG)
        if v["score"] >= CFG["min_score"]:
            aprovados += 1
        # nunca estourar 100 nem ficar negativo
        assert 0 <= v["score"] <= 100
    # a maioria dos produtos uteis do dia a dia tem de passar
    assert aprovados >= len(nomes) // 2, \
        f"so {aprovados}/{len(nomes)} produtos bons passaram na nota minima"


def test_no_criterion_is_structurally_unreachable():
    """Um criterio que nao pode ser preenchido por dado real da API vira
    nota maxima inalcancavel — foi o que derrubou a fila para 1 produto."""
    perfeito = {
        "item_id": 1,
        "product_name": ("smart wifi bluetooth automatico sensor recarregavel portatil digital "
                         "led rgb inteligente touch multifuncional compacto dobravel luminaria "
                         "projetor camera aspirador organizador suporte"),
        "category": "eletronicos", "price": 90.0, "sales": 9000,
        "image_url": "x", "product_link": "u",
    }
    v = score_product(perfeito, CFG)
    maximos = {"utility": 20, "innovation": 20, "visual": 15, "social": 15,
               "reputation": 15, "value": 10, "ad_quality": 5}
    for k, mx in maximos.items():
        assert v["breakdown"][k] >= mx * 0.7, \
            f"criterio {k} travou em {v['breakdown'][k]}/{mx} mesmo com produto perfeito"


def test_backlog_from_state_fills_queue_without_repeating_type():
    """Regressao 02/10: 64 aprovados encalhados no curation.json enquanto a
    fila do dia saia com 1-2 produtos."""
    from hermes_daily import extract_product_type as e
    state = {"candidates": [
        {"url": "https://shopee.com.br/i.9.11", "name": "Caixa de Som Bluetooth LED",
         "status": "approved", "score": 89, "price": 99.9, "image": "x", "sales": 3740,
         "category": "eletronicos"},
        {"url": "https://shopee.com.br/i.9.22", "name": "Caxinha de Som G Speaker",
         "status": "priority", "score": 85, "price": 37.99, "image": "x", "sales": 1315,
         "category": "eletronicos"},
        {"url": "https://shopee.com.br/i.9.33", "name": "Mini Aspirador Portatil USB",
         "status": "approved", "score": 80, "price": 22.88, "image": "x", "sales": 1641,
         "category": "eletronicos"},
        {"url": "https://shopee.com.br/i.9.44", "name": "Pururuca Artesanal",
         "status": "rejected", "score": 0, "price": 25.0, "image": "x", "sales": 3000,
         "category": "alimentos"},
    ]}
    # os dois primeiros ja estao na fila de hoje
    em_fila = ["https://shopee.com.br/i.9.11", "https://shopee.com.br/i.9.22"]
    out = backlog_from_state(state, [], em_fila, 5)
    urls = [p["product_link"] for p in out]
    assert "https://shopee.com.br/i.9.11" not in urls, "nao repetir quem ja esta na fila"
    assert "https://shopee.com.br/i.9.44" not in urls, "nunca trazer rejeitado"
    assert "https://shopee.com.br/i.9.33" in urls, "trouxe o aprovado que faltava"
    # e devolve no formato que save_queue consome
    assert all("product_name" in p and "product_link" in p for p in out)


def test_backlog_skips_already_published():
    """Item no enviados_log.json nao volta para a fila."""
    state = {"candidates": [
        {"url": "https://shopee.com.br/product-i.111.222", "name": "Mini Aspirador USB",
         "status": "approved", "score": 80, "price": 22.88, "image": "x", "sales": 1641},
    ]}
    sent = [{"url": "https://shopee.com.br/product-i.111.222", "nome": "Mini Aspirador USB"}]
    assert backlog_from_state(state, sent, [], 5) == []


def test_backlog_blocks_similar_unknown_product_already_published():
    state = {"candidates": [{
        "url": "https://shopee.com.br/product/1/9002",
        "name": "Lixeira Sensor Automatico 14L Com Tampa Infravermelha",
        "status": "approved", "score": 90, "price": 80, "image": "x", "sales": 100,
    }]}
    sent = [{
        "nome": "Lixeira Automatica Sensor Infravermelho 14 Litros Com Tampa",
        "url": "https://shopee.com.br/product/1/9001",
    }]
    assert backlog_from_state(state, sent, [], 1, duplicate_threshold=0.6) == []


def test_backlog_one_per_type():
    """Duas caixas de som no backlog: so a de maior nota entra."""
    state = {"candidates": [
        {"url": "https://shopee.com.br/i.1.1", "name": "Caixa de Som A",
         "status": "approved", "score": 89, "price": 90.0, "image": "x", "sales": 100},
        {"url": "https://shopee.com.br/i.1.2", "name": "Caixa de Som B",
         "status": "approved", "score": 85, "price": 90.0, "image": "x", "sales": 100},
    ]}
    out = backlog_from_state(state, [], [], 5)
    assert len(out) == 1 and out[0]["product_link"] == "https://shopee.com.br/i.1.1"


def test_approved_up_to_blocks_similar_unknown_products():
    pool = [
        {"item_id": 1, "product_name": "Lixeira Sensor Automatico 14L Com Tampa Infravermelha"},
        {"item_id": 2, "product_name": "Lixeira Automatica Sensor Infravermelho 14 Litros Com Tampa"},
        {"item_id": 3, "product_name": "Fechadura Digital Biométrica WiFi"},
    ]
    verdicts = [{"item_id": p["item_id"], "status": "approved"} for p in pool]
    out = approved_up_to(verdicts, pool, 3, duplicate_threshold=0.6)
    assert [p["item_id"] for p in out] == [1, 3]


def test_approved_up_to_skips_recent_types_before_filling_queue():
    pool = [
        {"item_id": 1, "product_name": "Caixa de Som Bluetooth"},
        {"item_id": 2, "product_name": "Mini Aspirador USB"},
    ]
    verdicts = [{"item_id": 1, "status": "approved"}, {"item_id": 2, "status": "approved"}]
    out = approved_up_to(verdicts, pool, 2, blocked_types={"caixa de som"})
    assert [p["item_id"] for p in out] == [2]


def test_backlog_respects_recent_and_selected_types():
    """Backlog must never refill the queue with a recent or selected type."""
    state = {"candidates": [
        {"url": "https://shopee.com.br/i.1.1", "name": "Caixa de Som Bluetooth",
         "status": "approved", "score": 90, "price": 90, "image": "x", "sales": 100},
        {"url": "https://shopee.com.br/i.1.2", "name": "Mini Aspirador USB",
         "status": "approved", "score": 80, "price": 80, "image": "x", "sales": 100},
    ]}
    out = backlog_from_state(state, [], [], 5, {"caixa de som"})
    assert [p["product_name"] for p in out] == ["Mini Aspirador USB"]


def test_save_state_drops_rejected_and_review():
    """Decisao do usuario (03/10): rejeitados e revisao nao aba, nao dado.

    Eram 866 dos 930 candidatos — o curation.json vinha com ~1 MB e a tela
    carregava tudo para nada. save_state passa a gravar so o que o painel usa.
    """
    import tempfile, shutil, json
    from pathlib import Path

    tmp = Path(tempfile.mkdtemp())
    arq = tmp / "curation.json"
    monkey = (CURATION_FILE.parent, CURATION_FILE.name)

    estado = {"candidates": [
        {"url": "u1", "name": "Mini Aspirador", "status": "approved", "score": 80},
        {"url": "u2", "name": "Caixa de Som", "status": "priority", "score": 89},
        {"url": "u3", "name": "Pururuca", "status": "rejected", "score": 0},
        {"url": "u4", "name": "Almofada", "status": "review", "score": 65},
    ]}

    # aponta o save para o tmp
    import curation
    curation.CURATION_FILE = arq
    try:
        curation.save_state(estado)
        gravado = json.loads(arq.read_text(encoding="utf-8"))["candidates"]
        urls = {c["url"] for c in gravado}
        assert urls == {"u1", "u2"}, f"gravou o que nao devia: {urls}"
        assert curation.load_state()["candidates"].__len__() == 2
    finally:
        curation.CURATION_FILE = monkey[0] / monkey[1]
        shutil.rmtree(tmp, ignore_errors=True)


def test_upsert_does_not_duplicate_same_product_other_url():
    """Bug do usuario (03/10): 34 dos 64 aprovados eram o mesmo produto repetido.

    A Shopee devolve URLs diferentes para o mesmo item (vendedores/campanhas),
    e o upsert anterior era chaveado so por URL — 7 mini aspiradores entraram
    como 7 candidatos independentes. Agora o titulo tambem e comparado.
    """
    estado = {"candidates": []}
    entrada = [
        {"url": "https://shopee.com.br/product/1/2/3", "name": "Mini Aspirador de Pó Portátil Automotivo Casa Sem Fio 3 em 1 Recarregável", "score": 80},
        {"url": "https://shopee.com.br/product/4/5/6", "name": "Mini Aspirador de Poeira Portatil Carro Recarregavel Sem Fio 3 Em 1", "score": 77},
        {"url": "https://shopee.com.br/product/7/8/9", "name": "Mini Aspirador Portatil Usb Recarregavel 3 Em 1 Automotivo Casa", "score": 72},
        # produto diferente: precisa entrar
        {"url": "https://shopee.com.br/product/9/9/9", "name": "Mini Liquidificador Portátil Shake 6 Laminas + Cabo USB", "score": 77},
    ]
    upsert_candidates(estado, entrada, dup_threshold=0.6)

    urls = [c["url"] for c in estado["candidates"]]
    assert "https://shopee.com.br/product/1/2/3" in urls, "o primeiro (maior nota) tem de entrar"
    assert "https://shopee.com.br/product/9/9/9" in urls, "produto diferente foi barrado"
    nomes = [c["name"] for c in estado["candidates"]]
    aspiradores = [n for n in nomes if "aspirador" in _norm(n)]
    assert len(aspiradores) == 1, f"mesmo produto entrou duplicado: {aspiradores}"
    assert any("liquidificador" in _norm(n) for n in nomes), "produto diferente foi barrado"

    # segunda rodada com as mesmas URLs: nao reincide
    upsert_candidates(estado, entrada, dup_threshold=0.6)
    assert len(estado["candidates"]) == len(urls), "rodada repetida voltou a duplicar"


def test_count_hits_nao_conta_palavra_repetida():
    """Palavra repetida na lista inflava o criterio (havia 8 duplicadas em
    _UTILITY_WORDS: 'suporte', 'escada', 'grill'... e cada repeticao valia 6
    pontos de utilidade para todo produto com aquela palavra)."""
    assert _count_hits("escada de aluminio", ["escada", "escada"]) == 1
    assert _count_hits("mini projetor portatil rgb", ["projetor"] * 3 + ["rgb"]) == 2


def test_familias_novas_alcancam_a_nota_minima():
    """Familias fora de gadget/eletronica (pet, camping, jardim, limpeza,
    beleza) precisam passar da nota com titulo real da Shopee: antes os
    substantivos delas nao existiam nos dicionarios e a familia inteira
    travava entre 40 e 61."""
    casos = [
        ("Aparador De Pelos Elétrico Recarregável Para Nariz Ouvido 3 Em 1", "aparador de pelos eletrico"),
        ("Cadeira Dobrável Grande Portátil 150kg Camping Praia", "cadeira de praia dobravel"),
        ("Comedouro E Bebedouro Pet Automático 2 Em 1 Para Hamster", "comedouro automatico para pet"),
        ("Refletor Solar de Parede 100 LED Luminária Impermeável Jardim", "luminaria solar jardim"),
        ("Esfregão Mop Desidratação 2 Em 1 Giratório Automático", "mop giratorio limpeza"),
    ]
    for nome, categoria in casos:
        v = score_product({"item_id": 1, "product_name": nome, "category": categoria,
                           "price": 79.9, "sales": 1200, "image_url": "x",
                           "product_link": "u"}, CFG)
        assert v["score"] >= CFG["min_score"], \
            f"{categoria}: nota {v['score']} < {CFG['min_score']} ({nome})"


def test_approved_up_to_caps_repeated_families():
    """11/10: a fila levava 4 cadeiras e 2 lanternas no MESMO dia porque
    essas familias nao eram tipos conhecidos; com o tipo reconhecido, cada
    familia entra uma vez so."""
    from hermes_daily import extract_product_type

    names = [
        "Cadeira Dobrável Jardim Pesca E Praia Camping Reforçada",
        "Cadeira Lunar Grande Dobrável 150kg Elevação de Pernas",
        "Banqueta Dobrável para Camping, Pesca e Praia Compacta",
        "Mesa Dobrável COM CADEIRA Ajustável Portátil 120x60cm",
        "Mini Lanterna Led Tática Portátil Uso ao Ar Livre",
        "Lanterna Tática LED Muito Forte Recarregável Alto Alcance",
        "Mop Giratório 360 Esfregão Desidratação Automática",
        "Mop Spray Giratório 360 Rodo Esfregão Mágico Limpeza",
        "Comedouro Automático para Pets Sensor 4L",
        "Fone Bluetooth Sem Fio Cancelamento de Ruído",
        "Mini Projetor Portátil Full HD Wifi",
        "Aspirador de Pó Portátil Recarregável",
    ]
    pool = [{"item_id": i + 1, "product_name": n, "product_link": f"u{i}"}
            for i, n in enumerate(names)]
    verdicts = [{"item_id": i + 1, "status": "approved"} for i in range(len(names))]

    chosen = approved_up_to(verdicts, pool, 12, type_of=extract_product_type)
    tipos = [extract_product_type(p["product_name"]) for p in chosen]
    assert len(tipos) == len(set(tipos)), f"tipo repetido na fila: {tipos}"
    assert tipos.count("cadeira") == 1
    assert tipos.count("lanterna") == 1
    assert tipos.count("mop") == 1
    assert len(chosen) == 9, f"esperado 9 (12 nomes, 3 familias em dobro), veio {len(chosen)}"


def test_backlog_caps_repeated_families():
    """Backlog de rodadas anteriores tambem respeita 1 por familia — era por
    onde as lanternas/cadeiras antigas voltariam para a fila."""
    state = {"candidates": []}
    for i in range(5):
        state["candidates"].append({
            "url": f"https://shopee.com.br/i.1.{100 + i}",
            "name": "Lanterna Tatica LED Recarregavel Muito Forte",
            "status": "approved", "score": 95 - i, "price": 79.0,
            "image": "x", "sales": 900, "category": "lanterna tatica led",
            "source": "lanterna tatica led",
        })
    out = backlog_from_state(state, [], set(), 12)
    assert len(out) == 1, f"backlog deveria segurar a familia em 1, veio {len(out)}"


if __name__ == "__main__":
    fns = [v for k, v in sorted(globals().items()) if k.startswith("test_") and callable(v)]
    failed = 0
    for fn in fns:
        try:
            fn()
            print(f"  ok   {fn.__name__}")
        except AssertionError as e:
            failed += 1
            print(f"  FAIL {fn.__name__}: {e}")
    print(f"\n{len(fns) - failed}/{len(fns)} passed")
    sys.exit(1 if failed else 0)
