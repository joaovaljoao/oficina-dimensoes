#!/usr/bin/env python3
"""
Gera o SQL com a lista de revistas que podem ser avaliadas (v1), a partir do
arquivo público da Oficina (dados/revistas.json): ISSN-L e nome.

Uso (na raiz do repositório):
  python3 avaliacao-worker/gerar_revistas_v1.py dados/revistas.json revistas_carga.sql
  npx wrangler d1 execute oficina-avaliacao --remote --file=revistas_carga.sql
"""
import json
import sys


def main(entrada: str, saida: str) -> None:
    d = json.load(open(entrada, encoding="utf-8"))
    pares = list(zip(d["issn"], d["nome"]))
    # checagens simples: contagem, ISSN vazio e duplicado
    issns = [i for i, _ in pares]
    assert all(issns), "há ISSN-L vazio"
    assert len(set(issns)) == len(issns), "há ISSN-L duplicado"
    with open(saida, "w", encoding="utf-8") as f:
        for issn, nome in pares:
            nome = (nome or issn).replace("'", "''")
            f.write(f"INSERT OR REPLACE INTO revistas (revista, nome) VALUES ('{issn}', '{nome}');\n")
    print(f"{len(pares)} revistas gravadas em {saida}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
