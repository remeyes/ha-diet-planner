"""Serwis kaloryczności – jedyne miejsce, w którym liczone są kcal i makroskładniki.

Korzystają z niego: generator planu, agent przepisów, agent diety, interfejs,
eksport Markdown i skill Claude (przez plik library/nutrition.md).
"""
import datetime
import re

import storage

KEYS = ("kcal", "protein", "carbs", "fat")


def products_map():
    return {p["name"]: p for p in storage.products()}


def nutrition(ingr, prods):
    """[kcal, białko, węglowodany, tłuszcze] dla słownika {produkt: gramy}."""
    t = [0.0, 0.0, 0.0, 0.0]
    for name, g in ingr.items():
        p = prods.get(name)
        if not p:
            continue
        for i, k in enumerate(KEYS):
            t[i] += float(p.get(k) or 0) * g / 100
    return [round(x, 1) for x in t]


def fiber(ingr, prods):
    """(błonnik w g, produkty bez danych o błonniku) dla słownika {produkt: gramy}."""
    total, missing = 0.0, []
    for name, g in ingr.items():
        p = prods.get(name) or {}
        if p.get("fiber") is None:
            missing.append(name)
        else:
            total += float(p["fiber"]) * g / 100
    return round(total, 1), sorted(missing)


def rnd(prod, g):
    piece = prod.get("piece")
    if piece:
        return max(1, round(g / piece)) * piece
    if g < 25:
        return max(1, round(g))
    return int(5 * round(g / 5))


def amount_text(prod, g):
    if prod.get("piece"):
        return f"{round(g / prod['piece'])} {prod.get('piece_name', 'szt.')}"
    unit = prod.get("unit", "g")
    if g >= 1000:
        return f"{g / 1000:.2f}".rstrip("0").rstrip(".").replace(".", ",") + (" l" if unit == "ml" else " kg")
    return f"{round(g)} {unit}"


def ingredients_map(recipe):
    out = {}
    for i in recipe.get("ingredients", []):
        out[i["product"]] = out.get(i["product"], 0) + float(i["grams"])
    return out


def text_list(v, limit=20, size=400):
    """Lista tekstów z listy albo z tekstu (jedna pozycja w linii); puste pozycje odpadają."""
    items = v if isinstance(v, list) else str(v or "").splitlines()
    out = []
    for x in items:
        x = re.sub(r"^\s*(?:\d+[.)]|[-•*])\s*", "", str(x or "")).strip()
        if x:
            out.append(x[:size])
    return out[:limit]


def steps_list(recipe):
    """Kroki przygotowania jako lista. Stary format (jeden tekst) dzielimy na zdania."""
    v = recipe.get("steps")
    if isinstance(v, list):
        return text_list(v, 30)
    text = str(v or "").strip()
    if "\n" in text:
        return text_list(text, 30)
    parts = re.split(r"(?<=[.!?])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ0-9])", text)
    return [x.strip() for x in parts if x.strip()]


def instructions(recipe):
    """Ujednolicone instrukcje przepisu: przed gotowaniem, kroki, przechowywanie."""
    return {"prep_notes": text_list(recipe.get("prep_notes"), 6), "steps": steps_list(recipe),
            "storage": str(recipe.get("storage") or "").strip()[:600] if recipe.get("meal_prep") else ""}


def needs_rewrite(recipe):
    """Przepis ma jeszcze stary opis: bez rozpisanych kroków albo bez listy przypraw z ilościami
    (wtedy kroki mówią ogólnie „dopraw” i nie nazywają składników – przepisujemy je od nowa)."""
    return not isinstance(recipe.get("steps"), list) or "prep_notes" not in recipe or "seasonings" not in recipe


SERVING_MODES = ("shared", "pieces", "individual")
_SHARED_WORDS = ("zupa", "krem z", "gulasz", "zapiekank", "curry", "chili", "makaron", "spaghetti", "pęczotto",
                 "risotto", "leczo", "potrawk", "gołąbk", "bigos", "fasolka po", "duszon", "w sosie")


def serving_of(recipe):
    """Sposób porcjowania: shared (garnek dzielony na części), pieces (sztuki), individual (każdy osobno).
    Gdy przepis nie ma pola `serving`, zgadujemy po nazwie i oznaczamy `auto`."""
    sv = recipe.get("serving") or {}
    mode = sv.get("mode")
    if mode in SERVING_MODES:
        try:
            upp = float(sv.get("units_per_portion") or 0)
        except (TypeError, ValueError):
            upp = 0
        if mode == "pieces" and (upp <= 0 or not (sv.get("unit") or "").strip()):
            mode = "shared"
        out = {"mode": mode, "auto": False}
        if mode == "pieces":
            out.update(unit=sv["unit"].strip()[:30], units_per_portion=upp)
        return out
    name = (recipe.get("name") or "").lower()
    slots = set(recipe.get("slots") or [])
    if any(w in name for w in _SHARED_WORDS) or (recipe.get("meal_prep") and slots & {"obiad", "kolacja"}):
        return {"mode": "shared", "auto": True}
    return {"mode": "individual", "auto": True}


def needs_serving(recipe):
    return (recipe.get("serving") or {}).get("mode") not in SERVING_MODES


def clean_serving(raw):
    """Normalizuje pole `serving` z odpowiedzi modelu albo edytora."""
    mode = (raw or {}).get("mode") or (raw or {}).get("serving_mode")
    if mode not in SERVING_MODES:
        return None
    out = {"mode": mode}
    if mode == "pieces":
        try:
            upp = round(float((raw or {}).get("units_per_portion") or 0), 2)
        except (TypeError, ValueError):
            upp = 0
        unit = str((raw or {}).get("unit") or "").strip()[:30]
        if upp <= 0 or not unit:
            return {"mode": "shared"}
        out.update(unit=unit, units_per_portion=upp)
    return out


EQUIPMENT = ("piekarnik", "garnek", "patelnia", "blender", "bez obróbki")


def _int(v, lo, hi, default):
    try:
        return max(lo, min(hi, int(round(float(v)))))
    except (TypeError, ValueError):
        return default


def _share(v):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return v / 100 if 1 < v <= 100 else v if 0 < v <= 1 else None


def clean_prep_plan(raw, recipe):
    """Normalizuje rozbicie przepisu na etapy meal prepu (z modelu albo edytora). None, gdy nic sensownego.
    Składnik może być w kilku etapach – wtedy `shares` mówi, jaka część ilości idzie do którego etapu
    (z modelu albo po równo). Każdy etap dostaje `shares` dla wszystkich swoich produktów (suma po etapach = 1)."""
    if not isinstance(raw, dict):
        return None
    names = {i["product"] for i in recipe.get("ingredients", [])}
    comps = []
    for c in raw.get("components") or []:
        prods = []
        for p in c.get("products") or []:
            if p in names and p not in prods:
                prods.append(p)
        steps = text_list(c.get("steps"), 12)
        if not prods or not steps:
            continue
        rs = c.get("shares") or {}
        if isinstance(rs, list):
            rs = {x.get("product"): x.get("share") for x in rs if isinstance(x, dict)}
        comps.append({"name": str(c.get("name") or prods[0]).strip()[:60], "products": prods, "steps": steps,
                      "minutes": _int(c.get("minutes"), 1, 240, 15),
                      "equipment": c.get("equipment") if c.get("equipment") in EQUIPMENT else "bez obróbki",
                      "fridge_days": _int(c.get("fridge_days"), 1, 5, 3), "freezes": bool(c.get("freezes")),
                      "shares": {p: _share(rs.get(p)) for p in prods}})
    for p in {p for c in comps for p in c["products"]}:
        own = [c for c in comps if p in c["products"]]
        given = [c["shares"][p] for c in own if c["shares"][p] is not None]
        if len(own) == 1 or not given or sum(given) <= 0:
            for c in own:
                c["shares"][p] = round(1 / len(own), 4)
            continue
        rest = [c for c in own if c["shares"][p] is None]
        left = max(0.0, 1 - sum(given))
        for c in rest:
            c["shares"][p] = left / len(rest)
        tot = sum(c["shares"][p] for c in own) or 1
        for c in own:
            c["shares"][p] = round(c["shares"][p] / tot, 4)
    od = raw.get("on_day") or {}
    on_day = {"minutes": _int(od.get("minutes"), 0, 120, 10), "steps": text_list(od.get("steps"), 12)}
    if isinstance(od.get("ready"), bool):  # w dniu posiłku tylko odgrzać / zjeść od razu
        on_day["ready"] = od["ready"] and on_day["minutes"] <= READY_MINUTES
    if not comps and not on_day["steps"]:
        return None
    return {"components": comps, "on_day": on_day}


READY_MINUTES = 5  # „gotowe”: w dniu posiłku najwyżej tyle minut (odgrzanie, wyjęcie z lodówki)


def is_ready(pp):
    """Danie po meal prepie jest gotowe do jedzenia: w dniu posiłku tylko odgrzać albo zjeść od razu."""
    od = pp["on_day"]
    return od["ready"] if isinstance(od.get("ready"), bool) else od["minutes"] <= READY_MINUTES


def prep_plan_of(recipe):
    """Etapy meal prepu przepisu. Bez rozbicia od agenta: danie „na zapas” = jeden etap (lodówka 3 dni),
    inne – w całości na świeżo. Bez wiedzy o składnikach zakładamy ostrożnie 2 dni w lodówce. Klucz `auto` = zgadnięte."""
    pp = clean_prep_plan(recipe.get("prep_plan"), recipe)
    if pp:
        return {**pp, "auto": False}
    prods = [i["product"] for i in recipe.get("ingredients", [])]
    steps = steps_list(recipe)
    if recipe.get("meal_prep"):
        return {"components": [{"name": recipe.get("name", "Danie")[:60], "products": prods, "steps": steps,
                                 "minutes": int(recipe.get("time") or 30), "equipment": "garnek",
                                 "fridge_days": 2, "freezes": False, "shares": {p: 1 for p in prods}}],
                "on_day": {"minutes": 5, "steps": ["Odgrzej porcję i podawaj."]}, "auto": True}
    return {"components": [], "on_day": {"minutes": int(recipe.get("time") or 15), "steps": steps}, "auto": True}


def needs_prep_plan(recipe):
    """Brak rozbicia albo rozbicie sprzed oznaczania „gotowe do jedzenia” (`on_day.ready`)."""
    pp = clean_prep_plan(recipe.get("prep_plan"), recipe)
    return pp is None or "ready" not in pp["on_day"]


# --- Przygotowanie składników (krojenie na początku gotowania) ------------------------

MISE_DEPTS = ("Warzywa i owoce", "Mięso i ryby")
_MISE_SKIP = ("mrożon", "puszk", "szynka", "passata", "konserw", "suszon", "mielon", "wędzon", "pasta")
_MISE_WASH = ("sałat", "rukol", "szpinak", "borówk", "maliny", "truskaw", "jagod", "rzeżuch", "kiełk")
_MISE_PEEL_ONLY = ("mandaryn", "pomarańcz", "klementyn")
_MISE_PEEL = ("banan", "kiwi", "cebul", "czosn", "marchew", "ziemniak", "batat", "imbir",
              "pietruszk", "seler", "burak", "dyni", "awokado", "mango", "ananas")
_MISE_CLEAN = ("pieczark", "grzyb", "boczniak")


def _clean_text(v, size):
    v = re.sub(r"\s+", " ", str(v or "")).strip().rstrip(".")[:size]
    return v[:1].lower() + v[1:]


def clean_mise(raw, recipe):
    """Normalizuje listę `mise` (składnik → czynność i rodzaj cięcia). None, gdy wejście nie jest listą."""
    if not isinstance(raw, list):
        return None
    names = {i["product"] for i in recipe.get("ingredients", [])}
    out, seen = [], set()
    for x in raw:
        if not isinstance(x, dict):
            continue
        p, a = x.get("product"), _clean_text(x.get("action"), 60)
        if p in names and p not in seen and a:
            seen.add(p)
            it = {"product": p, "action": a}
            if "cut" in x:
                it["cut"] = _clean_text(x.get("cut"), 40)
            out.append(it)
    return out


# --- Rodzaj cięcia odczytany z kroków przepisu (zanim zrobi to agent) ---
_CUTS = (  # (rdzeń w tekście, etykieta, rodzaj: f = „kostka”, p = liczba mnoga)
    ("półplastr", "półplastry", "p"), ("półplasterk", "półplastry", "p"), ("plasterk", "plastry", "p"), ("plaster", "plastry", "p"),
    ("plastr", "plastry", "p"),
    ("kostk", "kostka", "f"), ("kosteczk", "kostka", "f"), ("pask", "paski", "p"), ("piórk", "piórka", "p"),
    ("krążk", "krążki", "p"), ("krążek", "krążki", "p"), ("słupk", "słupki", "p"), ("cząstk", "cząstki", "p"),
    ("ćwiartk", "ćwiartki", "p"), ("kawałk", "kawałki", "p"), ("kawałeczk", "małe kawałki", "p"),
    ("na połówk", "połówki", "p"), ("na pół", "połówki", "p"), ("zapałk", "zapałki", "p"), ("julienne", "zapałki", "p"),
    ("posiekaj", "posiekane", "x"), ("posiekać", "posiekane", "x"), ("zetrzyj", "starte na tarce", "x"),
    ("zetrzeć", "starte na tarce", "x"), ("na tarce", "starte na tarce", "x"),
)
_ADJ = {"cienk": ("cienka", "cienkie"), "grub": ("gruba", "grube"), "drobn": ("drobna", "drobne"),
        "duż": ("duża", "duże"), "mał": ("mała", "małe"), "średni": ("średnia", "średnie"),
        "większ": ("większa", "większe"), "krótk": ("krótka", "krótkie"), "dług": ("długa", "długie"), "mniejsz": ("mniejsza", "mniejsze")}
_PRE_CUTS = ("połówki", "ćwiartki")
_PREP_BEFORE = re.compile(r"\b(?:w|we|na)\s+(?:\S+\s+){0,2}$")
_SIZE = re.compile(r"(\d+(?:[,.]\d+)?(?:\s*[–-]\s*\d+(?:[,.]\d+)?)?)\s*(cm|mm)\b")


def _stem(product):
    w = re.split(r"[\s/(]+", product.lower().strip())[0]
    return w[:max(4, len(w) - 2)] if len(w) > 4 else w


def _cut_label(frag):
    """Etykieta cięcia z fragmentu zdania, np. „w drobną kostkę 1 cm” → „drobna kostka 1 cm”."""
    low = frag.lower()
    found = []
    for stem, label, kind in _CUTS:
        i = low.find(stem)
        # kształt tylko w konstrukcji „w kostkę”, „na cienkie plasterki” – nie „posyp posiekanym koperkiem”
        if i >= 0 and kind in "fp" and not stem.startswith("na ") and not _PREP_BEFORE.search(low[max(0, i - 30):i]):
            i = -1
        if i >= 0 and label not in [f[1] for f in found]:
            found.append((i, label, kind))
    if not found:
        return None
    found.sort()
    labels = []
    for i, label, kind in found:
        before = low[max(0, i - 14):i].split()
        adj = next((v for k, v in _ADJ.items() if before and before[-1].startswith(k)), None)
        if label == "posiekane" and re.search(r"\bdrobno\b", low):
            label = "posiekane drobno"
        elif label == "starte na tarce":
            label += " (grube oczka)" if "grub" in low else " (drobne oczka)" if "drobn" in low else ""
        elif adj and kind in "fp":
            label = f"{adj[0] if kind == 'f' else adj[1]} {label}"
        labels.append(label)
    out = labels[0] if len(labels) == 1 or " lub " not in low else " lub ".join(labels[:2])
    m = _SIZE.search(low)
    return f"{out} {m.group(1).replace('.', ',')} {m.group(2)}" if m else out


def cuts_from_steps(recipe, products):
    """{produkt: etykieta cięcia} odczytane z kroków przepisu. Fragment bez nazwy produktu („pokrój ją w kostkę”)
    dotyczy ostatnio wymienionego w tym samym zdaniu."""
    want = set(products)
    stems = {p: _stem(p) for p in dict.fromkeys(list(products) + [i["product"] for i in recipe.get("ingredients", [])])}
    out = {}
    for step in steps_list(recipe):
        for sentence in re.split(r"[.;!?]\s*", step):
            last = []
            for frag in re.split(r",\s*|\s+a\s+(?=\w)", sentence):
                low = frag.lower()
                named = [p for p, st in stems.items() if st and st in low]
                label = _cut_label(frag)
                for p in (named or last) if label else ():
                    if p not in out or out[p] in _PRE_CUTS:  # „przekrój na pół…, pokrój w plasterki” → plasterki
                        out[p] = label
                if named:
                    last = named
    return {p: c for p, c in out.items() if p in want}


def _mise_guess(name, prod):
    n = name.lower()
    if prod.get("dept") not in MISE_DEPTS or any(w in n for w in _MISE_SKIP):
        return None
    if any(w in n for w in _MISE_WASH):
        return "umyj"
    if any(w in n for w in _MISE_PEEL_ONLY):
        return "obierz"
    if any(w in n for w in _MISE_PEEL):
        return "obierz i pokrój"
    if any(w in n for w in _MISE_CLEAN):
        return "oczyść i pokrój"
    if prod.get("dept") == "Mięso i ryby":
        return "pokrój"
    return "umyj i pokrój"


def mise_of(recipe, prods):
    """Co przygotować przed gotowaniem: {"items": [{product, action, cut, source}], "auto"}.
    `source`: "ai" (pole od agenta z rodzajem cięcia), "steps" (cięcie odczytane z kroków),
    "guess" (tylko ogólna czynność). Bez pola od agenta zgadujemy po dziale produktu (warzywa, owoce, mięso i ryby;
    bez mrożonek i puszek)."""
    m = clean_mise(recipe.get("mise"), recipe)
    auto = m is None
    if auto:
        m, seen = [], set()
        for i in recipe.get("ingredients", []):
            p = i["product"]
            a = None if p in seen else _mise_guess(p, prods.get(p) or {})
            if a:
                seen.add(p)
                m.append({"product": p, "action": a})
    need = [x["product"] for x in m if not x.get("cut")]
    from_steps = cuts_from_steps(recipe, need) if need else {}
    items = []
    for x in m:
        if x.get("cut"):
            items.append({**x, "source": "ai"})
        elif x["product"] in from_steps:
            items.append({**x, "cut": from_steps[x["product"]], "source": "steps"})
        else:
            items.append({**x, "cut": "", "source": "guess"})
    return {"items": items, "auto": auto}


def needs_mise(recipe):
    """Brak pola od agenta albo stare pole bez rodzaju cięcia."""
    m = clean_mise(recipe.get("mise"), recipe)
    return m is None or any("cut" not in x for x in m)


# --- Przyprawy z ilościami (nie liczą się do kcal ani zakupów) ---------------------------

# jednostka: (1, 2–4, 5+, ułamek)
SEASON_UNITS = {
    "łyżeczka": ("łyżeczka", "łyżeczki", "łyżeczek", "łyżeczki"),
    "łyżka": ("łyżka", "łyżki", "łyżek", "łyżki"),
    "szczypta": ("szczypta", "szczypty", "szczypt", "szczypty"),
    "ząbek": ("ząbek", "ząbki", "ząbków", "ząbka"),
    "gałązka": ("gałązka", "gałązki", "gałązek", "gałązki"),
    "liść": ("liść", "liście", "liści", "liścia"),
    "garść": ("garść", "garście", "garści", "garści"),
    "ml": ("ml",) * 4,
    "g": ("g",) * 4,
}
_UNIT_ALIAS = {"łyżeczki": "łyżeczka", "lyzeczka": "łyżeczka", "łyżki": "łyżka", "lyzka": "łyżka", "szczypty": "szczypta",
               "ząbki": "ząbek", "gałązki": "gałązka", "liście": "liść", "listek": "liść", "garści": "garść"}


def clean_seasonings(raw):
    """Normalizuje listę przypraw [{name, amount, unit}] na jedną porcję. None, gdy wejście nie jest listą."""
    if not isinstance(raw, list):
        return None
    out, seen = [], set()
    for x in raw:
        if not isinstance(x, dict):
            continue
        name = _clean_text(x.get("name"), 50)
        unit = str(x.get("unit") or "").strip().lower()
        unit = _UNIT_ALIAS.get(unit, unit)
        try:
            amount = round(float(x.get("amount")), 3)
        except (TypeError, ValueError):
            continue
        if name and unit in SEASON_UNITS and amount > 0 and name not in seen:
            seen.add(name)
            out.append({"name": name, "amount": amount, "unit": unit})
    return out


def _plural(n, forms):
    if n != int(n):
        return forms[3]
    n = int(n)
    if n == 1:
        return forms[0]
    return forms[1] if n % 10 in (2, 3, 4) and n % 100 not in (12, 13, 14) else forms[2]


def _half(x):
    """Liczba do ½: 0,5 → „½”, 1,5 → „1½”, 2 → „2”."""
    x = max(0.5, round(x * 2) / 2)
    whole = int(x)
    return (str(whole) if whole else "") + ("½" if x != whole else "")


def seasoning_text(amount, unit):
    """Ilość przyprawy po przeliczeniu na porcje, w kuchennych miarach: 3 łyżeczki → 1 łyżka, 8 szczypt → łyżeczka."""
    if unit == "szczypta" and amount >= 4:
        amount, unit = amount / 8, "łyżeczka"
    if unit == "łyżeczka" and amount >= 3:
        amount, unit = amount / 3, "łyżka"
    if unit in ("ml", "g"):
        return f"{max(1, round(amount))} {unit}"
    if unit in ("szczypta", "ząbek", "gałązka", "liść", "garść"):
        n = max(1, round(amount))
        return f"{n} {_plural(n, SEASON_UNITS[unit])}"
    x = max(0.5, round(amount * 2) / 2)
    if x == 0.5:
        return f"pół {SEASON_UNITS[unit][3]}"
    return f"{_half(x)} {_plural(x, SEASON_UNITS[unit])}"


def portions_factor(recipe, amounts):
    """Ile porcji bazowych przepisu jest w `amounts` ({produkt: g}) – do przeliczenia przypraw."""
    base = ingredients_map(recipe)
    tot = sum(base.values())
    return sum(float(amounts.get(k, 0)) for k in base) / tot if tot else 1


# --- Składniki wymienione w krokach (do podpowiedzi „ile i który” przy każdym kroku) -------------

def _word_stems(name):
    return [w[:max(4, len(w) - 2)] if len(w) > 4 else w
            for w in re.split(r"[\s/(),.]+", re.sub(r"\(.*?\)", " ", name.lower())) if len(w) >= 3]


_ADJ_END = re.compile(r"(?:n[yaei]|n[yi]e|w[yae]|sk[ia]|skie|ck[ia]|ckie|ł[yae]|dk[ai]|kie|ż[yae]|od[yae])$")


def _alt_stems(name):
    """Dalsze słowa nazwy, które same wskazują produkt („kasza jęczmienna pęczak” → „pęczak”) – bez przymiotników."""
    words = [w for w in re.split(r"[\s/(),.]+", re.sub(r"\(.*?\)", " ", name.lower())) if w][1:]
    words = [w for w in words if len(w) >= 4]
    out = [w[:max(4, len(w) - 2)] if len(w) > 4 else w for w in words if not _ADJ_END.search(w)]
    if name.lower().startswith("woda"):  # „wodą”, „wody”, „wodzie” – krótkie słowo odmienia się w rdzeniu
        out += ["wod"]
    return out


_SPICY = re.compile(r"dopraw|przypraw|posyp|szczypt|zamarynuj|natrzyj")


def step_refs(steps, products, seasonings=()):
    """Składniki wymienione w krokach – do podpowiedzi „który i ile” przy każdym kroku.
    Zwraca {"steps": [[{"name", "kind", "first"}]], "other": [produkty bez wzmianki w krokach]}.
    `kind` = "product" albo "seasoning"; `first` = numer kroku (od 0), w którym składnik pojawił się pierwszy raz
    (przy kolejnej wzmiance to „ta sama cebula z kroku 1”).
    Gdy kilka nazw ma ten sam rdzeń (cebula / cebula czerwona, papryka czerwona / papryka wędzona), wygrywa ta,
    której więcej słów pasuje; przy remisie przyprawa w zdaniu o doprawianiu (produkt w pozostałych), potem krótsza
    nazwa, potem ta, której jeszcze nie było."""
    cands = [(p, "product", _word_stems(p)) for p in dict.fromkeys(products)]
    cands += [(s, "seasoning", _word_stems(s)) for s in dict.fromkeys(seasonings) if s not in products]
    cands = [c for c in cands if c[2]]
    first, out = {}, []
    for i, step in enumerate(steps):
        low = step.lower()
        spicy = bool(_SPICY.search(low))
        groups = {}
        for name, kind, st in cands:
            m = None
            for key in [st[0]] + _alt_stems(name):
                m = re.search(r"(?<![\wąćęłńóśźż])" + re.escape(key), low)
                if m:
                    break
            if m:
                score = sum(1 for w in st[1:] if re.search(r"(?<![\wąćęłńóśźż])" + re.escape(w), low))
                groups.setdefault(key, []).append((-score, (kind == "seasoning") != spicy, len(st), name in first,
                                                      m.start(), name, kind))
        refs = sorted(min(g)[4:] for g in groups.values())
        for _, name, _ in refs:
            first.setdefault(name, i)
        out.append([{"name": n, "kind": k, "first": first[n]} for _, n, k in refs])
    return {"steps": out, "other": [p for p in dict.fromkeys(products) if p not in first]}


_SERVE = re.compile(r"^(?:podgrzej|odgrzej|podaj|podawaj|serwuj|udekoruj|przełóż na talerz)|przed podaniem")


def step_stages(recipe, pp):
    """Etap meal prepu każdego kroku pełnego przepisu (lista równoległa do steps_list): nazwa etapu albo None
    (dzień posiłku). Krok idzie do dnia posiłku, gdy wymienia produkt dokładany na świeżo albo mówi o odgrzewaniu
    i podawaniu albo gdy produktów na świeżo jest w nim co najmniej tyle, co produktów etapów; inaczej do etapu,
    którego produkty wymienia (przy kilku – do późniejszego); krok bez składników –
    jak poprzedni. To tylko podpowiedź przy kroku (przygaszenie) – żaden krok nie znika."""
    comps = pp["components"]
    steps = steps_list(recipe)
    if not comps:
        return [None] * len(steps)
    owner, order = {}, {c["name"]: i for i, c in enumerate(comps)}
    for c in comps:
        for k in c["products"]:
            owner.setdefault(k, c["name"])
    refs = step_refs(steps, [x["product"] for x in recipe.get("ingredients") or []])["steps"]
    prev, out = comps[0]["name"], []
    for st, rs in zip(steps, refs):
        names = [owner[x["name"]] for x in rs if x["name"] in owner]
        fresh = sum(1 for x in rs if x["name"] not in owner)
        if _SERVE.search(st.lower().strip()) or (fresh and fresh >= len(names)):
            key = None
        elif names:
            key = max(names, key=order.get)
        else:
            key = prev
        out.append(key)
        prev = key
    # Etap bez żadnego kroku (np. „Obierz marchew i ogórka” – ogórek jest na świeżo) przejmuje kroki z dnia
    # posiłku, które wymieniają jego produkty – inaczej w sesji nie byłoby widać, co zrobić.
    for c in comps:
        if c["name"] not in out:
            mine = set(c["products"])
            for i, rs in enumerate(refs):
                if out[i] is None and not _SERVE.search(steps[i].lower().strip()) and mine & {x["name"] for x in rs}:
                    out[i] = c["name"]
    return out


# --- Kontrola dokładności przepisu (woda i słodziki w krokach, pieczywo, pełne kroki etapów) --------

CHECK_V = 3   # wersja kontroli (3 = obiady gotowe z meal prepu); przepis poprawiony przez agenta dostaje `check_v` i nie wraca do kolejki
_BREAD_WORDS = ("chleb", "bułka", "bułki", "tortill", "pita", "wafle", "bagietk", "pieczywo", "grzank", "bajgiel")
_BREAD_TEXT = re.compile(r"pieczyw|chleb|kanapk|grzank|kromk|bułk|tost|smarow|^pasta")
_WATER = re.compile(r"(?<![\wąćęłńóśźż])(?:wod[aęyą]|wodzie)(?![\wąćęłńóśźż])")


def is_bread(name, prod=None):
    """Produkt to pieczywo (do kanapek, past, zup) – nie bułka tarta ani mąka."""
    n = (name or "").lower()
    if "tarta" in n or "mąka" in n:
        return False
    return any(w in n for w in _BREAD_WORDS) or (n.startswith("chleb") and (prod or {}).get("dept", "").startswith("Pieczywo"))


def needs_bread(recipe):
    """Danie podawane z pieczywem (pasta, kanapki, tosty…) bez pieczywa w składnikach – kcal i porcja bez chleba."""
    if any(is_bread(i["product"]) for i in recipe.get("ingredients", [])):
        return False
    if "obiad" in (recipe.get("slots") or []) and len(recipe.get("slots") or []) == 1:
        return False
    text = " ".join([(recipe.get("name") or "").lower()] + [x.lower() for x in steps_list(recipe)])
    return bool(_BREAD_TEXT.search(text)) and "makaron" not in text


def _seas_mentioned(steps, names):
    return {x["name"] for refs in step_refs(steps, [], names)["steps"] for x in refs}


def missing_in_steps(recipe):
    """Składniki i przyprawy, których żaden krok nie wymienia, oraz woda użyta w krokach bez ilości."""
    steps = steps_list(recipe)
    if not steps:
        return []
    products = [i["product"] for i in recipe.get("ingredients", [])]
    seas = [x["name"] for x in seasonings_of(recipe)]
    out = list(step_refs(steps, products, seas)["other"])
    seen = _seas_mentioned(steps, seas)
    out += [n for n in seas if n not in seen]
    if any(_WATER.search(x.lower()) for x in steps) and not any("wod" in n.lower() for n in products + seas):
        out.append("woda (bez ilości)")
    return out


def prep_gaps(recipe):
    """Braki etapów meal prepu od agenta: składnik etapu bez wzmianki w jego krokach albo kroki etapów
    wyraźnie krótsze niż przepis (w sesji gotujący ma tylko kroki etapów)."""
    pp = clean_prep_plan(recipe.get("prep_plan"), recipe)
    if not pp or not pp["components"]:
        return []
    out = []
    for c in pp["components"]:
        miss = step_refs(c["steps"], c["products"])["other"]
        if miss:
            out.append(f"etap „{c['name']}” nie mówi, kiedy dodać: {', '.join(miss)}")
    words = lambda xs: sum(len(x.split()) for x in xs)  # noqa: E731
    stage = words([x for c in pp["components"] for x in c["steps"]] + pp["on_day"]["steps"])
    if stage < 0.6 * words(steps_list(recipe)):
        out.append("kroki etapów meal prepu są skrócone względem przepisu")
    return out


LUNCH_READY = ("obiad nie jest gotowy z meal prepu – jeśli danie da się w całości ugotować w sesji (niedziela "
               "albo środa) i w dniu posiłku tylko odgrzać, ułóż `prep_plan` tak, żeby `on_day.ready` = true (pełne "
               "kroki etapów, w `on_day` tylko odgrzanie); jeśli musi powstać na świeżo (np. ryba, chrupiące "
               "elementy, jajko sadzone), zostaw `ready` = false")


def check_issues(recipe):
    """Opis braków dla agenta (pusta lista = przepis kompletny albo już sprawdzony).
    v2: kroki (woda, słodziki), pieczywo, pełne etapy; v3: obiad, który mógłby być gotowy z meal prepu."""
    v = recipe.get("check_v", 0)
    if v >= CHECK_V or needs_rewrite(recipe):
        return []
    out = []
    if v < 2:
        miss = missing_in_steps(recipe)
        if miss:
            out.append("w krokach brakuje: " + ", ".join(miss))
        if needs_bread(recipe):
            out.append("danie podawane z pieczywem bez pieczywa w składnikach – dodaj je w `add_ingredients`")
        out += prep_gaps(recipe)
    if "obiad" in (recipe.get("slots") or []) and not is_ready(prep_plan_of(recipe)):
        out.append(LUNCH_READY)
    return out


def needs_check(recipe):
    return bool(check_issues(recipe))


def seasonings_of(recipe):
    return clean_seasonings(recipe.get("seasonings")) or []


def split_seasonings(recipe, pp):
    """Przyprawy przepisu rozdzielone na etapy meal prepu: ({nazwa etapu: [przyprawy]}, [przyprawy na świeżo]).
    Przyprawa idzie do etapu, którego kroki ją wymieniają; bez wzmianki – do pierwszego etapu (albo na świeżo)."""
    seas = seasonings_of(recipe)
    names = [x["name"] for x in seas]
    where = {}
    for key, steps in [(c["name"], c["steps"]) for c in pp["components"]] + [(None, pp["on_day"]["steps"])]:
        for refs in step_refs(steps, [], names)["steps"]:
            for x in refs:
                where.setdefault(x["name"], key)
    default = pp["components"][0]["name"] if pp["components"] else None
    comps, fresh = {}, []
    for x in seas:
        k = where.get(x["name"], default)
        (fresh if k is None else comps.setdefault(k, [])).append(x)
    return comps, fresh


def mise_text(items):
    """Lista `mise` jako tekst do edytora: „produkt: czynność | cięcie” w linii."""
    return "\n".join(f"{x['product']}: {x['action']}" + (f" | {x['cut']}" if x.get("cut") else "") for x in items or [])


def parse_mise_text(text):
    out = []
    for line in str(text or "").splitlines():
        if ":" in line:
            p, rest = line.split(":", 1)
            a, bar, c = rest.partition("|")
            out.append({"product": p.strip().lower(), "action": a.strip(), **({"cut": c.strip()} if bar else {})})
    return out


def recipe_facts(recipe, prods=None):
    """Opis kaloryczności przepisu (porcja bazowa) – zapisywany w polu `nutrition` przepisu."""
    prods = prods or products_map()
    ingr = ingredients_map(recipe)
    kcal, b, w, t = nutrition(ingr, prods)
    grams = round(sum(ingr.values()))
    fib, fib_missing = fiber(ingr, prods)
    per100 = [round(x * 100 / grams, 1) if grams else 0 for x in (kcal, b, w, t, fib)]
    energy = (b * 4 + w * 4 + t * 9) or 1
    return {
        "per_portion": {"kcal": round(kcal), "protein": round(b, 1), "carbs": round(w, 1), "fat": round(t, 1),
                        "fiber": fib},
        "per_100g": dict(zip(KEYS + ("fiber",), per100)),
        "fiber_missing": fib_missing,
        "grams": grams,
        "energy_split": {"protein": round(b * 4 / energy * 100), "carbs": round(w * 4 / energy * 100),
                         "fat": round(t * 9 / energy * 100)},
        "estimated_products": sorted(k for k in ingr if prods.get(k, {}).get("estimated")),
        "unknown_products": sorted(k for k in ingr if k not in prods),
    }


def refresh_all():
    """Przelicza `nutrition` wszystkich przepisów i zapisuje library/nutrition.md."""
    prods = products_map()
    recipes = storage.recipes()
    for r in recipes:
        r["nutrition"] = recipe_facts(r, prods)
    storage.save_recipes(recipes)
    write_markdown(recipes, prods)
    return recipes


def write_markdown(recipes=None, prods=None):
    prods = prods or products_map()
    recipes = recipes if recipes is not None else storage.recipes()
    slot = {"sniadanie": "śniadanie", "przekaska": "przekąska", "obiad": "obiad", "kolacja": "kolacja"}
    o = ["# Kaloryczność przepisów i produktów",
         "",
         f"Plik generowany automatycznie przez aplikację ({datetime.date.today().isoformat()}). "
         "Nie edytuj ręcznie – zmiany wprowadzaj w aplikacji (zakładka Przepisy).",
         "",
         "Wartości dla **porcji bazowej** przepisu (w planie porcje są skalowane do kcal każdej osoby). "
         "„szac.” = przepis zawiera produkty z szacowanymi wartościami.",
         "",
         "## Przepisy",
         "",
         "| Przepis | Posiłek | Porcja (g) | kcal | B (g) | W (g) | T (g) | Bł (g) | Źródło |",
         "|---|---|---|---|---|---|---|---|---|"]
    for r in sorted(recipes, key=lambda x: x["name"]):
        f = r.get("nutrition") or recipe_facts(r, prods)
        pp = f["per_portion"]
        src = (r.get("source") or {}).get("book", "")
        est = " (szac.)" if f["estimated_products"] else ""
        o.append(f"| {r['name']}{est} | {', '.join(slot.get(s, s) for s in r['slots'])} | {f['grams']} | "
                 f"{pp['kcal']} | {pp['protein']} | {pp['carbs']} | {pp['fat']} | "
                 f"{'' if f.get('fiber_missing') or pp.get('fiber') is None else pp['fiber']} | {src} |")
    o += ["", "## Produkty (na 100 g)", "",
          "| Produkt | kcal | B | W | T | Bł | Dział | Uwagi |", "|---|---|---|---|---|---|---|---|"]
    for p in sorted(prods.values(), key=lambda x: x["name"]):
        note = "szacunek AI" if p.get("estimated") else ("błonnik: szacunek AI" if p.get("fiber_estimated") else "")
        fib = "" if p.get("fiber") is None else p["fiber"]
        o.append(f"| {p['name']} | {p['kcal']} | {p['protein']} | {p['carbs']} | {p['fat']} | {fib} | "
                 f"{p.get('dept', '')} | {note} |")
    storage.write_text(storage.path("library", "nutrition.md"), "\n".join(o) + "\n")


# --- Uzupełnianie błonnika (AI) ----------------------------------------------------

FIBER_SYSTEM = """Podajesz zawartość błonnika pokarmowego (g na 100 g produktu) dla produktów spożywczych,
w stanie, w jakim są ważone w przepisie (surowe/suche, chyba że nazwa mówi inaczej), według polskich tabel
wartości odżywczych (IŻŻ) lub USDA. Zwróć wynik dla KAŻDEGO produktu z listy, z nazwą przepisaną dokładnie."""


def fill_fiber(model=None):
    """Uzupełnia `fiber` produktom, które go nie mają (szacunek AI). Zwraca liczbę uzupełnionych."""
    import ai
    missing = [p["name"] for p in storage.products() if p.get("fiber") is None]
    if not missing:
        return 0
    schema = {"type": "object", "additionalProperties": False, "required": ["products"],
              "properties": {"products": {"type": "array", "items": {
                  "type": "object", "additionalProperties": False, "required": ["name", "fiber_100g"],
                  "properties": {"name": {"type": "string"}, "fiber_100g": {"type": "number"}}}}}}
    out = ai.ask_json([{"type": "text", "text": "Produkty:\n" + "\n".join(f"- {n}" for n in missing)}], schema,
                      purpose="błonnik produktów", task="nutrition", model=model, effort="low",
                      max_tokens=8000, system=FIBER_SYSTEM)
    vals = {}
    for item in out.get("products", []):
        try:
            v = float(item.get("fiber_100g"))
        except (TypeError, ValueError):
            continue
        if 0 <= v <= 90:
            vals[item.get("name")] = round(v, 1)
    with storage.LOCK:
        products = storage.products()
        n = 0
        for p in products:
            if p.get("fiber") is None and p["name"] in vals:
                p["fiber"], p["fiber_estimated"] = vals[p["name"]], True
                n += 1
        storage.save_products(products)
        refresh_all()
    return n
