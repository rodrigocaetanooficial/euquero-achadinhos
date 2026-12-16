#!/usr/bin/env python3
"""Mede quanto cada busca rende de aprovado, sem tocar fila, estado ou log.

Roda DENTRO de /opt/hermes-daily (ou de video-proxy/, que tem os mesmos modulos):

    python3 diag_categorias.py                          # usa as categorias do painel
    python3 diag_categorias.py --keywords "mop giratorio limpeza,cadeira de praia dobravel"
    python3 diag_categorias.py --save pool.json         # guarda o pool bruto
    python3 diag_categorias.py --pool pool.json         # re-pontua offline (A/B de dicionario)

O modo --pool existe para medir o efeito de mexer nos dicionarios de
curation.py SEM repetir as buscas da API: salve uma vez, edite as listas,
re-pontue o mesmo pool.
"""
import argparse, collections, json, os, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
os.environ.setdefault("APP_URL", "http://127.0.0.1:3003")

import curation
import hermes_daily as hd


def keywords_do_painel():
    cfg = hd.fetch_config()
    raw = cfg.get("categories") or cfg.get("theme", "")
    return [k.strip() for k in raw.splitlines() if k.strip()]


def buscar(keywords, limit=50):
    pool = []
    for kw in keywords:
        for p in hd.search_category(kw, limit=limit):
            p["category"] = kw
            pool.append(p)
        time.sleep(0.4)
    vistos, uniq = set(), []
    for p in pool:
        if p["item_id"] in vistos:
            continue
        vistos.add(p["item_id"])
        uniq.append(p)
    return uniq


def relatar(pool, ccfg, titulo):
    por_kw = collections.defaultdict(list)
    zerados = collections.Counter()
    for p in pool:
        v = curation.score_product(p, ccfg)
        por_kw[p.get("category", "-")].append(v["score"])
        for k, x in v["breakdown"].items():
            if x == 0:
                zerados[k] += 1
    print(f"\n=== {titulo} ({len(pool)} itens) ===")
    print(f"{'busca':<40}{'itens':>6}{'max':>5}{'>=70':>6}{'60-69':>7}")
    tot = a70 = r60 = 0
    for kw, ss in sorted(por_kw.items(), key=lambda x: -sum(1 for s in x[1] if s >= 70)):
        p70 = sum(1 for s in ss if s >= 70)
        p60 = sum(1 for s in ss if 60 <= s < 70)
        tot, a70, r60 = tot + len(ss), a70 + p70, r60 + p60
        print(f"{kw[:38]:<40}{len(ss):>6}{max(ss):>5}{p70:>6}{p60:>7}")
    print(f"{'TOTAL':<40}{tot:>6}{'':>5}{a70:>6}{r60:>7}")
    print(f"criterios zerados: {zerados.most_common()}")
    print(f"nota minima {ccfg['min_score']} | aprovacao {100 * a70 / max(1, tot):.1f}%")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--keywords", default="", help="lista separada por virgula; vazio usa o painel")
    ap.add_argument("--save", default="", help="grava o pool bruto nesse arquivo")
    ap.add_argument("--pool", default="", help="re-pontua um pool salvo (sem chamar a API)")
    args = ap.parse_args()

    ccfg = curation.load_curation_config(hd.fetch_config())

    if args.pool:
        pool = json.loads(Path(args.pool).read_text(encoding="utf-8"))
        relatar(pool, ccfg, f"pool salvo {args.pool}")
        return

    kws = [k.strip() for k in args.keywords.split(",") if k.strip()] or keywords_do_painel()
    print(f"{len(kws)} buscas")
    pool = buscar(kws)
    if args.save:
        Path(args.save).write_text(json.dumps(pool, ensure_ascii=False), encoding="utf-8")
        print(f"pool salvo em {args.save}")
    relatar(pool, ccfg, "buscas desta rodada")


if __name__ == "__main__":
    main()
