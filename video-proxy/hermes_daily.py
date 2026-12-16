#!/usr/bin/env python3
"""Hermes Daily v2 - Pesquisa por categorias, salva fila para o app consumir"""
import json, os, re, sys, time, hashlib, requests, random
from datetime import datetime, timedelta, timezone
from pathlib import Path

BRT = timezone(timedelta(hours=-3))
SCRIPT_DIR = Path(__file__).parent
SENT_LOG = SCRIPT_DIR / "enviados_log.json"
LOG_FILE = SCRIPT_DIR / "hermes_daily.log"
QUEUE_DIR = Path("/docker/hermes-queue")
QUEUE_FILE = QUEUE_DIR / "daily.json"

APP_ID = os.environ.get("SHOPEE_APP_ID", "18338601001")
SECRET = os.environ.get("SHOPEE_SECRET", "SHOPEE-SECRET-REMOVED")
APP_URL = os.environ.get("APP_URL", "https://example.com")
CONFIG_URL = f"{APP_URL}/api/hermes/config"
GQL_ENDPOINT = "https://open-api.affiliate.shopee.com.br/graphql"

PRODUCTS_PER_DAY = int(os.environ.get("HERMES_PRODUCTS_PER_DAY", "15"))
# Alvo da fila diaria com curadoria ligada: a nota filtra, e com pool
# pequeno sobravam 2 produtos. Pesquisa-se o pool inteiro e a fila e
# preenchida com os aprovados ate este alvo.
CURATION_TARGET = 12

_config_cache = None


def log(msg, level="INFO"):
    ts = datetime.now(BRT).strftime("%Y-%m-%d %H:%M:%S")
    line = f"[{ts}] [{level}] {msg}"
    print(line, flush=True)
    with open(LOG_FILE, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def sign(payload):
    """Generate Shopee GraphQL authorization headers."""
    timestamp = str(int(time.time()))
    factor = APP_ID + timestamp + payload + SECRET
    signature = hashlib.sha256(factor.encode()).hexdigest()
    return {
        "Content-Type": "application/json",
        "Authorization": f"SHA256 Credential={APP_ID},Timestamp={timestamp},Signature={signature}",
    }


def fetch_config():
    global _config_cache
    if _config_cache is not None:
        return _config_cache
    try:
        r = requests.get(CONFIG_URL, timeout=15)
        if r.status_code == 200:
            cfg = r.json()
            log(f"Config OK: {len(cfg.get('categories', '').splitlines())} categorias")
            _config_cache = cfg
            return cfg
        log(f"API config falhou ({r.status_code})", "WARN")
    except Exception as e:
        log(f"API config erro: {e}", "WARN")
    return {}


def load_sent_log():
    if SENT_LOG.exists():
        try:
            return json.loads(SENT_LOG.read_text(encoding="utf-8"))
        except Exception:
            return []
    return []


def save_sent_log(entries):
    SENT_LOG.write_text(
        json.dumps(entries, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )


def published_log_from_rows(rows):
    """Normalize actual successful publication rows into the shared history format."""
    out = []
    for name, url, timestamp in rows:
        item_id = extract_item_id(url)
        if not name or not url or item_id is None:
            continue
        try:
            date = datetime.fromtimestamp(float(timestamp) / 1000, BRT).isoformat()
        except (TypeError, ValueError, OSError):
            continue
        out.append({"item_id": item_id, "nome": name, "url": url, "date": date})
    return out


def load_published_log():
    """Read actual published Hermes products from SQLite; never trust queued items."""
    import sqlite3
    db_path = os.environ.get("SHOPEE_PUBLISHER_DB", "/opt/shopee-publisher-v3/prisma/prod.db")
    try:
        with sqlite3.connect(db_path) as conn:
            rows = conn.execute(
                """SELECT e.productName, e.url, e.createdAt
                   FROM Execution e JOIN ExecutionResult r ON r.executionId = e.id
                   WHERE e.source = 'hermes' AND r.status = 'success'
                   GROUP BY e.id"""
            ).fetchall()
        return published_log_from_rows(rows)
    except Exception as exc:
        log(f"Historico real indisponivel: {exc}", "WARN")
        return []


def extract_item_id(url):
    # Reexportado de curation: ela precisa da função e não pode importar
    # hermes_daily de volta (ciclo).
    return curation.extract_item_id(url)


import unicodedata

import curation

def normalize_name(name):
    n = unicodedata.normalize("NFD", name.lower())
    n = "".join(c for c in n if unicodedata.category(c) != "Mn")
    n = re.sub(r"[^a-z0-9 ]", " ", n)
    fillers = {"de","da","do","para","com","em","os","as","um","uma","o","a","e","kit","shopee","ofertas"}
    return set(w for w in n.split() if w not in fillers and len(w) > 2)


def filter_already_sent(products, sent_log, dup_threshold=0.6):
    """Drop products already published, regardless of category or known type."""
    sent_ids = {extract_item_id(e.get("url", "")) for e in sent_log}
    sent_ids.discard(None)
    sent_names = [e.get("nome", "") for e in sent_log if e.get("nome")]
    result = []
    for prod in products:
        item_id = prod.get("item_id") or extract_item_id(prod.get("product_link", ""))
        if item_id is not None and item_id in sent_ids:
            continue
        name = prod.get("product_name", "")
        if any(curation.same_product_name(name, sent_name, dup_threshold) for sent_name in sent_names):
            continue
        result.append(prod)
    return result


# ── Product type extraction & diversity ──

# Core product type keywords (Portuguese).
# Tipo fora desta lista escapa do teto de diversidade E do lookback — foi
# assim que 4 dos 12 aprovados viraram caixa de som (02/10) e que a fila
# repetiu lanterna/cadeira/mesa/mop todo dia (11/10). O fallback de
# extract_product_type cobre familia inedita; as conhecidas entram aqui.
_PRODUCT_TYPES = {
    "camiseta", "camisa", "blusa", "bermuda", "calca", "shorts",
    "bandeira", "churrasqueira", "chapa", "espeto",
    "pulseira", "colar", "anel", "brinco", "acessorio",
    "capa", "estojo", "bolsa", "mochila", "caneca",
    "fogao", "cooktop", "multiprocessador",
    "toalha", "almofada", "cortina", "tapete",
    "boneca", "decoracao", "adhesivo", "adesivo",
    "papel", "cartao", "convite", "banner",
    "fone", "capa celular", "suporte", "organizador",
    # ── audio e som ──
    "caixa de som", "caixa som", "caxinha", "speaker", "g speaker", "headset",
    "fone de ouvido", "microfone", "amplificador", "soundbar",
    # ── ar e clima ──
    "ventilador", "climatizador", "ar condicionado", "umidificador", "purificador",
    "circulador", "exaustor",
    # ── luz ──
    "luminaria", "lampada", "abajur", "refletor", "holofote", "fita led",
    "luminaria solar", "luz", "neon",
    # ── limpeza ──
    "aspirador", "robo aspirador", "vassoura", "brilhodagua",
    # ── cozinha ──
    "liquidificador", "mixer", "batedor", "processador", "fritadeira",
    "air fryer", "cafeteira", "waffle", "seladora", "triturador", "cortador",
    "fatiador", "ralador", "espremedor", "abridor", "balanca", "pote",
    "maquina de costura", "maquina de cafe",
    "recipiente", "coador", "garrafa",
    # ── ferramenta e oficina ──
    "parafusadeira", "furadeira", "chave", "alicate", "multimetro", "serra",
    "compressor", "bomba",
    # ── energia e carga ──
    "carregador", "power bank", "tomada", "interruptor", "adaptador", "extensao",
    "fonte", "repetidor", "roteador", "estabilizador", "filtro de linha",
    # ── imagem e video ──
    "projetor", "camera", "monitor", "teclado", "mouse", "mousepad",
    "webcam", "mini projetor",
    # ── impressao ──
    "impressora", "mini impressora", "impressora termica", "impressora portatil",
    # ── pet ──
    "dispenser", "comedouro", "bebedouro", "coleira", "escova pet",
    # ── corpo e beleza ──
    "escova", "secador", "barbeador", "massageador", "prancheta",
    # ── casa e organizacao ──
    "prateleira", "suporte", "gaveta", "porta", "cesto", "cabide",
    "cobre leito", "lencol", "fronha", "tapete",
    # ── familias do estouro de 11/10 ──
    # A fila repetia lanternas, cadeiras, mesas, banquetas, mops e
    # depiladores porque NENHUMA destas era tipo conhecido: sem tipo, o
    # diversify nao aplica 1-por-tipo e o filter_recent_types nao bloqueia
    # repeticao em 30d. Familia observada na fila entra aqui.
    "lanterna", "cadeira", "mesa", "banqueta", "escrivaninha",
    "mop", "rodo", "esfregao", "balde", "gancho",
    "depilador", "prancha", "motosserra",
    "tunel", "arranhador", "mamadeira",
    "panela", "frigideira", "chaleira",
    "caixa termica", "guarda sol",
    # tokens medidos nos 134 publicados de 31d: o fallback pegava a palavra
    # errada sem estas entradas ("Toy Story" virava "story", "Papa Bolinhas"
    # virava "papa", "Guarda Roupa" virava "guarda").
    "guarda chuva", "guarda roupa", "boneco", "oculos", "smartwatch",
    "removedor de pelos", "quebra cabeca",
}


_TYPE_WORDS = {w for t in _PRODUCT_TYPES for w in t.split()}

# Modificadores que nunca sao o tipo do produto. O fallback abaixo usa o
# primeiro substantivo do titulo; sem esta lista "Mini Motosserra" viraria
# tipo "mini". Lista pequena de proposito (prefixos de verdade em titulo
# Shopee); termo raro que escape vira tipo proprio, o que e aceitavel.
_FALLBACK_MODIFIERS = {
    "mini", "micro", "super", "ultra", "mega", "max", "pro", "plus", "premium",
    "novo", "nova", "original", "importado", "produto", "modelo", "tipo",
    "unidade", "para", "mais", "recente", "kit", "combo", "conjunto", "jogo", "par", "pack",
    "portatil", "dobravel", "ajustavel", "retratil", "universal", "digital",
    "eletrico", "eletrica", "eletronico", "eletronica", "inteligente", "smart",
    "automatico", "automatica", "recarregavel", "profissional", "maquina",
    "multiuso", "multifuncional", "caseiro", "caseira",
}

# Quantos tokens do comeco do titulo contam como "nome do produto". A janela
# existe para o titulo que abre com nome de loja ("[loja] Suporte para
# Cafeteira" = suporte); 4 cobre isso sem deixar uma palavra generica do fim
# do titulo virar familia.
_TYPE_WINDOW = 4

_KNOWN_NOUNS = None


def _known_nouns():
    """Vocabulario de substantivos de produto: dicionarios de criterio + tipos
    + sinonimos, menos os modificadores.

    E o guarda da familia por posicao: so um substantivo CONHECIDO pode virar
    familia dentro da janela do titulo, senao nome de loja ("XINLEEN", "KBOX",
    "LGOO") viraria familia e o mesmo produto de vendedores diferentes passaria
    pelo lookback como se fosse tipo novo. Palavra de demonstracao/tecnologia
    ("led", "rgb") fica de fora de proposito: nao e o produto, e o adjetivo.
    """
    global _KNOWN_NOUNS
    if _KNOWN_NOUNS is None:
        # So PALAVRA UNICA: tipo composto ("caixa termica") ja entra pelo teste
        # de span, e quebrar o composto em tokens trazia lixo ("de", "termica")
        # para dentro do guarda — "Maquina de Solda" virava familia "de".
        known = {w for w in curation._UTILITY_WORDS if " " not in w and len(w) >= 4}
        known.update(t for t in _PRODUCT_TYPES if " " not in t and len(t) >= 4)
        known.update(k for k in _TYPE_SYNONYMS if " " not in k and len(k) >= 4)
        _KNOWN_NOUNS = known - _FALLBACK_MODIFIERS
    return _KNOWN_NOUNS


def _singularize(words):
    """'cadeiras' -> 'cadeira' quando a forma singular e um tipo conhecido.

    A Shopee vende em plural ("Kit 4 Cadeiras de Praia") e o dicionario e
    singular — sem isso o plural escapava do teto igual ao singular.
    """
    return [w[:-1] if len(w) > 4 and w.endswith("s") and w[:-1] in _TYPE_WORDS else w
            for w in words]


def extract_product_type(name):
    """Extract the core product type word from a product name.

    Returns a canonical type, or None only when the name has no usable noun.

    POSICAO MANDA (14/10): o substantivo do PRODUTO vive no comeco do titulo
    Shopee e uma palavra generica que apareca depois nao pode roubar a familia
    — "Alarme de Seguranca para Porta e Janela" e alarme, nao porta; "Varal
    Portatil Porta Secador" e varal. Sem isso a familia 'porta' engolia 140
    itens de produtos diferentes que disputavam UMA vaga na fila e ficavam
    bloqueados 7 dias juntos (medido no pool de 3.227 candidatos).

    Dentro da janela so vale substantivo CONHECIDO (dicionarios de criterio,
    tipos e sinonimos): titulo que abre com nome de loja nao vira familia —
    "XINLEEN Concha de Sopa" tem que ser concha/coador, nao 'xinleen' (medido:
    a regra por posicao sem essa guarda criava 30 familias que eram marcas).

    Fora da janela o dicionario ainda ganha (e cobre o titulo que abre com
    marca), e nome desconhecido segue caindo no primeiro substantivo util.
    """
    n = unicodedata.normalize("NFD", name.lower())
    n = "".join(c for c in n if unicodedata.category(c) != "Mn")
    words = _singularize(re.sub(r"[^a-z0-9 ]", " ", n).split())

    known = _known_nouns()
    for i, w in enumerate(words[:_TYPE_WINDOW]):
        for span in (3, 2, 1):
            combo = " ".join(words[i:i + span])
            if combo in _PRODUCT_TYPES or combo in _TYPE_SYNONYMS:
                # 'speaker' e 'caixa de som' sao o MESMO produto com nomes
                # diferentes — sem unificar, a fila levava um de cada.
                return _TYPE_SYNONYMS.get(combo, combo)
        if w in known:
            return _TYPE_SYNONYMS.get(w, w)

    for span in (3, 2, 1):
        for i in range(len(words) - span + 1):
            combo = " ".join(words[i:i + span])
            if combo in _PRODUCT_TYPES or combo in _TYPE_SYNONYMS:
                return _TYPE_SYNONYMS.get(combo, combo)

    # Fallback: palavra DESCONHECIDA tambem e familia — "lanterna", "cadeira"
    # e "mop" ficaram fora do dicionario e a fila os repetia todo dia, porque
    # tipo None passa sem teto no diversify e sem lookback no
    # filter_recent_types. Sinonimo de uma palavra so ("chapinha" -> prancha)
    # vale aqui tambem.
    for w in words:
        if w.isalpha() and len(w) >= 4 and w not in _FALLBACK_MODIFIERS:
            return _TYPE_SYNONYMS.get(w, w)
    return None


# Grafias diferentes do mesmo tipo de produto. A chave e o que o nome casa
# primeiro; o valor e o tipo canonico que o teto de diversidade usa.
_TYPE_SYNONYMS = {
    "speaker": "caixa de som",
    "g speaker": "caixa de som",
    "caixa som": "caixa de som",
    "caxinha": "caixa de som",
    "fone de ouvido": "fone",
    "air fryer": "fritadeira",
    "robo aspirador": "aspirador",
    "mini projetor": "projetor",
    "luminaria solar": "luminaria",
    "lampada": "luminaria",
    "escova pet": "escova",
    "mini impressora": "impressora",
    "impressora termica": "impressora",
    "impressora portatil": "impressora",
    "multiprocessador": "processador",
    "cooktop": "fogao",
    "fogao eletrico": "fogao",
    "selador": "seladora",
    "selador e cortador": "seladora",
    "maquina de cafe": "cafeteira",
    "maquina de waffles": "waffle",
    # 11/10: nomes alternativos das familias repetidas — o mesmo teto para o
    # mesmo produto com outro nome de vendedor ("Chapinha" = "Prancha").
    "cadeirao": "cadeira",
    "banquinho": "banqueta",
    "chapinha": "prancha",
    "esfregao mop": "mop",
    "rodo mop": "mop",
    "bolsa termica": "caixa termica",
    "aparador de pelos": "depilador",
    "papa bolinhas": "removedor de pelos",
    "papa bolinha": "removedor de pelos",
    "tira pelos": "removedor de pelos",
}


def interleave_by_category(products):
    """Order products so one keyword cannot fill the queue: 1st of each source,
    then 2nd of each, and so on. Without this the first keyword in the list
    takes every slot (most toy names carry no known product type, so the
    per-type cap below never triggers)."""
    buckets = {}
    for p in products:
        buckets.setdefault(p.get("category") or "", []).append(p)
    out = []
    while any(buckets.values()):
        for cat in list(buckets):
            if buckets[cat]:
                out.append(buckets[cat].pop(0))
    return out


def diversify_products(products, max_per_type=1, duplicate_threshold=0.6):
    """Keep one product identity per family, including titles without a known type."""
    type_count = {}
    kept_names = []
    result = []
    for p in products:
        name = p.get("product_name", "")
        if any(curation.same_product_name(name, kept, duplicate_threshold) for kept in kept_names):
            continue
        ptype = extract_product_type(name)
        if ptype is not None:
            count = type_count.get(ptype, 0)
            if count >= max_per_type:
                continue
            type_count[ptype] = count + 1
        result.append(p)
        kept_names.append(name)
    return result


def recent_product_types(sent_log, lookback_days=7):
    """Canonical types posted within the lookback window."""
    from datetime import datetime, timedelta, timezone
    BRT = timezone(timedelta(hours=-3))
    cutoff = datetime.now(BRT) - timedelta(days=lookback_days)
    recent_types = set()
    for e in sent_log:
        try:
            entry_date = datetime.fromisoformat(e.get("date", ""))
            if entry_date.tzinfo is None:
                entry_date = entry_date.replace(tzinfo=BRT)
            if entry_date >= cutoff:
                family = extract_product_type(e.get("nome", ""))
                if family:
                    recent_types.add(family)
        except (ValueError, TypeError):
            continue
    return recent_types


def filter_recent_types(products, sent_log, lookback_days=7):
    """Remove candidates whose canonical type was posted in the lookback window."""
    recent_types = recent_product_types(sent_log, lookback_days)
    return [p for p in products
            if extract_product_type(p.get("product_name", "")) not in recent_types]


def cleanup_sent_log(entries, max_age_days=30):
    """Remove entries older than max_age_days from sent log."""
    from datetime import datetime, timedelta, timezone
    BRT = timezone(timedelta(hours=-3))
    cutoff = datetime.now(BRT) - timedelta(days=max_age_days)
    result = []
    for e in entries:
        date_str = e.get("date", "")
        if not date_str:
            result.append(e)
            continue
        try:
            entry_date = datetime.fromisoformat(date_str)
            if entry_date.tzinfo is None:
                entry_date = entry_date.replace(tzinfo=BRT)
            if entry_date >= cutoff:
                result.append(e)
        except (ValueError, TypeError):
            result.append(e)
    return result


def search_shopee(keyword, limit=10):
    """Search Shopee via GraphQL API."""
    query = """
    query Search($keyword:String!,$limit:Int!){
      productOfferV2(keyword:$keyword,sortType:2,limit:$limit,page:0){
        nodes{productName,price,imageUrl,offerLink,productLink,sales,commissionRate,commission,shopName,itemId,shopId}
      }
    }"""
    body = json.dumps({"query": query, "variables": {"keyword": keyword, "limit": limit}})
    headers = sign(body)
    try:
        r = requests.post(GQL_ENDPOINT, headers=headers, data=body, timeout=20)
        if r.status_code != 200:
            log(f"  API HTTP {r.status_code}", "ERROR")
            return []
        data = r.json()
        if data.get("errors"):
            log(f"  API erro: {str(data['errors'])[:200]}", "ERROR")
            return []
        nodes = data.get("data", {}).get("productOfferV2", {}).get("nodes", [])
        log(f"  '{keyword}': {len(nodes)} resultados")
        return nodes
    except Exception as e:
        log(f"  '{keyword}' erro: {e}", "ERROR")
        return []


def format_product(item, category):
    """Format a Shopee API node into our standard format."""
    price = item.get("price") or 0
    if isinstance(price, str):
        try:
            price = float(price)
        except ValueError:
            price = 0
    if price > 1000:
        price = price / 100000
    return {
        "item_id": item.get("itemId", 0),
        "product_name": item.get("productName", "Sem nome"),
        "product_link": item.get("productLink") or item.get("offerLink") or "",
        "price": price,
        "image_url": item.get("imageUrl") or "",
        "rating_star": 0,
        "sales": item.get("sales") or 0,
        "category": category,
    }


def search_category(keyword, limit=10):
    raw = search_shopee(keyword, limit=limit)
    return [format_product(item, keyword) for item in raw]


def save_queue(products, cfg=None):
    QUEUE_DIR.mkdir(parents=True, exist_ok=True)

    # --- compute staggered scheduled_at per product ---
    interval_min = int(cfg.get("interval_min", 60)) if cfg else 60
    interval_max = int(cfg.get("interval_max", 75)) if cfg else 75
    jitter_min = int(cfg.get("jitter_min", 0)) if cfg else 0
    jitter_max = int(cfg.get("jitter_max", 15)) if cfg else 15
    start_hour = int(cfg.get("start_hour", 8)) if cfg else 8
    end_hour = int(cfg.get("end_hour", 22)) if cfg else 22

    today = datetime.now(BRT).date()
    start_dt = datetime(today.year, today.month, today.day, start_hour, 0, 0, tzinfo=BRT)
    end_dt = datetime(today.year, today.month, today.day, end_hour, 0, 0, tzinfo=BRT)
    now = datetime.now(BRT)

    # If start_hour has already passed today, begin scheduling from now.
    # This guarantees scheduled_at are always in the future, so the app
    # publishes at the configured interval (60-75 min) instead of all at
    # once (previous behavior: stale past timestamps).
    current_time = max(start_dt, now)

    # Jitter do painel ("Start time 8h (±15 min)"): o primeiro post do dia
    # sai entre 8h e 8h15, nunca sempre no mesmo minuto. Era config morta —
    # lida e nunca aplicada desde que o intervalo 60-75 por vao entrou.
    # Rodada no meio do dia (current_time = now) segue sem jitter: catch-up.
    if current_time == start_dt:
        current_time = current_time + timedelta(
            minutes=random.randint(jitter_min, jitter_max))

    # Intervalo por VAO: sorteado de interval_min a interval_max (60-75 no
    # painel) entre cada par de posts — um valor unico por fila gerava passo
    # fixo (a fila de 06/10 saiu 60,60,60...) e o usuario notou.
    #
    # Nunca abaixo de interval_min: se a janela nao aguentar todos os
    # produtos, a fila sai MENOR ("Horario esgotado") — nunca comprimida.
    # Foi o que evitou a rajada de 02/10 (passo de 2 min, 10 posts em 20 min).

    queue = {
        "date": datetime.now(BRT).strftime("%Y-%m-%d"),
        "generated_at": datetime.now(BRT).isoformat(),
        "products": []
    }
    scheduled_count = 0
    for p in products:
        if current_time >= end_dt:
            log(f"Horário esgotado ({end_hour}h). {len(products) - scheduled_count} produtos restantes ignorados.", "WARN")
            break

        scheduled = current_time.isoformat()
        current_time = current_time + timedelta(
            minutes=random.randint(interval_min, interval_max))

        item = {
            "name": p["product_name"],
            "url": p["product_link"],
            "category": p["category"],
            "price": p["price"],
            "image": p["image_url"],
            "rating": p["rating_star"],
            "sales": p["sales"],
            "status": "pending",
            "scheduled_at": scheduled,
        }
        queue["products"].append(item)
        scheduled_count += 1
    QUEUE_FILE.write_text(
        json.dumps(queue, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )
    log(f"Fila salva: {QUEUE_FILE} ({scheduled_count} produtos agendados)")
    return queue


def main():
    log("=" * 50)
    log("Hermes Daily v2 - Fila de pesquisa")
    dry_run = "--dry-run" in sys.argv

    cfg = fetch_config()
    if cfg.get("enabled") == "false":
        log("Automação desativada. Abortando.", "WARN")
        return

    curation_cfg = curation.load_curation_config(cfg)
    log(f"Curadoria: {'ON' if curation_cfg['enabled'] else 'OFF'}"
        + (f" (SIMULAÇÃO — nada é publicado)" if curation_cfg["simulation"] else "")
        + f" | nota mínima {curation_cfg['min_score']}")

    # Parse categories (one per line)
    categories_raw = cfg.get("categories", cfg.get("theme", ""))
    categories = [c.strip() for c in categories_raw.splitlines() if c.strip()]
    if not categories:
        theme = cfg.get("theme", "achadinhos")
        words = [w for w in re.split(r"[,\s]+", theme) if len(w) > 2]
        categories = [" ".join(words[i:i+2]) for i in range(0, len(words), 2)]

    # Parse trending keywords (comma or newline separated)
    trending_raw = cfg.get("trending", "")
    trending = [t.strip() for t in re.split(r"[,\n]+", trending_raw) if t.strip()]

    # "Trending automático": uma busca com keyword vazia em sortType=2 devolve os
    # produtos MAIS VENDIDOS da Shopee inteira (sem tema). O diversify/interleave
    # já cuida de não encher a fila com um nicho só.
    trending_auto = cfg.get("trending_auto") == "true"

    log(f"Categorias: {categories}")
    log(f"Trending: {trending[:10]}")
    log(f"Trending automático: {'ON' if trending_auto else 'off'}")

    total_sources = len(categories) + len(trending)
    # A curadoria filha por nota: com nota minima 70, so ~8% do catalogo passa
    # (medido em producao). Para a fila do dia sair com 11-12 aprovados, o
    # pool precisa ser grande o bastante — 15 por fonte dava ~6 aprovados.
    # O limite real da API e 50 por busca (medido 06/10: limit>50 => error
    # 11001 "maximum limit is 50"; o 100 daqui era palpite). Medido 06/10:
    # com 30/fonte o funil rendia 1 aprovado/154 pontuados; o alvo precisa
    # de ~10x a taxa de aprovacao em candidatos AVALIADOS.
    per_source = 50
    log(f"Produtos por fonte: {per_source}")

    sent_log = cleanup_sent_log(load_published_log())
    all_products = []

    for cat in categories:
        results = search_category(cat, limit=per_source)
        all_products.extend(results)
        time.sleep(0.5)

    for trend in trending:
        results = search_category(trend, limit=per_source)
        for p in results:
            p["category"] = f"trending: {trend}"
        all_products.extend(results)
        time.sleep(0.5)

    if trending_auto:
        results = search_category("", limit=per_source)
        for p in results:
            p["category"] = "mais vendidos"
        all_products.extend(results)
        time.sleep(0.5)

    log(f"Total bruto: {len(all_products)}")

    seen_ids = set()
    unique = []
    for p in all_products:
        if p["item_id"] not in seen_ids:
            seen_ids.add(p["item_id"])
            unique.append(p)
    log(f"Sem duplicatas: {len(unique)}")

    fresh = filter_already_sent(unique, sent_log, dup_threshold=curation_cfg["dup_threshold"])
    log(f"Novos (sem historico): {len(fresh)}")

    recent = filter_recent_types(fresh, sent_log, lookback_days=curation_cfg["repeat_days"])
    filtered_count = len(fresh) - len(recent)
    log(f"Filtrados por lookback {curation_cfg['repeat_days']}d: {filtered_count} (tipos ja postados recentemente)")

    interleaved = interleave_by_category(recent)
    diversified = diversify_products(interleaved, max_per_type=1)
    log(f"Diversificados: {len(diversified)} (1 por vez de cada busca, max 1 por tipo)")

    if not interleaved:
        log("Nada novo. Abortando.", "WARN")
        return

    # O teto por tipo acontece DEPOIS da nota (approved_up_to): cortar
    # 1 por tipo antes de pontuar descartava candidatos que passariam dos
    # 70 sem nunca serem avaliados — medido em 06/10: 374 de 528 mortos no
    # corte, fila do dia com 1 aprovado.
    log(f"Pool para avaliacao: {len(interleaved)} candidatos (alvo {CURATION_TARGET} na fila)")

    # ── Curadoria: a nota vem ANTES da fila, nao depois ──
    # O pool inteiro e avaliado e a fila e preenchida com os aprovados, na
    # ordem de diversidade do pool. Cortar antes da nota (o comportamento
    # antigo) fazia a fila do dia sair com 2 produtos dos 15 pesquisados.
    if curation_cfg["enabled"]:
        source_of = {p["item_id"]: p.get("category", "") for p in all_products}
        curated, all_verdicts = curation.curate(interleaved, curation_cfg, source_of)
        state = curation.upsert_candidates(
            curation.load_state(), all_verdicts,
            dup_threshold=curation_cfg.get("dup_threshold"))
        if not dry_run:
            curation.save_state(state)
        counts = {}
        for r in all_verdicts:
            counts[r["status"]] = counts.get(r["status"], 0) + 1
        log(f"Curadoria: {len(all_verdicts)} analisados → "
            + ", ".join(f"{k} {v}" for k, v in sorted(counts.items())))
        for r in sorted(all_verdicts, key=lambda x: -x["score"]):
            log(f"  [{r['status']:<9}] {r['score']:>3}/100 conf {r['confidence']}% | {r['name'][:48]} | {' '.join(r['reasons'])[:70]}")
        if curated:
            log(f"Aprovados: {len(curated)} → fila do dia com {min(len(curated), CURATION_TARGET)}")
        if curation_cfg["simulation"]:
            log("MODO SIMULAÇÃO: nada entra na fila de publicação.", "WARN")
            return
        recent_types = recent_product_types(sent_log, curation_cfg["repeat_days"])
        selected = curation.approved_up_to(
            all_verdicts, interleaved, CURATION_TARGET, blocked_types=recent_types,
        )
        log(f"Tipos bloqueados pelo lookback {curation_cfg['repeat_days']}d: {len(recent_types)}")

        # Fila incompleta? Completa com aprovados de rodadas anteriores que
        # ainda não entraram em fila (estão no curation.json). Sem isso, num
        # dia de busca magra a fila saía com 1-2 produtos havendo dezenas de
        # aprovados esperando — aconteceu em 02/10 com 64 aprovados encalhados.
        if len(selected) < CURATION_TARGET:
            usados = {p.get("product_link", "") for p in selected}
            state_cur = curation.load_state()
            blocked_types = recent_types | {
                extract_product_type(p.get("product_name", "")) for p in selected
            }
            blocked_types.discard(None)
            extra = curation.backlog_from_state(
                state_cur, sent_log, usados, CURATION_TARGET - len(selected), blocked_types,
            )
            if extra:
                selected = selected + extra
                log(f"Backlog: +{len(extra)} aprovados de rodadas anteriores "
                    f"para completar a fila ({len(selected)}/{CURATION_TARGET})")
    else:
        selected = diversified[:PRODUCTS_PER_DAY]

    if not selected:
        log("Nada aprovado pela curadoria. Abortando.", "WARN")
        return

    log(f"Selecionados para a fila: {len(selected)}")
    for p in selected:
        ptype = extract_product_type(p.get("product_name", "")) or "?"
        log(f"  - [{ptype}] {p['product_name'][:50]} | R${p['price']:.2f} | {p['sales']} vendas")

    if dry_run:
        log("DRY-RUN: sem salvar fila.")
        return

    # `selected` ja volta como bruto da API (approved_up_to escolhe do pool),
    # entao save_queue e o log de enviados consomem o mesmo formato.
    save_queue(selected, cfg)
    log("Pipeline finalizado. Fila pronta para o app consumir; histórico só muda após publicação real.")


if __name__ == "__main__":
    main()
