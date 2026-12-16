#!/usr/bin/env python3
"""Curadoria Inteligente — camada entre a busca e a fila de publicacao.

O pipeline (hermes_daily.py) encontra candidatos. Este modulo responde
"vale a pena mostrar este produto?" antes de qualquer publicacao.

Regra de honestidade (secao 41 do documento): NUNCA inventa dado. A API
oficial de afiliado (productOfferV2) devolve apenas nome, preco, UMA imagem,
link, vendas e nome da loja. Nao existem nota do produto, nota do vendedor
nem contagem de imagens — os criterios que dependem disso sao pontuados com
o que existe e a CONFIANCA cai, para uma avaliacao com pouco dado nao ser
tratada como precisa.
"""
import json, os, re, unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path

BRT = timezone(timedelta(hours=-3))

CURATION_FILE = Path(os.environ.get("HERMES_QUEUE_DIR", "/docker/hermes-queue")) / "curation.json"


def extract_item_id(url):
    """ID numérico do produto a partir da URL da Shopee.

    Mora aqui (e não em hermes_daily) porque a curadoria precisa dela para
    saber o que já foi publicado sem importar o módulo que a importa.
    """
    url = url or ""
    m = re.search(r"(?:i\.|/product/)(\d+)[./](\d+)", url)
    return int(m.group(2)) if m else None

# ── Pesos (secao 6). Configuraveis via curation_weights; se a soma nao for
# 100 os pesos sao normalizados, entao um total errado nao quebra a nota.
DEFAULT_WEIGHTS = {
    "utility": 20, "innovation": 20, "visual": 15,
    "social": 15, "reputation": 15, "value": 10, "ad_quality": 5,
}
# Maximo de cada criterio — normaliza o bruto antes de aplicar o peso.
# Precisa casar com as funcoes _score_* (ex. utilidade vale 0..20).
CRITERIA_MAX = dict(DEFAULT_WEIGHTS)
CRITERIA_LABELS = {
    "utility": "Utilidade pratica",
    "innovation": "Inovacao ou diferencial",
    "visual": "Apelo visual",
    "social": "Potencial para redes sociais",
    "reputation": "Reputacao e avaliacoes",
    "value": "Custo-beneficio",
    "ad_quality": "Qualidade do anuncio",
}

# ── Filtros (secao 4) ──
DEFAULT_BLOCKED_CATEGORIES = [
    "alimentos", "doces", "salgadinhos", "bebidas", "supermercado",
    "descartaveis", "roupas basicas", "meias", "higiene comum",
    "material escolar", "bijuterias", "guarda chuva", "sem diferencial",
]
DEFAULT_BLOCKED_KEYWORDS = [
    "pururuca", "torresmo", "salgadinho", "bala", "pirulito",
    "refrigerante", "guarda chuva comum", "meia", "cueca",
    "papel higienico", "detergente", "sabao em po",
]

# ── Categorias/ palavras prioritarias (secao 5 e 22) ──
DEFAULT_PRIORITY_CATEGORIES = [
    "eletronicos", "gadgets", "casa inteligente", "automacao residencial",
    "eletrodomesticos", "eletroportateis", "iluminacao led", "home office",
    "acessorios gamer", "audio", "organizacao inteligente",
    "utilidades domesticas", "cozinha pratica", "ferramentas",
    "automotivo",
]
DEFAULT_PRIORITY_KEYWORDS = [
    "smart", "automatico", "wifi", "bluetooth", "recarregavel", "sensor",
    "portatil", "digital", "led", "rgb", "sem fio", "inteligente",
    "touch", "multifuncional", "compacto", "dobravel",
]
DEFAULT_PRIORITY_BONUS = 10

# Palavras que sugerem utilidade real (7.1)
_UTILITY_WORDS = [
    "aspirador", "compressor", "balanca", "suporte", "dispenser", "carregador",
    "camera", "organizador", "fritadeira", "cafeteira", "liquidificador",
    "mixer", "batedor", "seladora", "parafusadeira", "furadeira", "aliclate",
    "multimetro", "medidor", "termometro", "higrometro", "luminaria", "abajur",
    "refletor", "holofote", "tomada", "interruptor", "adaptador", "hub",
    "teclado", "mouse", "mousepad", "headset", "caixa de som", "projetor",
    "monitor", "cooler", "dock", "power bank", "bateria", "fonte",
    "estabilizador", "filtro de linha", "umidificador", "purificador",
    "ventilador", "circulador", "exaustor", "coador", "processador",
    "triturador", "ralador", "cortador", "abridor", "espremedor", "selador",
    "recipiente", "pote", "porta", "suporte", "prateleira", "gaveta",
    "cabo", "extensao", "carregador sem fio", "repetidor", "roteador",
    "pendrive", "ssd", "cartao de memoria", "microfone", "amplificador",
    # medido em 03/10 nos 207 candidatos a 1-15 pts de passar: estas
    # palavras identificam produto util e o motor zerava 'utility' por nao
    # conhece-las (faltavam 10.6 dos 20 pontos, o maior buraco).
    "varredora", "esfregao", "robo", "robotico", "vigilancia", "seguranca",
    "monitoramento", "filmadora", "gravador", "campainha", "interfone",
    "fechadura", "fechadura eletronica", "torneira", "chuveiro", "aquecedor",
    "boiler", "pressurizador", "bomba", "valvula", "conexao", "engate",
    "mangueira", "esguicho", "pulverizador", "regador", "pressao",
    "escrivaninha", "apoio", "banqueta", "escada", "cadeado", "trilho",
    "corredica", "puxador", "porta treco", "cesto", "cesta", "escada",
    "maquina", "maquina de", " seladora", "embaladora", "enchedora",
    "seladora a vacuo", "selador", "cortador de", "fatiador", "moedor",
    "moedor de", "torradeira", "sanduicheira", "chapa", "grill", "grelha",
    "panela", "panela de", "fervedor", "jarra", "garrafa termica", "squeeze",
    "coqueteleira", "porta comprimido", "porta remedio", "caixa termica",
    "mochila termica", "bolsa termica", "cooler termico", "caixa organizadora",
    "divisoria", "colmeia", "suporte veicular", "suporte de celular",
    "carregador veicular", "inversor", "transformador", "adaptador veicular",
    "medidor de pressao", "calibrador", "manometro", "compressor de ar",
    "bomba de ar", "enchimento", "macaco", "macaco hidraulico", "chave de roda",
    "guincho", "cabo de bateria", "carregador de bateria", "socorrista",
    "extintor", "luz de emergencia", "lanterna", "farolete", "sinalizador",
    "triangulo", "cone", "fita refletiva", "capa de", "protetor de",
    "forracao", "tapete automotivo", "capa de banco", "organizador de porta",
    "porta malas", "cinta", "amortecedor", "vedacao", "silicona",
    # nao estavam e custaram 11 aprovados depois da correcao de substring
    # ( impressora, eletrico, cooktop — 0 hits de utilidade )
    "impressora", "eletrico", "eletrica", "cooktop", "fogao", "forno",
    "air fryer", "fritadeira", "sanduicheira", "tostador", "aquecedor",
    "churrasqueira", "grelha", "grill",
    # Familias fora de gadget/eletronica. Medido no pool de 30 buscas novas:
    # sem elas "secador", "pote hermetico", "kit de ferramentas" e "mangueira"
    # travavam em 51-61 e a familia inteira ficava sem um aprovado.
    "aparador", "tatica", "camping", "notebook", "ovos", "cozedor", "geladeira",
    "bebedouro", "comedouro", "cadeira", "armario", "depilador", "mop", "rodo",
    "vassoura", "guarda roupa", "cabide", "gancho", "trena", "alicate",
    "secador", "prancha", "escova", "massageador", "faixa", "corda", "mamadeira",
    "esterilizador", "irrigador", "tapete", "cortina", "pet", "gato", "cachorro",
    "brinquedo", "praia", "pesca", "piquenique", "cozinha", "jardim",
    "removedor de pelos",
    # 14/10: substantivos das familias que as buscas novas trazem e que NAO
    # estavam em dicionario nenhum — sem eles o motor zera utilidade e o item
    # trava em 60-69 ("review"). Medido no pool de 5.984 itens: 13,1% -> 16,4%
    # de aprovados e familias livres de 42 para 101 (com a familia por posicao).
    # E a mesma correcao de 11/10: criterio que nao conhece a familia pontua 0.
    "alarme", "varal", "lixeira", "copo", "radio", "soprador", "canivete",
    "barraca", "drone", "escada", "cofre", "sapateira", "cabideiro", "bandeja",
    "manta", "relogio", "espelho", "travesseiro", "colchao", "chaleira",
    "descascador", "frasco", "gazebo", "maleta", "tempero", "pedal", "difusor",
    "copo termico", "power bank", "gimbal", "gamepad", "patinete", "tripe",
    "janela", "parede", "agua", "dental",
    # 04/11: familias novas da rodada de gama (mesma regra: sem o substantivo
    # o criterio zera e a familia nao passa da nota)
    "ferro", "webcam", "anel", "amolador", "mochila", "casinha", "cama",
    "carrinho", "pipoca", "gelo", "natal", "walkie", "smartwatch",
]
# Palavras que sugerem inovacao/diferencial (7.2)
_INNOVATION_WORDS = [
    "smart", "wifi", "bluetooth", "sem fio", "recarregavel", "sensor",
    "automatico", "digital", "touch", "inteligente", "alexa", "google home",
    "controle remoto", "programavel", "timer", "cronometro",
    "multifuncional", "3 em 1", "2 em 1", "portatil", "mini", "compacto",
    "dobravel", "retratil", "articulado", "giratorio", "magnetico",
    "infravermelho", "ultrassonico", "vacuometro", "ionizador", "uv",
    "ozonio", "esterilizador", "a prova", "resistente", "impermeavel",
    "antiderrapante", "ergonomico", "silencioso", "turbo", "vortex",
    # diferenciais que aparecem nos titulos das familias novas
    "ajustavel", "universal", "solar", "expansivel", "telescopico", "isolado",
    # 04/11: diferencial das mochilas/bolsas novas
    "antifurto",
]
# Palavras que sugerem bom resultado em foto/video (7.3).
# So led/rgb/projeto nao basta: eram os produtos uteis do dia a dia que
# zeravam neste criterio (seladora, aspirador, ventilador, carregador — 4 de 8
# nomes reais da Shopee). Demonstracao e antes/depois contam como apelo.
_VISUAL_WORDS = [
    "led", "rgb", "luminaria", "lampada", "abajur", "luz", "brilho", "neon",
    "projetor", "holofote", "refletor", "retroiluminado", "colorido",
    "transparente", "decorativo", "decoracao", "ambientacao", "galaxia",
    "estrela", "lua", "efeito", "painel", "cenario", "luminoso", "cromado",
    "espelhado", "vintage", "retro", "cubo", "piramide", "arco", "3d",
    # demonstracao / transformacao — o que da video curto
    "automatico", "sensor", "touch", "portatil", "compacto", "dobravel",
    "magnetico", "articulado", "giratorio", "multifuncional", "2 em 1",
    "3 em 1", "4 em 1", "sem fio", "recarregavel", "seladora", "triturador",
    "cortador", "fatiador", "liquidificador", "aspirador", "ventilador",
    "compressor", "fritadeira", "air fryer", "balanca", "dispenser",
    "organizador", "suporte", "projetor", "camara", "camera",
    # demonstram bem em video curto — mesma regra que pos seladora/aspirador aqui
    "solar", "lanterna", "massageador", "mop", "rodo", "cooler", "caixa termica",
    "cadeira", "garrafa", "aparador", "secador", "escova", "pistola",
    "removedor de pelos", "geladeira", "bolinha",
    # 14/10: familias novas que demonstram bem em video curto (mesma regra que
    # pos seladora/aspirador aqui em cima) — sem elas o criterio visual ficava
    # zerado e a familia nova nao passava da nota.
    "varal", "lixeira", "alarme", "espelho", "relogio", "copo", "chaleira",
    "manta", "drone", "gamepad", "radio", "gazebo", "colchao", "travesseiro",
    "bandeja",
    # 04/11: familias novas da rodada de gama (mesma regra que pos 14/10)
    "ferro", "webcam", "anel", "amolador", "mochila", "casinha", "cama",
    "carrinho", "pipoca", "gelo", "natal", "walkie", "smartwatch",
]
# Palavras que pedem atencao em rede social (7.4).
# A lista original era so marketing ('viral', 'tiktok', 'promocao') — nenhum
# titulo real da Shopee tem essas palavras, entao o criterio so era preenchido
# pelo volume e a metade 'palavra' nunca era usada. As palavras abaixo sao o
# que um nome real de produto sinaliza como curiosidade/demonstracao.
_SOCIAL_WORDS = [
    "viral", "tiktok", "reels", "inusitado", "diferente", "incrivel",
    "surpreendente", "voce nao vai acreditar", "ninguem te contou",
    "segredo", "truque", "hack", "revolucionario", "inedito", "lancamento",
    "novidade", "promocao", "oferta", "desconto", "barato",
    # demonstracao / curiosidade — o que faz a pessoa parar o scroll
    "automatico", "sensor", "inteligente", "3 em 1", "2 em 1", "4 em 1",
    "multifuncional", "sem fio", "recarregavel", "portatil", "compacto",
    "mini", "dobravel", "magnetico", "articulado", "touch", "projetor",
    "galaxia", "estrela", "lua", "neon", "rgb", "3d", "camera", "visao noturna",
    # curiosidade por familia (o nome real sinaliza o que para o scroll)
    "pet", "gato", "cachorro", "bebe", "praia", "camping", "pesca",
    "piquenique", "cozinha", "jardim",
    # 14/10: curiosidade que as buscas novas trazem (drone/gamer param o scroll)
    "drone", "gamer",
    # 04/11: natal para o scroll (luzes de natal em novembro)
    "natal",
]
_SPAM_WORDS = [
    "frete gratis", "promocao imperdivel", "oportunidade unica",
    "corra aproveite", "ultimas unidades", "liquidacao total",
]

_STATUS_ORDER = ["discovered", "analyzing", "approved", "priority", "review", "rejected", "queued", "scheduled", "published"]


def _norm(text):
    n = unicodedata.normalize("NFD", (text or "").lower())
    n = "".join(c for c in n if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9 ]", " ", n)


# Palavras que nao distinguem um produto de outro: o Shopee enche o titulo com
# elas e dois anuncios do MESMO item ficariam com Jaccard alto so por isso.
_SIM_STOP = {
    "produto", "novo", "original", "importado", "kit", "uno", "promocao",
    "oferta", "frete", "gratis", "barato", "top", "envio", "imediato",
    "lancamento", "exclusivo", "ofertao", "queima", "estoque", "limitado",
}


def _sig_tokens(name):
    """Palavras que identificam o produto (sem entulho de marketing)."""
    return {p for p in _norm(name).split() if len(p) >= 4 and p not in _SIM_STOP}


def same_product_name(a, b, threshold=0.6):
    """True when two marketplace titles describe the same product identity."""
    return _similarity(_sig_tokens(a), _sig_tokens(b)) >= threshold


def _similarity(a, b):
    """1.0 = mesmo produto, 0.0 = nada a ver.

    Coeficiente de sobreposicao (|intersecao| / min(|a|,|b|)), nao Jaccard:
    a Shopee abrevia o titulo do MESMO item ("...Automotivo Casa Sem Fio" vs
    "...Carro Recarregavel"), e Jaccard punia o mais curto — o par identico
    media 0.625-0.667 enquanto produtos de tipos diferentes media 0.11-0.29.
    """
    if not a or not b:
        return 0.0
    return len(a & b) / min(len(a), len(b))


def _has_any(text, words):
    return any(w in text for w in words)


def _count_hits(text, words):
    # palavra inteira, como em blocked_reason: substring fazia "porta" casar
    # dentro de "portatil" (e "bala" dentro de "balanca"), dando ponto de
    # utilidade para produto que nao tem o item. Mesma regra dos dois lados.
    # dict.fromkeys: palavra repetida na lista contava duas vezes (havia 8
    # duplicadas em _UTILITY_WORDS) e inflava o criterio em 6 pontos.
    return sum(1 for w in dict.fromkeys(words) if _contains_word(text, w))


# ── Configuracao (vem de /api/hermes/config como string) ──

def _as_list(raw, fallback):
    """Aceita lista JSON, lista separada por virgula/newline, ou vazio."""
    if raw is None or raw == "":
        return list(fallback)
    if isinstance(raw, list):
        return [str(x).strip() for x in raw if str(x).strip()]
    text = str(raw).strip()
    if text.startswith("["):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                return [str(x).strip() for x in parsed if str(x).strip()]
        except Exception:
            pass
    items = [i.strip() for i in re.split(r"[,\n]+", text) if i.strip()]
    return items or list(fallback)


def load_curation_config(cfg):
    """Normaliza a config do app. Aceita o dict do /api/hermes/config."""
    cfg = cfg or {}
    weights = dict(DEFAULT_WEIGHTS)
    raw_w = cfg.get("curation_weights", "")
    if raw_w:
        try:
            parsed = json.loads(raw_w) if isinstance(raw_w, str) else raw_w
            for k in weights:
                v = parsed.get(k)
                if isinstance(v, (int, float)) and v > 0:
                    weights[k] = float(v)
        except Exception:
            pass

    def num(key, fallback, cast=int):
        try:
            return cast(cfg.get(key, fallback))
        except (TypeError, ValueError):
            return fallback

    return {
        "enabled": str(cfg.get("curation_enabled", "true")) != "false",
        "simulation": str(cfg.get("curation_simulation", "false")) == "true",
        "autopublish": str(cfg.get("curation_autopublish", "true")) != "false",
        "min_score": num("curation_min_score", 70),
        "priority_score": num("curation_priority_score", 80),
        "review_score": num("curation_review_score", 60),
        "below_action": str(cfg.get("curation_below_action", "review")),
        "blocked_action": str(cfg.get("curation_blocked_action", "reject")),
        "repeat_days": num("curation_repeat_days", 30),
        "dup_threshold": num("curation_dup_threshold", 0.6, float),
        "blocked_categories": _as_list(cfg.get("curation_blocked_categories"), DEFAULT_BLOCKED_CATEGORIES),
        "blocked_keywords": _as_list(cfg.get("curation_blocked_keywords"), DEFAULT_BLOCKED_KEYWORDS),
        "priority_categories": _as_list(cfg.get("curation_priority_categories"), DEFAULT_PRIORITY_CATEGORIES),
        "priority_keywords": _as_list(cfg.get("curation_priority_keywords"), DEFAULT_PRIORITY_KEYWORDS),
        "weights": weights,
    }


# ── Filtros rigidos (secao 4) ──

def _contains_word(haystack: str, needle: str) -> bool:
    """Palavra inteira, nao substring.

    `needle in haystack` fazia "bala" (doce) casar dentro de "balanca"
    (balança digital, produto ótimo) e "detergente" dentro de títulos legítimos
    — a rodada de 02/10 abortou com 0 aprovados por isso. Com palavra inteira,
    "guarda chuva" ainda pega e "balança" passa.
    """
    if not needle:
        return False
    return re.search(rf"(?<![a-z0-9]){re.escape(needle)}(?![a-z0-9])", haystack) is not None


def blocked_reason(product, config):
    """Retorna o motivo do bloqueio ou None."""
    title = _norm(product.get("product_name", ""))
    category = _norm(product.get("category", ""))
    for kw in config["blocked_keywords"]:
        if _contains_word(title, _norm(kw)):
            return f"Palavra bloqueada: {kw}"
    for cat in config["blocked_categories"]:
        c = _norm(cat)
        if c and (_contains_word(category, c) or _contains_word(title, c)):
            return f"Categoria bloqueada: {cat}"
    return None


# ── Pontuacao (secao 6 e 7) ──

def _score_utility(name):
    return min(20, 6 * _count_hits(name, _UTILITY_WORDS))


def _score_innovation(name):
    return min(20, 5 * _count_hits(name, _INNOVATION_WORDS))


def _score_visual(name):
    return min(15, 4 * _count_hits(name, _VISUAL_WORDS))


def _score_social(name, sales):
    hits = _count_hits(name, _SOCIAL_WORDS)
    base = min(8, hits * 2)
    # O teto antigo era 7 pontos de volume, entao o criterio inteiro NAO passava
    # de 7/15 sem palavra viral — 8 dos 15 ficavam inalcancaveis para qualquer
    # nome real da Shopee. Volume de vendas e o unico sinal social que a API
    # entrega, entao ele precisa poder preencher o criterio.
    if sales >= 5000:
        volume = 9
    elif sales >= 1000:
        volume = 7
    elif sales >= 200:
        volume = 5
    elif sales >= 20:
        volume = 3
    else:
        volume = 0
    return min(15, base + volume)


def _score_reputation(sales):
    # Sem nota do produto/vendedor, vendas e o unico proxy honesto.
    if sales >= 5000:
        return 15
    if sales >= 1000:
        return 12
    if sales >= 300:
        return 9
    if sales >= 100:
        return 6
    if sales >= 10:
        return 3
    if sales > 0:
        return 1
    return 0


def _score_value(price):
    if price <= 0:
        return 0
    if 15 <= price <= 200:
        return 10
    if price < 15:
        return 6
    if price <= 400:
        return 7
    if price <= 800:
        return 4
    return 2


def _score_ad_quality(product):
    score = 0
    title = product.get("product_name", "")
    if product.get("image_url"):
        score += 2
    if 25 <= len(title) <= 90:
        score += 1.5
    if title and not _has_any(_norm(title), _SPAM_WORDS):
        score += 1.5
    return score


def score_product(product, config):
    """Nota 0-100 + confianca + motivos + detalhamento."""
    name = _norm(product.get("product_name", ""))
    price = float(product.get("price") or 0)
    sales = int(product.get("sales") or 0)

    raw = {
        "utility": _score_utility(name),
        "innovation": _score_innovation(name),
        "visual": _score_visual(name),
        "social": _score_social(name, sales),
        "reputation": _score_reputation(sales),
        "value": _score_value(price),
        "ad_quality": _score_ad_quality(product),
    }

    # Nota = soma de (raw/maximo_do_criterio x peso). O `raw` de cada criterio
    # ja esta na propria escala do criterio (ex. utilidade vale 0..20), entao
    # multiplicar pelo peso sem normalizar pelo maximo daria notas absurdas.
    weights = config["weights"]
    total_weight = sum(weights.values()) or 100
    weighted = sum(
        raw[k] / CRITERIA_MAX[k] * weights[k]
        for k in weights
        if k in CRITERIA_MAX
    )
    score = int(round(max(0, min(100, weighted / total_weight * 100))))

    # Bonus editorial por categoria/palavra prioritaria (secao 5).
    # UM bonus so, o maior dos dois: categoria e palavra de tecnologia quase
    # sempre vêm juntas no mesmo produto, e somar os dois (10 + 5) empurrava
    # nota maxima deixava de separar bom de excelente.
    reasons = []
    category = _norm(product.get("category", ""))
    cat_bonus = DEFAULT_PRIORITY_BONUS if _has_any(
        category, [_norm(c) for c in config["priority_categories"]]
    ) else 0
    word_bonus = 5 if _has_any(
        name, [_norm(k) for k in config["priority_keywords"]]
    ) else 0
    bonus = max(cat_bonus, word_bonus)
    if cat_bonus >= word_bonus and cat_bonus:
        reasons.append(f"+ Categoria prioritaria ({product.get('category', '')})")
    elif word_bonus:
        reasons.append("+ Palavra de tecnologia/diferencial")

    score = int(round(max(0, min(100, score + bonus))))

    # Motivos legiveis (secao 10)
    if raw["utility"] >= 12:
        reasons.append("+ Alta utilidade pratica")
    elif raw["utility"] <= 2:
        reasons.append("- Baixa utilidade aparente")
    if raw["innovation"] >= 12:
        reasons.append("+ Produto tecnologico / com diferencial")
    if raw["visual"] >= 8:
        reasons.append("+ Bom apelo visual")
    elif raw["visual"] == 0:
        reasons.append("- Sem apelo visual evidente")
    if raw["social"] >= 12:
        reasons.append("+ Forte potencial para video curto")
    if raw["reputation"] >= 12:
        reasons.append(f"+ Muitas vendas ({sales:,})".replace(",", "."))
    elif sales == 0:
        reasons.append("- Sem vendas registradas")
    if raw["value"] >= 9:
        reasons.append("+ Bom custo-beneficio")

    # Confianca (secao 9) — cai a cada dado que a API nao entrega.
    confidence = 100
    if price <= 0:
        confidence -= 5
    if sales <= 0:
        confidence -= 20
    if not product.get("image_url"):
        confidence -= 10
    if not category:
        confidence -= 5
    confidence -= 15  # nota do produto/vendedor nao existe na API de afiliado
    confidence = max(0, min(100, confidence))

    return {
        "score": score,
        "confidence": confidence,
        "breakdown": {k: round(v, 1) for k, v in raw.items()},
        "reasons": reasons,
    }


def classify(score, config):
    """Status editorial (secao 8)."""
    if score >= config["priority_score"]:
        return "priority"
    if score >= config["min_score"]:
        return "approved"
    if score >= config["review_score"]:
        return "review"
    return "rejected"


def approved_up_to(all_verdicts, pool, target, max_per_type=1, type_of=None, blocked_types=None, duplicate_threshold=0.6):
    """Brusos da API dos aprovados, na ordem do pool, ate `target` itens.

    O pool chega aqui ja entrelacado por categoria (interleave_by_category) e o
    diversify ja limitou 1 por tipo. Esta funcao repete o teto porque o pool
    agora e grande (~868 itens): um tipo desconhecido em `_PRODUCT_TYPES`
    escapava do diversify e enchia a fila — foi o que pos 4 caixas de som nos
    12 aprovados de 02/10.

    Se nao houver aprovados suficientes para encher a fila com o teto, ele e
    relaxado (fila cheia com repeticao e melhor que fila vazia), mas nunca
    tendo opcao diferente disponivel.
    """
    if type_of is None:
        # import local: hermes_daily importa curation, nao o contrario
        from hermes_daily import extract_product_type
        type_of = extract_product_type

    approved = set(c["item_id"] for c in all_verdicts
                   if c["status"] in ("priority", "approved"))
    # ordem do pool preserva o entrelacamento de categorias
    ordered = [p for p in pool if p.get("item_id") in approved]

    counts = {}
    blocked_types = set(blocked_types or ())
    chosen = []
    chosen_names = []
    for p in ordered:
        name = p.get("product_name", "")
        if any(same_product_name(name, kept, duplicate_threshold) for kept in chosen_names):
            continue
        ptype = type_of(name)
        if ptype in blocked_types:
            continue
        if ptype is not None:
            counts[ptype] = counts.get(ptype, 0) + 1
            if counts[ptype] > max_per_type:
                continue
        chosen.append(p)
        chosen_names.append(name)
        if len(chosen) >= target:
            return chosen

    # Sobraram aprovados barrados pelo teto com a fila ainda incompleta: sao
    # produtos de um tipo que ja entrou. Encher com eles desfaz a
    # diversidade, que e o objetivo desta regra — a fila sai com 7 em vez de
    # 11, e o alvo de 12 e atingido pelo tamanho do pool (per_source), nao
    # repetindo tipo.
    return chosen


def backlog_from_state(state, sent_log, exclude_urls, target, blocked_types=None, duplicate_threshold=0.6):
    """Aprovados de rodadas anteriores que ainda nao entraram em fila.

    Sem isso, cada rodada só enxerga o próprio pool: num dia em que a busca
    rende pouco (ou muito já foi consumido), a fila sai com 1-2 produtos
    havendo dezenas de aprovados esperando no curation.json — foi o que
    aconteceu em 02/10, com 64 aprovados encalhados e a fila saindo pela
    metade.

    O candidato já carrega tudo que `/api/execute` consome (url, name, price,
    image, sales), então não precisa do bruto da API de volta.
    """
    from hermes_daily import extract_product_type
    ja_publicados = {extract_item_id(e.get("url", "")) for e in sent_log}
    ja_publicados.discard(None)
    nomes_publicados = [e.get("nome", "") for e in sent_log if e.get("nome")]
    usados = set(exclude_urls)

    out = []
    vistos_tipo = set(blocked_types or ())
    for c in sorted(state.get("candidates", []),
                    key=lambda x: -(x.get("score") or 0)):
        if len(out) >= target:
            break
        if c.get("status") not in ("approved", "priority"):
            continue
        if not c.get("url") or c["url"] in usados:
            continue
        item_id = extract_item_id(c["url"])
        if item_id is not None and item_id in ja_publicados:
            continue
        if any(same_product_name(c.get("name", ""), nome, duplicate_threshold) for nome in nomes_publicados):
            continue
        # mesmo teto da selecao principal: 1 por tipo, se o tipo for conhecido
        ptype = extract_product_type(c.get("name", ""))
        if ptype is not None:
            if ptype in vistos_tipo:
                continue
            vistos_tipo.add(ptype)
        out.append({
            "item_id": item_id or 0,
            "product_name": c.get("name", "Sem nome"),
            "product_link": c["url"],
            "price": c.get("price", 0),
            "image_url": c.get("image", ""),
            "rating_star": 0,
            "sales": c.get("sales", 0),
            "category": c.get("category", ""),
        })
        usados.add(c["url"])
    return out


def curate(products, config, source_of=None):
    """Avalia uma lista de candidatos. Retorna (aprovados, todos)."""
    results = []
    for p in products:
        blocked = blocked_reason(p, config)
        if blocked:
            verdict = {
                "score": 0,
                "confidence": 100,
                "breakdown": {},
                "reasons": [f"- {blocked}", "- Nao passa pelos filtros de exclusao"],
            }
            status = config["blocked_action"] if config["blocked_action"] in ("rejected", "review") else "rejected"
        else:
            verdict = score_product(p, config)
            status = classify(verdict["score"], config)
            # Abaixo da nota minima a acao e configuravel (secao 19).
            if status == "rejected" and config["below_action"] == "review":
                status = "review"
            elif status == "rejected" and config["below_action"] == "history":
                status = "rejected"

        results.append({
            "item_id": p.get("item_id"),
            "name": p.get("product_name", "Sem nome"),
            "url": p.get("product_link", ""),
            "category": p.get("category", ""),
            "price": p.get("price", 0),
            "image": p.get("image_url", ""),
            "sales": p.get("sales", 0),
            "source": (source_of or {}).get(p.get("item_id"), p.get("category", "")),
            "discovered_by": p.get("discovered_by", ""),
            "status": status,
            "score": verdict["score"],
            "confidence": verdict["confidence"],
            "breakdown": verdict["breakdown"],
            "reasons": verdict["reasons"],
            "analyzed_at": datetime.now(BRT).isoformat(),
        })

    allowed = {"priority", "approved"} if config["autopublish"] else {"priority"}
    # Sem auto-publicacao, nada entra na fila sozinho: so o prioritario.
    passed = [r for r in results if r["status"] in allowed]
    return passed, results


# ── Estado persistido (telas do painel) ──

def load_state():
    if not CURATION_FILE.exists():
        return {"candidates": []}
    try:
        data = json.loads(CURATION_FILE.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or not isinstance(data.get("candidates"), list):
            return {"candidates": []}
        return data
    except Exception:
        return {"candidates": []}


# Status que NAO sao persistidos: rejeitado e revisao nao tem uso no painel
# (o usuario pediu a remocao das duas abas) e eram 866 dos 930 candidatos —
# o curation.json vivia com ~1 MB e a tela carregava tudo para nada.
# O log diario (hermes_daily.log) continua registrando o veredito de cada
# produto, entao a informacao nao se perde; so o estado enxuga.
_PERSISTED_STATUS = frozenset({"priority", "approved"})


def _persistable(state):
    """Estado sem rejeitados nem revisao (decisao do usuario, 03/10)."""
    return {"candidates": [c for c in state.get("candidates", [])
                           if c.get("status") in _PERSISTED_STATUS]}


def save_state(state):
    CURATION_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp = CURATION_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(_persistable(state), ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(CURATION_FILE)


def upsert_candidates(state, new_candidates, dup_threshold=None):
    """Junta candidatos novos ao estado, preservando decisao manual anterior.

    Chave primaria e a URL; produto equivalente (titulo parecido, outro link)
    nao entra duplicado — a Shopee devolve URLs diferentes para o mesmo item
    (vendedores/campanhas distintas) e o aprovado virava 7 mini aspiradores.

    Diferente do url diferente: se o mesmo produto tem duas URLs, entra o de
    maior nota (ou o primeiro, se igual) — as outras URLs sao descartadas.
    """
    if dup_threshold is None:
        dup_threshold = load_curation_config({}).get("dup_threshold", 0.6)
    by_url = {}
    for c in state.get("candidates", []):
        if c.get("url"):
            by_url[c["url"]] = c

    # assinatura dos candidatos que JA estao no estado (aprovados/prioritarios):
    # eh contra eles que o novo compara, para nao duplicar no estoque.
    guardados = [_sig_tokens(c.get("name")) for c in by_url.values() if c.get("name")]

    for c in new_candidates:
        url = c.get("url")
        old = by_url.get(url)
        if old and old.get("manual_decision"):
            # Decisao do admin manda: nao reavalia por cima.
            c["status"] = old["status"]
            c["rejected_by"] = old.get("rejected_by")
            c["feedback"] = old.get("feedback")

        if url and url in by_url:
            # mesmo produto pela mesma URL: mantem o de maior nota
            if (old and not old.get("manual_decision")
                    and (c.get("score") or 0) <= (old.get("score") or 0)):
                continue

        sig = _sig_tokens(c.get("name"))
        if sig and any(_similarity(sig, g) >= dup_threshold for g in guardados):
            # produto equivalente ja guardado: nao duplica no estado
            continue

        if url:
            by_url[url] = c
        if sig:
            guardados.append(sig)

    state["candidates"] = list(by_url.values())
    return state
