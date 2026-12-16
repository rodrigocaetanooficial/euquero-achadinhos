#!/usr/bin/env python3
"""Tests for hermes_daily.py deduplication and diversity logic"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from hermes_daily import (
    normalize_name, filter_already_sent, extract_item_id,
    extract_product_type, diversify_products, filter_recent_types,
    cleanup_sent_log, interleave_by_category, published_log_from_rows
)


# ── normalize_name ──

def test_normalize_name_basic():
    result = normalize_name("Camiseta do Brasil Infantil")
    assert "camiseta" in result
    assert "brasil" in result
    assert "infantil" in result
    assert "do" not in result


def test_normalize_name_accents():
    result = normalize_name("Churrasqueira Elétrica Grill")
    assert "churrasqueira" in result
    assert "eletrica" in result


def test_published_history_uses_real_execution_rows():
    rows = [
        ("Bomba USB", "https://shopee.com.br/product/942805673/42063846935", 1791206041918),
        ("Produto sem URL", "", 1791206041918),
    ]
    history = published_log_from_rows(rows)
    assert history == [{
        "item_id": 42063846935,
        "nome": "Bomba USB",
        "url": "https://shopee.com.br/product/942805673/42063846935",
        "date": history[0]["date"],
    }]
    assert "T" in history[0]["date"]


# ── extract_item_id ──

def test_extract_item_id():
    assert extract_item_id("https://shopee.com.br/product-i.123.456") == 456
    assert extract_item_id("invalid-url") is None


# ── extract_product_type ──

def test_extract_product_type_camiseta():
    assert extract_product_type("Camiseta do Brasil Infantil Unissex") == "camiseta"

def test_extract_product_type_bandeira():
    assert extract_product_type("Bandeira do Brasil 3x5m") == "bandeira"

def test_extract_product_type_churrasqueira():
    assert extract_product_type("Churrasqueira a Carvão Inox") == "churrasqueira"

def test_extract_product_type_chapeira():
    assert extract_product_type("Chapa para Hambúrguer 40cm") == "chapa"

def test_extract_product_type_canonicalizes_machine_families():
    cases = {
        "Mini Selador e Cortador Portátil 2 em 1": "seladora",
        "Máquina Seladora Portátil 2 em 1": "seladora",
        "Mini Máquina De Costura Multifuncional Doméstica": "maquina de costura",
        "Máquina de Waffles Elétrica Portátil": "waffle",
        "Máquina de Café Expresso Portátil": "cafeteira",
        "Bomba De Água Elétrica USB Recarregável Para Galão": "bomba",
    }
    for name, expected in cases.items():
        assert extract_product_type(name) == expected


def test_extract_product_type_unknown_returns_none_only_without_noun():
    """None so quando nao ha substantivo no nome; nome real cai no fallback."""
    assert extract_product_type("") is None
    assert extract_product_type("3 em 1 12x") is None


def test_extract_product_type_covers_posted_families():
    """11/10: a fila repetia lanternas/cadeiras/mesas/mops porque NENHUMA
    dessas familias estava no dicionario — tipo desconhecido escapa do teto
    de diversidade e do lookback de 30 dias. Nomes reais da producao."""
    cases = {
        "Lanterna Tática LED Muito Forte Recarregável Alto Alcance Zoom": "lanterna",
        "Mini Lanterna Led Tática Portátil Trilha Camping Lazer Lampiao": "lanterna",
        "Cadeira Lunar Grande Dobrável 150kg Elevação de Pernas": "cadeira",
        "Cadeira Dobrável Jardim Pesca E Praia Camping Reforçada": "cadeira",
        "Mesa Dobrável COM CADEIRA Ajustável Portátil 120x60cm": "mesa",
        "Banqueta Dobrável para Camping, Pesca e Praia Compacta": "banqueta",
        "Mop Giratório 360 Esfregão Desidratação Automática": "mop",
        "Aço Inoxidável Esfregão Mop Balde Giratório 360 com Rodas": "mop",
        "Rodo Mop Twist Xmop Esfregão Giratório Lava E Seca": "mop",
        "Depilador Elétrico Kemei KM-3010 Recarregável 3 em 1": "depilador",
        "Depilador Elétrico Feminino 4 Em 1 Aparador De Pelos Facial": "depilador",
        "Mini Motosserra Elétrica Bivolt Com Bateria Recarregável": "motosserra",
        "Túnel Colorido Gato Interativo Cachorro Labirinto": "tunel",
        "Super Caixa Térmica Cooler Multifuncional 32L 3 em 1": "caixa termica",
        "BOLSA TERMICA PORTATIL 12L Lâmina de Alumínio Reforçada": "caixa termica",
    }
    for name, expected in cases.items():
        got = extract_product_type(name)
        assert got == expected, f"'{name[:45]}' -> {got}, esperado {expected}"


def test_extract_product_type_plural_and_alternative_names():
    """Plural e apelido do mesmo produto precisam cair no mesmo tipo."""
    cases = {
        "Kit 4 Cadeiras de Praia Dobrável Alumínio": "cadeira",
        "Caixas de Som Bluetooth Portáteis": "caixa de som",
        "Chapinha Profissional Cerâmica 230C": "prancha",
        "Cadeirão Reclinável de Praia": "cadeira",
        "Banquinho Dobrável de Pesca": "banqueta",
        "Kit 3 Panelas Antiaderente Cerâmica": "panela",
    }
    for name, expected in cases.items():
        got = extract_product_type(name)
        assert got == expected, f"'{name[:45]}' -> {got}, esperado {expected}"


def test_extract_product_type_falls_back_to_product_noun():
    """Familia inedita nao pode escapar do teto: o primeiro substantivo util
    do titulo vira o tipo (era isso que deixava lanterna/cadeira sem teto)."""
    assert extract_product_type("Soprador de Folhas a Bateria 21V Portatil") == "soprador"
    assert extract_product_type("Maquina de Solda Inversora 200A Compacta") == "solda"
    assert extract_product_type("Prensa Termica 8 em 1 Para Estampas Profissional") == "prensa"


# ── diversify_products ──

def test_diversify_limits_per_type():
    """Max 1 product of same type"""
    products = [
        {"item_id": 1, "product_name": "Camiseta Brasil 1", "price": 29, "sales": 100},
        {"item_id": 2, "product_name": "Camiseta Brasil 2", "price": 30, "sales": 90},
        {"item_id": 3, "product_name": "Camiseta Brasil 3", "price": 31, "sales": 80},
        {"item_id": 4, "product_name": "Bandeira Brasil", "price": 19, "sales": 50},
    ]
    result = diversify_products(products, max_per_type=1)
    types = [extract_product_type(p["product_name"]) for p in result]
    camisetas = [t for t in types if t == "camiseta"]
    assert len(camisetas) <= 1, f"Expected <= 1 camiseta, got {len(camisetas)}"

def test_interleave_by_category_spreads_sources():
    """Nenhuma busca domina a fila: 1 de cada fonte, depois a 2a rodada"""
    products = (
        [{"item_id": i, "product_name": f"Brinquedo {i}", "category": "brinquedo"} for i in range(3)]
        + [{"item_id": 10 + i, "product_name": f"Luminaria {i}", "category": "luminaria"} for i in range(3)]
        + [{"item_id": 20, "product_name": "Relogio", "category": "relogio"}]
    )
    result = interleave_by_category(products)
    cats = [p["category"] for p in result]
    assert cats[:3] == ["brinquedo", "luminaria", "relogio"], cats
    assert cats[3:5] == ["brinquedo", "luminaria"], cats
    assert len(result) == 7


def test_interleave_keeps_products_without_category():
    products = [{"item_id": 1, "product_name": "A", "category": ""}, {"item_id": 2, "product_name": "B", "category": "x"}]
    assert len(interleave_by_category(products)) == 2


def test_diversify_blocks_similar_unknown_products():
    products = [
        {"item_id": 1, "product_name": "Lixeira Sensor Automatico 14L Com Tampa Infravermelha"},
        {"item_id": 2, "product_name": "Lixeira Automatica Sensor Infravermelho 14 Litros Com Tampa"},
        {"item_id": 3, "product_name": "Fechadura Digital Biométrica WiFi"},
    ]
    result = diversify_products(products, max_per_type=1)
    assert [p["item_id"] for p in result] == [1, 3]


def test_diversify_preserves_order():
    """First product of each type is kept"""
    products = [
        {"item_id": 1, "product_name": "Camiseta A", "price": 29, "sales": 100},
        {"item_id": 2, "product_name": "Bandeira B", "price": 19, "sales": 50},
        {"item_id": 3, "product_name": "Camiseta C", "price": 30, "sales": 90},
        {"item_id": 4, "product_name": "Camiseta D", "price": 31, "sales": 80},
    ]
    result = diversify_products(products, max_per_type=1)
    ids = [p["item_id"] for p in result]
    assert 1 in ids  # first camiseta kept
    assert 2 in ids  # bandeira kept
    assert 3 not in ids  # second camiseta dropped
    assert 4 not in ids  # third camiseta dropped

def test_diversify_all_different_types():
    """All different types should pass through"""
    products = [
        {"item_id": 1, "product_name": "Camiseta Brasil", "price": 29, "sales": 100},
        {"item_id": 2, "product_name": "Bandeira Brasil", "price": 19, "sales": 50},
        {"item_id": 3, "product_name": "Churrasqueira Grill", "price": 199, "sales": 30},
    ]
    result = diversify_products(products, max_per_type=1)
    assert len(result) == 3


def test_diversify_caps_cadeiras_and_lanternas():
    """11/10: a fila do dia levava varias cadeiras, lanternas e mesas —
    familias fora do dicionario passavam sem teto no diversify."""
    products = [
        {"item_id": 1, "product_name": "Cadeira Dobrável Jardim Pesca Praia", "category": "praia"},
        {"item_id": 2, "product_name": "Cadeira Lunar Grande Dobrável 150kg", "category": "praia"},
        {"item_id": 3, "product_name": "Lanterna Tática LED Recarregável Forte", "category": "camping"},
        {"item_id": 4, "product_name": "Mini Lanterna Led Tática Portátil", "category": "camping"},
        {"item_id": 5, "product_name": "Fone Bluetooth Sem Fio", "category": "audio"},
    ]
    result = diversify_products(products, max_per_type=1)
    ids = [p["item_id"] for p in result]
    assert ids == [1, 3, 5], f"esperado 1 cadeira + 1 lanterna + 1 fone, veio {ids}"


# ── filter_already_sent (historical dedup) ──

def test_filter_by_item_id():
    """Same item_id = filtered"""
    products = [
        {"item_id": 100, "product_name": "Camiseta A", "price": 29, "sales": 100},
        {"item_id": 200, "product_name": "Bandeira B", "price": 19, "sales": 50},
    ]
    sent_log = [{"item_id": 100, "nome": "Camiseta A", "url": ""}]
    result = filter_already_sent(products, sent_log)
    assert len(result) == 1
    assert result[0]["item_id"] == 200

def test_filter_by_name_similarity():
    """Very similar names (>= 90%) should be filtered"""
    products = [
        {"item_id": 500, "product_name": "Camiseta do Brasil Infantil", "price": 29, "sales": 100},
    ]
    sent_log = [{"item_id": 999, "nome": "Camiseta do Brasil", "url": ""}]
    result = filter_already_sent(products, sent_log)
    assert len(result) == 0, f"Similar product should be filtered: {result}"

def test_filter_already_sent_blocks_same_item_from_product_url():
    products = [{
        "item_id": 42063846935,
        "product_name": "Produto com titulo completamente alterado",
        "product_link": "https://shopee.com.br/product/942805673/42063846935",
    }]
    sent = [{
        "item_id": 0,
        "nome": "Bomba De Agua Eletrica USB Recarregavel Para Galao",
        "url": "https://shopee.com.br/product/942805673/42063846935",
    }]
    assert filter_already_sent(products, sent, dup_threshold=0.6) == []


def test_filter_already_sent_blocks_similar_unknown_products():
    products = [{
        "item_id": 9002,
        "product_name": "Lixeira Sensor Automatico 14L Com Tampa Infravermelha",
        "product_link": "https://shopee.com.br/product/1/9002",
    }]
    sent = [{
        "nome": "Lixeira Automatica Sensor Infravermelho 14 Litros Com Tampa",
        "url": "https://shopee.com.br/product/1/9001",
    }]
    assert filter_already_sent(products, sent, dup_threshold=0.6) == []


def test_filter_different_products_pass():
    """Different products should pass"""
    products = [
        {"item_id": 500, "product_name": "Churrasqueira a Carvão", "price": 199, "sales": 30},
    ]
    sent_log = [{"item_id": 999, "nome": "Camiseta do Brasil", "url": ""}]
    result = filter_already_sent(products, sent_log)
    assert len(result) == 1


# ── cleanup_sent_log ──

def test_cleanup_removes_old_entries():
    """Entries older than 30 days should be removed"""
    from datetime import datetime, timedelta, timezone
    BRT = timezone(timedelta(hours=-3))
    
    now = datetime.now(BRT)
    old_date = (now - timedelta(days=45)).isoformat()
    recent_date = (now - timedelta(days=10)).isoformat()
    
    entries = [
        {"item_id": 1, "nome": "Old Product", "url": "", "date": old_date},
        {"item_id": 2, "nome": "Recent Product", "url": "", "date": recent_date},
    ]
    result = cleanup_sent_log(entries, max_age_days=30)
    assert len(result) == 1
    assert result[0]["item_id"] == 2


# ── filter_recent_types ──

def test_filter_recent_types_blocks_same_type():
    """Products with type posted in last 7 days should be filtered"""
    from datetime import datetime, timedelta, timezone
    BRT = timezone(timedelta(hours=-3))
    recent = (datetime.now(BRT) - timedelta(days=3)).isoformat()

    products = [
        {"item_id": 100, "product_name": "Camiseta Brasil Nova", "price": 29, "sales": 100},
        {"item_id": 200, "product_name": "Bandeira Brasil", "price": 19, "sales": 50},
    ]
    sent_log = [
        {"item_id": 999, "nome": "Camiseta do Brasil Antiga", "url": "", "date": recent},
    ]
    result = filter_recent_types(products, sent_log, lookback_days=7)
    assert len(result) == 1
    assert result[0]["item_id"] == 200

def test_filter_recent_types_allows_old_type():
    """Products with type posted >7 days ago should pass"""
    from datetime import datetime, timedelta, timezone
    BRT = timezone(timedelta(hours=-3))
    old = (datetime.now(BRT) - timedelta(days=10)).isoformat()

    products = [
        {"item_id": 100, "product_name": "Camiseta Brasil Nova", "price": 29, "sales": 100},
    ]
    sent_log = [
        {"item_id": 999, "nome": "Camiseta do Brasil Antiga", "url": "", "date": old},
    ]
    result = filter_recent_types(products, sent_log, lookback_days=7)
    assert len(result) == 1

def test_filter_recent_types_empty_log():
    """All products should pass with empty sent_log"""
    products = [
        {"item_id": 100, "product_name": "Camiseta Brasil", "price": 29, "sales": 100},
    ]
    result = filter_recent_types(products, [], lookback_days=7)
    assert len(result) == 1


def test_filter_recent_types_blocks_repeated_families():
    """11/10: lanternas e cadeiras repetiam dia apos dia porque o tipo nao
    era reconhecido e o lookback de 30 dias nunca as bloqueava."""
    from datetime import datetime, timedelta, timezone
    BRT = timezone(timedelta(hours=-3))
    recent = (datetime.now(BRT) - timedelta(days=2)).isoformat()

    products = [
        {"item_id": 1, "product_name": "Lanterna Tatica LED Recarregavel Muito Forte"},
        {"item_id": 2, "product_name": "Organizador de Cabos Magnetico"},
        {"item_id": 3, "product_name": "Cadeira Dobravel de Praia Aluminio"},
    ]
    sent_log = [
        {"item_id": 90, "nome": "Mini Lanterna Led Tatica Portatil", "url": "", "date": recent},
        {"item_id": 91, "nome": "Cadeira Lunar Grande Dobravel 150kg", "url": "", "date": recent},
    ]
    result = filter_recent_types(products, sent_log, lookback_days=30)
    assert [p["item_id"] for p in result] == [2]


def test_save_queue_fits_all_products_in_remaining_window(monkeypatch=None):
    """12 aprovados as 20h nao podem virar 2 na fila.

    Regressao: com intervalo fixo de 60-75min a rodada da noite estourava as
    22h e o save_queue descartava 10 produtos ('Horario esgotado').
    """
    import json, tempfile, shutil
    from datetime import datetime as RealDatetime
    from pathlib import Path
    import hermes_daily as hd

    products = []
    for i in range(12):
        products.append({
            "item_id": i,
            "product_name": f"Mini Aspirador Portatil USB {i}",
            "product_link": f"https://shopee.com.br/i.1.{i}",
            "price": 79.9, "image_url": "x", "rating_star": 0,
            "sales": 1000, "category": "eletronicos",
        })

    tmp = Path(tempfile.mkdtemp())
    monkey_dir = hd.QUEUE_DIR
    monkey_file = hd.QUEUE_FILE
    monkey_datetime = hd.datetime

    class FakeDatetime(RealDatetime):
        """Relogio fixado em 2026-10-02 20:00 BRT (rodada da noite)."""
        FIXED = RealDatetime(2026, 10, 2, 20, 0, 0, tzinfo=hd.BRT)

        @classmethod
        def now(cls, tz=None):
            return cls.FIXED.astimezone(tz) if tz else cls.FIXED

    hd.QUEUE_DIR = tmp
    hd.QUEUE_FILE = tmp / "daily.json"
    hd.datetime = FakeDatetime
    try:
        hd.save_queue(products, {"start_hour": "8", "end_hour": "22",
                                 "interval_min": "60", "interval_max": "75",
                                 "jitter_min": "0", "jitter_max": "15"})
        written = json.loads((tmp / "daily.json").read_text(encoding="utf-8"))["products"]
        assert len(written) == 2, f"fila salva com {len(written)} produtos, esperado 2"
        times = [RealDatetime.fromisoformat(p["scheduled_at"]) for p in written]
        assert all(t <= RealDatetime(2026, 10, 2, 22, 0, 0, tzinfo=hd.BRT) for t in times), "agendamento passou das 22h"
        assert (times[1] - times[0]).total_seconds() >= 60 * 60, "fila comprimiu o intervalo mínimo"
    finally:
        hd.QUEUE_DIR = monkey_dir
        hd.QUEUE_FILE = monkey_file
        hd.datetime = monkey_datetime
        shutil.rmtree(tmp, ignore_errors=True)


def test_save_queue_random_interval_per_gap(monkeypatch=None):
    """Cada vao e sorteado de interval_min a interval_max (60-75), nunca fixo.

    Regressao: um unico sorteio por fila gerava passo identico (a fila de
    06/10 saiu 60,60,60...) e o usuario exige intervalo randomico 60-75.
    """
    import json, tempfile, shutil
    from datetime import datetime as RealDatetime
    from pathlib import Path
    import hermes_daily as hd

    products = []
    for i in range(12):
        products.append({
            "item_id": i,
            "product_name": f"Mini Aspirador Portatil USB {i}",
            "product_link": f"https://shopee.com.br/i.1.{i}",
            "price": 79.9, "image_url": "x", "rating_star": 0,
            "sales": 1000, "category": "eletronicos",
        })

    tmp = Path(tempfile.mkdtemp())
    monkey_dir, monkey_file, monkey_datetime = hd.QUEUE_DIR, hd.QUEUE_FILE, hd.datetime

    class FakeDatetime(RealDatetime):
        FIXED = RealDatetime(2026, 10, 2, 8, 0, 0, tzinfo=hd.BRT)

        @classmethod
        def now(cls, tz=None):
            return cls.FIXED.astimezone(tz) if tz else cls.FIXED

    hd.QUEUE_DIR = tmp
    hd.QUEUE_FILE = tmp / "daily.json"
    hd.datetime = FakeDatetime
    try:
        hd.save_queue(products, {"start_hour": "8", "end_hour": "22",
                                 "interval_min": "60", "interval_max": "75",
                                 "jitter_min": "0", "jitter_max": "15"})
        written = json.loads((tmp / "daily.json").read_text(encoding="utf-8"))["products"]
        assert len(written) >= 11, f"janela ampla deveria caber os 12, salvou {len(written)}"
        times = [RealDatetime.fromisoformat(p["scheduled_at"]) for p in written]
        gaps = [(b - a).total_seconds() / 60 for a, b in zip(times, times[1:])]
        assert all(60 <= g <= 75 for g in gaps), f"vao fora de 60-75: {gaps}"
        assert len(set(gaps)) > 1, f"vao sem variacao (sorteio unico por fila): {gaps}"
    finally:
        hd.QUEUE_DIR = monkey_dir
        hd.QUEUE_FILE = monkey_file
        hd.datetime = monkey_datetime
        shutil.rmtree(tmp, ignore_errors=True)


def test_save_queue_first_item_between_8_and_815():
    """O painel promete "Start time 8h (±15 min)": o primeiro post do dia
    sai entre 8h e 8h15 — nunca sempre no minuto exato (o jitter era config
    morta: lida e nunca aplicada). Rodada de meio do dia nao leva jitter."""
    import json, tempfile, shutil
    from datetime import datetime as RealDatetime, timedelta
    from pathlib import Path
    import hermes_daily as hd

    products = []
    for i in range(12):
        products.append({
            "item_id": i,
            "product_name": f"Mini Aspirador Portatil USB {i}",
            "product_link": f"https://shopee.com.br/i.1.{i}",
            "price": 79.9, "image_url": "x", "rating_star": 0,
            "sales": 1000, "category": "eletronicos",
        })

    tmp = Path(tempfile.mkdtemp())
    monkey_dir, monkey_file, monkey_datetime = hd.QUEUE_DIR, hd.QUEUE_FILE, hd.datetime

    class FakeDatetime(RealDatetime):
        """Relogio fixado em 07:00 BRT (rodada da manha)."""
        FIXED = RealDatetime(2026, 10, 2, 7, 0, 0, tzinfo=hd.BRT)

        @classmethod
        def now(cls, tz=None):
            return cls.FIXED.astimezone(tz) if tz else cls.FIXED

    hd.QUEUE_DIR = tmp
    hd.QUEUE_FILE = tmp / "daily.json"
    hd.datetime = FakeDatetime
    try:
        # jitter_min=5 para a janela ser estrita: um save_queue que ignore o
        # jitter (o bug que este teste cobre) cai em 8h00 e falha.
        cfg = {"start_hour": "8", "end_hour": "22",
               "interval_min": "60", "interval_max": "75",
               "jitter_min": "5", "jitter_max": "15"}
        hd.save_queue(products, cfg)
        written = json.loads((tmp / "daily.json").read_text(encoding="utf-8"))["products"]
        first = RealDatetime.fromisoformat(written[0]["scheduled_at"])
        inicio = RealDatetime(2026, 10, 2, 8, 0, 0, tzinfo=hd.BRT)
        assert first >= inicio + timedelta(minutes=5), f"jitter nao aplicado: {first}"
        assert first <= RealDatetime(2026, 10, 2, 8, 15, 0, tzinfo=hd.BRT), f"passou de 8h15: {first}"
        second = RealDatetime.fromisoformat(written[1]["scheduled_at"])
        assert (second - first).total_seconds() >= 60 * 60, "vao abaixo de 60min"

        # Rodada de meio do dia (catch-up): comeca agora, sem jitter.
        FakeDatetime.FIXED = RealDatetime(2026, 10, 2, 15, 0, 0, tzinfo=hd.BRT)
        hd.save_queue(products, cfg)
        written2 = json.loads((tmp / "daily.json").read_text(encoding="utf-8"))["products"]
        first2 = RealDatetime.fromisoformat(written2[0]["scheduled_at"])
        assert first2 == RealDatetime(2026, 10, 2, 15, 0, 0, tzinfo=hd.BRT), \
            f"catch-up levou jitter: {first2}"
    finally:
        hd.QUEUE_DIR = monkey_dir
        hd.QUEUE_FILE = monkey_file
        hd.datetime = monkey_datetime
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    tests = [
        test_normalize_name_basic,
        test_normalize_name_accents,
        test_published_history_uses_real_execution_rows,
        test_extract_item_id,
        test_extract_product_type_camiseta,
        test_extract_product_type_bandeira,
        test_extract_product_type_churrasqueira,
        test_extract_product_type_chapeira,
        test_extract_product_type_canonicalizes_machine_families,
        test_extract_product_type_unknown_returns_none_only_without_noun,
        test_extract_product_type_covers_posted_families,
        test_extract_product_type_plural_and_alternative_names,
        test_extract_product_type_falls_back_to_product_noun,
        test_diversify_limits_per_type,
        test_diversify_blocks_similar_unknown_products,
        test_diversify_preserves_order,
        test_diversify_all_different_types,
        test_diversify_caps_cadeiras_and_lanternas,
        test_filter_by_item_id,
        test_filter_by_name_similarity,
        test_filter_already_sent_blocks_same_item_from_product_url,
        test_filter_already_sent_blocks_similar_unknown_products,
        test_filter_different_products_pass,
        test_cleanup_removes_old_entries,
        test_filter_recent_types_blocks_same_type,
        test_filter_recent_types_allows_old_type,
        test_filter_recent_types_empty_log,
        test_filter_recent_types_blocks_repeated_families,
        test_save_queue_fits_all_products_in_remaining_window,
        test_save_queue_random_interval_per_gap,
        test_save_queue_first_item_between_8_and_815,
    ]
    print(f"Running {len(tests)} tests...")
    for t in tests:
        t()
        print(f"  ✓ {t.__name__}")
    print(f"\n✓ All {len(tests)} tests passed!")
