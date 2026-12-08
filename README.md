# Oficina de Dimensões

Uma página para montar rankings situados de periódicos científicos a partir de dados abertos. Você escolhe as dimensões (cartas), os pesos e os filtros, e a Oficina calcula um score e o percentil de cada revista dentro do próprio campo. Também dá para comparar revistas, editoras e países.

Faz parte da tese de doutorado *Avaliação multidimensional de periódicos científicos: uma proposta para classificação responsável baseada em dados abertos e ciência aberta* (Programa de Pós-Graduação em Ciência da Informação, Universidade de Brasília), com orientação de João de Melo Maricato.

> *A workshop for building situated, multidimensional rankings of scientific journals from open data (OpenAlex). Available in Portuguese, English and Spanish.*

- **Página:** `https://joaovaljoao.github.io/oficina-dimensoes/` (depois de ligar o GitHub Pages)

## O que tem aqui

```
index.html            a página inteira (HTML, CSS e JavaScript num arquivo só)
dados/                dados das revistas, já compactados para o navegador
fontes/               fontes tipográficas servidas pela própria página
.nojekyll             faz o GitHub Pages servir os arquivos como estão
SHA256SUMS            somas de verificação de todos os arquivos
```

A página não usa servidor, banco de dados nem serviço externo: tudo roda no navegador a partir dos arquivos desta pasta.

## Ver no computador

Dentro desta pasta, rode `python3 -m http.server 8000` e abra `http://localhost:8000`. Abrir o `index.html` direto pelo navegador (`file://`) não funciona, porque os dados são carregados por requisição.

## Receitas

O rascunho da receita fica salvo no navegador de cada pessoa. Para levar uma receita a outro computador ou compartilhá-la, use **Mais › Exportar** (JSON) e **Importar**. Esta versão não tem receitas compartilhadas entre usuários.

## Dados

| Arquivo | Conteúdo |
|---|---|
| `dados/revistas.json` | identificação das 97.682 revistas (nome, ISSN-L, país, campo, domínio, itens, confiabilidade, coberturas) |
| `dados/cartas.json` | valores das 87 cartas, codificados em 255 faixas de quantis (uint8, 255 = vazio) |
| `dados/cartas_exatos.json` | valor exato das revistas que a codificação por faixas distorce (sobretudo nas caudas) |
| `dados/bases_pequenas.json` | denominador das cartas de taxa quando é menor que 50 (marca de base pequena) |
| `dados/areas_editora.json` | campos e subcampos secundários (≥ 5% dos itens) e editora |
| `dados/editora_ror.json` | editoras agrupadas por ROR, siglas e nomes em outras línguas |
| `dados/cartas_scimago.json` | cartas no estilo SCImago calculadas no OpenAlex (sem a rede de prestígio) |
| `dados/sjr.json` | SJR 2025 pareado pelo ISSN-L (provisório) |
| `dados/cartas_doaj.json` | cartas tiradas do CSV público de revistas do DOAJ (custos, direitos, avaliação, preservação, trajetória), casadas pelo ISSN; a data do CSV está em `meta.data_csv` |

- **Fonte principal:** OpenAlex, snapshot de setembro de 2026.
- **Universo:** periódicos com ISSN-L e pelo menos 30 itens citáveis (artigo + revisão) em 2016–2025.
- **Janelas:** produção 2016–2025; citação e ODS 2016–2023; idioma 2016–2024.
- **DOAJ:** CSV público de revistas (https://doaj.org/csv), atualizado pelo DOAJ com até 30 dias de atraso. A página usa o CSV mais recente baixado; a data aparece na ficha de cada carta.
- **SJR:** SCImago Journal Rank 2025, exportação pública de scimagojr.com (pareamento provisório, só pelo ISSN-L).
- As escolhas metodológicas (universo, janelas, bases de cálculo, normalização, confiabilidade) são descritas na tese.

Os dados descrevem o que está registrado no OpenAlex, não as revistas em si. A cobertura é desigual: revistas da periferia, de editoras pequenas ou publicadas em OJS têm menos referências, países de autoria e DOIs registrados, e o score acompanha essa cobertura. Por isso cada revista traz a confiabilidade dos dados (Alta, Média, Baixa) e as taxas calculadas sobre bases pequenas são marcadas.

## Como citar

Use o arquivo `CITATION.cff` (o GitHub mostra o botão *Cite this repository*). Para citar uma versão exata, crie um *release* no GitHub e ligue o repositório ao Zenodo, que atribui um DOI a cada versão.

## Licenças

- **Código** (`index.html`): MIT, ver `LICENSE`.
- **Dados derivados** (`dados/`, exceto `sjr.json` e `cartas_doaj.json`): CC BY 4.0. Os dados de origem do OpenAlex são CC0.
- **`dados/cartas_doaj.json`:** derivado dos metadados de revistas do DOAJ (https://doaj.org), licença CC BY-SA 4.0; por isso este arquivo também é CC BY-SA 4.0.
- **`dados/sjr.json`:** dados do SCImago Journal Rank (scimagojr.com), sujeitos aos termos do SCImago; cite o SCImago ao usar.
- **Fontes:** IBM Plex Sans, IBM Plex Mono e Source Serif 4 sob a SIL Open Font License 1.1; Twemoji Country Flags (country-flag-emoji-polyfill, MIT; desenhos Twemoji, CC BY 4.0).

## Atualizar a página

1. Troque os arquivos de `dados/` pelos novos, com os mesmos nomes (`revistas.json`, `cartas.json` etc.), e o `index.html`, se mudou.
2. Atualize `SHA256SUMS` (`sha256sum index.html dados/* fontes/* > SHA256SUMS`) e envie para o repositório. O GitHub Pages publica sozinho em um ou dois minutos.
