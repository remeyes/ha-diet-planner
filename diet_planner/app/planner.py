"""Generator jadłospisu, przeliczanie porcji i listy zakupów."""
import datetime
import hashlib
import itertools
import json
import math
import random
import re

import mdfields
import storage
from nutrition import amount_text, instructions, mise_of, nutrition, prep_plan_of, rnd, serving_of  # noqa: F401 (używane też przez inne moduły)
from nutrition import is_ready, portions_factor, seasoning_text, seasonings_of, split_seasonings, step_refs
from nutrition import step_stages, steps_list

DAY_NAMES = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"]
DAY_SHORT = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"]
SLOT_LABEL = {"sniadanie": "Śniadanie", "przekaska": "Przekąska", "obiad": "Obiad", "kolacja": "Kolacja"}

K = {
    "sex": "Dane podstawowe / Płeć", "age": "Dane podstawowe / Wiek",
    "height": "Dane podstawowe / Wzrost (cm)", "weight": "Dane podstawowe / Aktualna waga (kg)",
    "activity": "Dane podstawowe / Poziom aktywności", "goal": "Cel / Cel główny",
    "kcal": "Zapotrzebowanie / Zapotrzebowanie kaloryczne (kcal/dzień)",
    "allergy": "Alergie i nietolerancje (TWARDE OGRANICZENIE) / Alergie",
    "intol": "Alergie i nietolerancje (TWARDE OGRANICZENIE) / Nietolerancje (np. laktoza, gluten)",
    "diet": "Styl żywienia / Rodzaj diety",
    "dislike": "Preferencje żywnościowe / Nie lubi / unika",
}
S = {
    "weekday": "Organizacja gotowania / Czas na gotowanie w dni robocze",
    "weekend": "Organizacja gotowania / Czas na gotowanie w weekend",
    "prep": "Organizacja gotowania / Meal prep / gotowanie na zapas",
    "length": "Plan / Domyślna długość planu",
}
ACTIVITY = [("bardzo", 1.9), ("wysok", 1.725), ("umiark", 1.55), ("lekk", 1.375), ("siedz", 1.2)]
ALLERGEN_WORDS = {
    "gluten": ["gluten", "pszen", "celiak"], "laktoza": ["laktoz", "nabiał", "nabial", "mlek", "mleko"],
    "jaja": ["jaj"], "ryby": ["ryb"], "orzechy": ["orzech"],
}
IGNORE_WORDS = {"", "brak", "nie", "nie ma", "todo", "żadne", "zadne", "-", "nic"}


def num(v):
    m = re.search(r"\d+(?:[.,]\d+)?", str(v or ""))
    return float(m.group().replace(",", ".")) if m else None


# --- Dane wejściowe ------------------------------------------------------------

def people():
    out = []
    for pid, p in storage.profile_files().items():
        parsed = mdfields.parse(p.read_text(encoding="utf-8"))
        name = parsed["title"].split(":", 1)[-1].strip() or pid.capitalize()
        out.append({"id": pid, "name": name,
                    "fields": {k: f["value"] for k, f in parsed["fields"].items()}})
    return out


def settings():
    parsed = mdfields.parse(storage.settings_file().read_text(encoding="utf-8"))
    return {"fields": {k: f["value"] for k, f in parsed["fields"].items()},
            "meals": (parsed["meals"] or {}).get("rows") or []}


def slot_for(name, share):
    n = name.lower()
    if "obiad" in n:
        return "obiad"
    if "kolac" in n:
        return "kolacja"
    if "śniad" in n and not n.startswith("ii") and "drugie" not in n:
        return "sniadanie"
    if any(w in n for w in ("ii ", "podwiecz", "przek", "lunch", "drugie")):
        return "przekaska"
    return "obiad" if share >= 20 else "przekaska"


def meal_slots(st):
    rows = st["meals"] or [
        {"name": "Śniadanie", "time": "07:30", "share": "25"}, {"name": "II śniadanie", "time": "10:30", "share": "10"},
        {"name": "Obiad", "time": "13:30", "share": "30"}, {"name": "Podwieczorek", "time": "16:30", "share": "10"},
        {"name": "Kolacja", "time": "19:30", "share": "25"}]
    slots = []
    for r in rows:
        share = num(r.get("share")) or 0
        time = r.get("time") if re.match(r"^\d{1,2}:\d{2}$", r.get("time") or "") else ""
        slot = slot_for(r["name"], share)
        slots.append({"name": r["name"], "time": time, "share": share, "slot": slot, "ready": slot == "przekaska"})
    total = sum(s["share"] for s in slots) or 1
    for s in slots:
        s["share"] = s["share"] / total
    return slots


def sex_of(fields):
    s = (fields.get(K["sex"]) or "").strip().lower()
    if re.match(r"^(m|mężczyzna|facet)", s):
        return "M"
    if re.match(r"^(k|kobieta)", s):
        return "K"
    return None


DEFAULT_KCAL = {}  # opcjonalnie: {id_profilu: kcal} – domyślny cel, gdy profil nie ma danych


def target(person):
    f = person["fields"]
    sex = sex_of(f)
    minimum = 1500 if sex == "M" else 1200
    kcal = num(f.get(K["kcal"]))
    if kcal:
        return {"kcal": round(kcal), "source": "z profilu", "estimate": False, "min": minimum}
    age, h, w = num(f.get(K["age"])), num(f.get(K["height"])), num(f.get(K["weight"]))
    act = next((m for p, m in ACTIVITY if p in (f.get(K["activity"]) or "").lower()), None)
    goal = (f.get(K["goal"]) or "").lower()
    adj = -0.15 if "reduk" in goal else 0.075 if "mas" in goal else 0
    if sex and age and h and w and act:
        bmr = 10 * w + 6.25 * h - 5 * age + (5 if sex == "M" else -161)
        kcal = round(bmr * act * (1 + adj) / 10) * 10
        return {"kcal": kcal, "source": "szacunek (Mifflin–St Jeor)", "estimate": True, "min": minimum}
    base = DEFAULT_KCAL.get(person["id"]) or {"M": 2500, "K": 1900}.get(sex, 2200)
    return {"kcal": base, "source": "założenie domyślne – uzupełnij profil", "estimate": True, "min": minimum}


def exclusions(ppl):
    tags, words, notes = set(), set(), []
    for p in ppl:
        f = p["fields"]
        for key in ("allergy", "intol", "dislike"):
            for tok in re.split(r"[,;/\n]| i | oraz ", (f.get(K[key]) or "").lower()):
                tok = tok.strip(" .()")
                if tok in IGNORE_WORDS or len(tok) < 3:
                    continue
                hit = [t for t, ws in ALLERGEN_WORDS.items() if any(w in tok for w in ws)]
                tags.update(hit)
                words.add(tok[:-1] if len(tok) > 5 else tok)
                notes.append(f"{p['name']}: {tok}")
        diet = (f.get(K["diet"]) or "").lower()
        if "wegan" in diet:
            tags.update({"mięso", "ryby", "laktoza", "jaja"})
        elif "wegetaria" in diet:
            tags.update({"mięso", "ryby"})
        elif "peskat" in diet:
            tags.add("mięso")
        if "bez nabiał" in diet or "bez laktoz" in diet:
            tags.add("laktoza")
        if "bez gluten" in diet:
            tags.add("gluten")
        if diet and any(x in diet for x in ("wegan", "wegetaria", "peskat", "bez ")):
            notes.append(f"{p['name']}: dieta {diet}")
    return {"tags": sorted(tags), "words": sorted(words), "notes": notes}


def recipe_ok(r, excl, prods):
    for ing in r["ingredients"]:
        prod = prods.get(ing["product"], {})
        if set(prod.get("tags", [])) & set(excl["tags"]):
            return False
        name = ing["product"].lower()
        if any(w in name for w in excl["words"]):
            return False
    return True


# --- Porcje i wartości -----------------------------------------------------------

def portion(recipe, kcal, prods):
    base = {i["product"]: i["grams"] for i in recipe["ingredients"]}
    bk = nutrition(base, prods)[0] or 1
    f = kcal / bk
    return {k: rnd(prods.get(k, {}), g * f) for k, g in base.items()}


# --- Podział posiłku między osoby ----------------------------------------------------

MAX_PARTS = 5          # garnek dzielimy najwyżej na tyle równych części
COMP_MIN, COMP_MAX = 0.75, 1.3   # granice przeskalowania posiłków „każdy osobno” przy wyrównaniu dnia


def split_options(targets, limit=3):
    """Najlepsze podziały garnka na równe części (suma ≤ MAX_PARTS), od najbliższego proporcji kcal.
    Każda opcja to {osoba: liczba części}; podziały nieskrócone (2:2) pomijamy."""
    pids = list(targets)
    total = sum(targets.values())
    if not pids or len(pids) > MAX_PARTS or total <= 0:
        return []
    opts = []
    for combo in itertools.product(range(1, MAX_PARTS + 1), repeat=len(pids)):
        n = sum(combo)
        if n > MAX_PARTS or math.gcd(*combo) > 1:
            continue
        err = sum(abs(c / n - targets[p] / total) for c, p in zip(combo, pids))
        opts.append((round(err, 6), n, dict(zip(pids, combo))))
    return [o[2] for o in sorted(opts, key=lambda o: (o[0], o[1]))[:limit]]


def split_parts(targets):
    """Podział garnka najbliższy proporcji kcal (albo None, gdy się nie da)."""
    opts = split_options(targets, 1)
    return opts[0] if opts else None


def split_pieces(targets, unit_kcal):
    """Całkowita liczba sztuk dla osób (metoda największych reszt), co najmniej 1 na osobę."""
    total = sum(targets.values())
    units = max(len(targets), round(total / unit_kcal)) if unit_kcal > 0 else len(targets)
    ideal = {p: t / total * units for p, t in targets.items()}
    counts = {p: max(1, int(v)) for p, v in ideal.items()}
    while sum(counts.values()) < units:
        p = max(ideal, key=lambda x: ideal[x] - counts[x])
        counts[p] += 1
    while sum(counts.values()) > units:
        p = max((x for x in counts if counts[x] > 1), key=lambda x: counts[x] - ideal[x], default=None)
        if p is None:
            break
        counts[p] -= 1
    return counts


def _scaled(recipe, factor, prods):
    return {i["product"]: rnd(prods.get(i["product"], {}), i["grams"] * factor) for i in recipe["ingredients"]}


def _share_of(total, part):
    return {k: round(g * part, 1) for k, g in total.items()}


def assign_meal(m, recipe, kcal_targets, prods, parts=None):
    """Ustala porcje posiłku: wspólny garnek dzielony na części, sztuki albo każdy osobno.
    `parts` – wymuszony podział garnka (dobierany dla całego dnia w assign_day)."""
    m.pop("split", None)
    sv = serving_of(recipe)
    base_kcal = nutrition({i["product"]: i["grams"] for i in recipe["ingredients"]}, prods)[0] or 1
    total_kcal = sum(kcal_targets.values())
    if sv["mode"] == "pieces":
        unit_kcal = base_kcal / sv["units_per_portion"]
        counts = split_pieces(kcal_targets, unit_kcal)
        units = sum(counts.values())
        total = _scaled(recipe, units / sv["units_per_portion"], prods)
        m["portions"] = {p: _share_of(total, c / units) for p, c in counts.items()}
        m["split"] = {"mode": "pieces", "unit": sv["unit"], "counts": counts, "total_units": units,
                      "total": total, "auto": sv["auto"]}
        return
    parts = (parts or split_parts(kcal_targets)) if sv["mode"] == "shared" else None
    if parts:
        n = sum(parts.values())
        total = _scaled(recipe, total_kcal / base_kcal, prods)
        m["portions"] = {p: _share_of(total, c / n) for p, c in parts.items()}
        m["split"] = {"mode": "shared", "parts": parts, "total_parts": n, "total": total, "auto": sv["auto"],
                      "scale": total_kcal / base_kcal}
        return
    m["portions"] = {p: portion(recipe, k, prods) for p, k in kcal_targets.items()}


def day_shares(plan, day):
    """Udział kcal posiłków dnia {id(posiłek): udział}. Pominięte posiłki (`skip`) mają 0, a ich udział rozkłada się
    proporcjonalnie na pozostałe – cel kcal dnia się nie zmienia."""
    on = [m for m in day["meals"] if not m.get("skip")]
    tot = sum(plan["slots"][m["slot"]]["share"] for m in on) or 1
    return {id(m): 0 if m.get("skip") else plan["slots"][m["slot"]]["share"] / tot for m in day["meals"]}


def skipped(day):
    return [m["slot"] for m in day["meals"] if m.get("skip")]


def clean_skip(raw, n_slots, days=None):
    """Pominięte posiłki z zapytania: {dzień: [indeksy posiłków]} → {dzień: set}. Co najmniej 1 posiłek na dzień."""
    out = {}
    for k, v in (raw or {}).items():
        try:
            d = int(k)
        except (TypeError, ValueError):
            continue
        if not 0 <= d < 7 or (days is not None and d not in days) or not isinstance(v, (list, set, tuple)):
            continue
        si = {int(x) for x in v if isinstance(x, int) and not isinstance(x, bool) and 0 <= x < n_slots}
        if len(si) >= n_slots:
            raise ValueError("Każdy dzień planu musi mieć co najmniej jeden posiłek")
        if si:
            out[d] = si
    return out


def assign_day(plan, d, lib, prods):
    """Porcje wszystkich posiłków dnia + wyrównanie kcal w posiłkach „każdy osobno”."""
    day = plan["days"][d]
    dsh = day_shares(plan, day)
    targets = {p: t["kcal"] for p, t in plan["targets"].items()}
    indiv = []
    for m in day["meals"]:
        r = lib.get(m["recipe"])
        if not r:
            m["portions"] = {}
            m.pop("split", None)
            continue
        share = dsh[id(m)]
        assign_meal(m, r, {p: k * share for p, k in targets.items()}, prods)
        if "split" not in m:
            indiv.append((m, r, share))
    _balance_shared(plan, day, targets, lib, prods)
    _balance_pieces(plan, day, targets, lib, prods)
    _balance_shared(plan, day, targets, lib, prods)  # drugi raz – już z faktyczną liczbą sztuk
    if not indiv:
        return
    # Ile każdej osobie brakuje (albo zostaje) do celu dnia po posiłkach wspólnych? Wyrównujemy w posiłkach
    # „każdy osobno”. Zaokrąglenia (sztuki, 5 g) są skokowe, więc szukamy dla każdego posiłku najlepszego
    # mnożnika z siatki (dwa przejścia), zamiast jednego wspólnego.
    grid = [round(COMP_MIN + i * 0.025, 3) for i in range(int((COMP_MAX - COMP_MIN) / 0.025) + 1)]
    for p, k in targets.items():
        planned = sum(dsh[id(m)] for m in day["meals"] if m["recipe"] in lib) * k
        fixed = sum(nutrition(m["portions"].get(p, {}), prods)[0] for m in day["meals"]
                    if m["recipe"] in lib and "split" in m)
        cache = {}

        def kcal_of(i, f):
            if (i, f) not in cache:
                m, r, share = indiv[i]
                por = portion(r, k * share * f, prods)
                cache[(i, f)] = (nutrition(por, prods)[0], por)
            return cache[(i, f)]
        chosen = [1.0] * len(indiv)
        for _ in range(2):
            for i in range(len(indiv)):
                rest = fixed + sum(kcal_of(j, chosen[j])[0] for j in range(len(indiv)) if j != i)
                chosen[i] = min(grid, key=lambda f: (abs(rest + kcal_of(i, f)[0] - planned), abs(f - 1)))
        for i, (m, _, _) in enumerate(indiv):
            m["portions"][p] = kcal_of(i, chosen[i])[1]


def _balance_shared(plan, day, targets, lib, prods):
    """Przy wspólnych garnkach w dniu dobiera ich podziały razem (np. obiad 3:2, kolacja 1:1) oraz – gdy trzeba –
    lekko zmienia wielkość garnków (±15%), żeby suma dnia każdej osoby była jak najbliżej celu.
    Resztę wyrównują posiłki „każdy osobno”."""
    shared = [m for m in day["meals"] if (m.get("split") or {}).get("mode") == "shared"]
    if not shared:
        return
    share = day_shares(plan, day)
    opts, kcal_tot = [], {}
    for m in shared:
        opts.append(split_options({p: k * share[id(m)] for p, k in targets.items()}))
        kcal_tot[id(m)] = nutrition(m["split"]["total"], prods)[0]
    fixed = {p: 0.0 for p in targets}  # sztuki i posiłki „każdy osobno” (wg celu)
    for m in day["meals"]:
        if m["recipe"] not in lib or m in shared:
            continue
        for p, k in targets.items():
            fixed[p] += (nutrition(m["portions"].get(p, {}), prods)[0] if m.get("split")
                         else k * share[id(m)])
    planned = {p: k * sum(share[id(m)] for m in day["meals"] if m["recipe"] in lib) for p, k in targets.items()}
    grid = [round(0.85 + i * 0.025, 3) for i in range(13)]
    totals = {}  # (posiłek, mnożnik) -> (składniki całego garnka, kcal) – po zaokrągleniu do sztuk/5 g

    def pot(i, g):
        if (i, g) not in totals:
            m = shared[i]
            tot = _scaled(lib[m["recipe"]], m["split"]["scale"] * g, prods) if g != 1 else m["split"]["total"]
            totals[(i, g)] = (tot, nutrition(tot, prods)[0])
        return totals[(i, g)]

    def error(combo, gs):
        err = sum(abs(g - 1) * 0.04 for g in gs)  # bez potrzeby nie zmieniamy wielkości garnka
        for p in targets:
            got = fixed[p] + sum(pot(i, gs[i])[1] * c[p] / sum(c.values()) for i, c in enumerate(combo))
            err += abs(got - planned[p]) / planned[p]
        return err

    best = None
    for g in grid:  # wspólny mnożnik + wszystkie kombinacje podziałów
        gs = [g] * len(shared)
        for combo in itertools.product(*opts):
            rank = sum(opts[i].index(c) for i, c in enumerate(combo))  # przy remisie – podziały najbliższe proporcji
            key = (round(error(combo, gs), 4), rank)
            if best is None or key < best[0]:
                best = (key, combo, gs)
    _, combo, gs = best
    gs = list(gs)
    for _ in range(2):  # dopracowanie: osobny mnożnik dla każdego garnka (zaokrąglenia sztuk są skokowe)
        for i in range(len(shared)):
            gs[i] = min(grid, key=lambda g: (round(error(combo, gs[:i] + [g] + gs[i + 1:]), 4), abs(g - 1)))
    for i, (m, parts) in enumerate(zip(shared, combo)):
        tot, _ = pot(i, gs[i])
        if gs[i] != 1:
            m["split"]["scale"] *= gs[i]
            m["split"]["total"] = tot
        n = sum(parts.values())
        m["portions"] = {p: _share_of(tot, c / n) for p, c in parts.items()}
        m["split"].update(parts=parts, total_parts=n)


# --- Generowanie -------------------------------------------------------------------

def week_dates(week):
    y, w = int(week[:4]), int(week[-2:])
    start = datetime.date.fromisocalendar(y, w, 1)
    return [start + datetime.timedelta(days=i) for i in range(7)]


def current_week(date=None):
    y, w, _ = (date or datetime.date.today()).isocalendar()
    return f"{y}-W{w:02d}"


PREP_MODES = ("none", "every2", "weekly")


def plan_length(st):
    """Domyślna długość planu z ustawień (1–7 dni; plan obejmuje jeden tydzień)."""
    n = num(st["fields"].get(S["length"]))
    return max(1, min(7, int(n))) if n else 7


def default_days(st, week, today=None):
    """Dni do ułożenia domyślnie: N dni z ustawień – w bieżącym tygodniu od dziś, w innych od poniedziałku."""
    today = today or datetime.date.today()
    start = today.weekday() if current_week(today) == week else 0
    return list(range(start, min(7, start + plan_length(st))))


def clean_days(days):
    """Lista dni (0–6) z zapytania; None = cały tydzień."""
    if days is None:
        return list(range(7))
    out = sorted({int(d) for d in days if isinstance(d, int) and not isinstance(d, bool) and 0 <= d < 7})
    if not out:
        raise ValueError("Wybierz co najmniej jeden dzień planu")
    return out


def make_batches(active, prep):
    """Partie obiadów: przy meal prepie pary kolejnych układanych dni (samotny dzień = partia 1-dniowa)."""
    if not prep:
        return [[d] for d in active]
    runs, out = [], []
    for d in active:
        if runs and runs[-1][-1] == d - 1:
            runs[-1].append(d)
        else:
            runs.append([d])
    for run in runs:
        out += [run[i:i + 2] for i in range(0, len(run), 2)]
    return out


def is_off(day):
    return bool(day.get("off"))


def prep_mode_default(st):
    v = (st["fields"].get(S["prep"]) or "tak").lower()
    if any(w in v for w in ("tydzie", "tydzień", "niedziel", "cały", "caly")):
        return "weekly"
    return "none" if v[:3].strip().startswith("nie") else "every2"


def fresh_minutes(r):
    """Ile czasu zostaje na dzień posiłku przy meal prepie tygodniowym."""
    return prep_plan_of(r)["on_day"]["minutes"]


def prep_minutes(r):
    """Łączny czas etapów robionych z wyprzedzeniem (niedzielna sesja)."""
    return sum(c["minutes"] for c in prep_plan_of(r)["components"])


WEEKLY_PREP_LIMIT = 60   # w trybie tygodniowym unikamy dań, których etapy zajmują więcej


def slot_ready(s, weekly=False):
    """Posiłek, który ma być gotowy z meal prepu (drugie śniadanie, podwieczorek – zwykle w pracy).
    Przy meal prepie na cały tydzień także obiad: robimy go w całości w sesji (niedziela / środa),
    a w dniu posiłku tylko odgrzewamy."""
    return bool(s.get("ready", s.get("slot") == "przekaska")) or (weekly and s.get("slot") == "obiad")


def ready_for(r, d):
    """Danie da się w całości przygotować w sesji (niedziela / środa) na dzień d, a w dniu posiłku
    zostaje tylko odgrzanie albo zjedzenie od razu."""
    pp = prep_plan_of(r)
    return is_ready(pp) and all(place(d, c)[0] is not None for c in pp["components"])


READY_POOL = 12  # tyle dań „gotowych z meal prepu” na posiłek, żeby przy samych gotowych dania się nie powtarzały
RECENT_PENALTY = {1: 3, 2: 2, 3: 1}  # kara za danie sprzed 1 / 2 / 3 tygodni


def recent_use(week, n=3):
    """{id dania: ile planów temu jedzone ostatnio (1 = poprzedni plan)} – z n planów przed tygodniem `week`."""
    out = {}
    weeks = [w for w in storage.list_weeks() if w < week][-n:]
    for ago, w in enumerate(reversed(weeks), 1):
        for d in (storage.load_plan(w) or {}).get("days", []):
            for m in d.get("meals", []):
                if m.get("recipe"):
                    out.setdefault(m["recipe"], ago)
    return out


def ready_pool_ok(cands):
    """Czy dań gotowych z meal prepu jest dość, żeby wybierać tylko spośród nich (bez powtórek co tydzień)."""
    return sum(1 for r in cands if any(ready_for(r, d) for d in range(7))) >= READY_POOL


def _pick(cands, used, avoid, limit, rng, prefer_prep=False, weekly=False, ready_day=None, recent=None,
          strict_ready=True):
    """Najlepsze danie: gotowe z meal prepu (gdy wymagane), w limicie czasu, bez powtórek w tygodniu,
    a potem najdawniej jedzone. Przy małej puli gotowych dań (`strict_ready` = False) gotowość jest
    tylko preferencją – nie może wymusić tego samego dania co w zeszłym tygodniu."""
    if not cands:
        return None
    recent = recent or {}
    ready_days = [] if ready_day is None else ready_day if isinstance(ready_day, list) else [ready_day]

    def score(r):
        t = fresh_minutes(r) if weekly else r["time"]
        not_ready = not all(ready_for(r, d) for d in ready_days)
        ago = recent.get(r["id"])
        n = used.get(r["id"], 0)
        head = ((t > limit) if limit else False,
                (prep_minutes(r) > WEEKLY_PREP_LIMIT) if weekly else False,
                (not r.get("meal_prep")) if prefer_prep else False, r["id"] in avoid)
        if strict_ready:
            return (not_ready, *head, n, RECENT_PENALTY.get(ago, 0), rng.random())
        # mała pula gotowych: gotowe danie może wrócić raz w tygodniu, ale nie z zeszłego tygodnia
        return (False, *head, n >= 2, ago == 1, not_ready, n, RECENT_PENALTY.get(ago, 0), rng.random())
    return min(cands, key=score)


PREP_LIMITS = (0, 60, 90, 120, 180)   # limit niedzielnej sesji w minutach (0 = bez limitu)
DEFAULT_PREP_LIMIT = 120


def _sunday_cost(r):
    """Przybliżona praca przy kuchni w niedzielę dla jednego przepisu (etapy z wyprzedzeniem)."""
    return sum(c["minutes"] * ACTIVE_SHARE.get(c["equipment"], 1) for c in prep_plan_of(r)["components"])


def _sunday_minutes(plan, lib, prods):
    ses = next((s for s in weekly_prep(plan, lib, prods)["sessions"] if s["day"] == SUNDAY), None)
    return ses["minutes"] if ses else 0


def fit_prep_limit(plan, lib, prods, ok, lim_wd, rng, max_steps=25, frozen=()):
    """Zamienia najbardziej pracochłonne (w niedzielę) dania na prostsze, aż sesja zmieści się w limicie.
    Dotyczy całych partii meal prepu i wszystkich wystąpień danego dania w tygodniu."""
    limit = plan["prep_limit"]
    before = _sunday_minutes(plan, lib, prods)
    now, replaced, tried = before, [], set()
    for _ in range(max_steps):
        if now <= limit:
            break
        used = {}
        for day in plan["days"]:
            for m in day["meals"]:
                used[m["recipe"]] = used.get(m["recipe"], 0) + 1
        # danie o największej niedzielnej pracy, którego jeszcze nie próbowaliśmy zamienić
        rid = max((r for r in used if r in lib and r not in tried), key=lambda r: _sunday_cost(lib[r]), default=None)
        if rid is None or _sunday_cost(lib[rid]) <= 0:
            break
        tried.add(rid)
        cost = _sunday_cost(lib[rid])
        snapshot = [[(m["recipe"], dict(m["portions"]), m.get("split")) for m in day["meals"]] for day in plan["days"]]
        changed_days = set()
        for d, day in enumerate(plan["days"]):
            for m in day["meals"]:
                if m["recipe"] != rid:
                    continue
                s = plan["slots"][m["slot"]]
                days_of = m.get("batch") or [d]
                if any(dd in frozen for dd in days_of):  # dni zachowane z poprzedniego planu nie zmieniają się
                    continue
                taken = {x["recipe"] for dd in days_of for x in plan["days"][dd]["meals"]}
                cands = [r for r in ok if s["slot"] in r["slots"] and r["id"] not in taken
                         and _sunday_cost(r) < cost * 0.6]
                if len(days_of) > 1:  # partia: danie musi się nadawać na zapas
                    cands = [r for r in cands if r.get("meal_prep") or prep_plan_of(r)["components"]]
                if not cands:
                    continue
                new = min(cands, key=lambda r: (slot_ready(s, True) and not all(ready_for(r, dd) for dd in days_of),
                                                fresh_minutes(r) > max(lim_wd, 20), _sunday_cost(r),
                                                used.get(r["id"], 0), rng.random()))
                for dd in days_of:
                    for x in plan["days"][dd]["meals"]:  # posiłek tej samej pory (indeks na liście ≠ numer pory)
                        if x["slot"] == m["slot"]:
                            x["recipe"] = new["id"]
                    changed_days.add(dd)
                used[new["id"]] = used.get(new["id"], 0) + len(days_of)
        if not changed_days:
            continue
        for dd in changed_days:
            assign_day(plan, dd, lib, prods)
        after = _sunday_minutes(plan, lib, prods)
        if after < now:
            replaced.append(lib[rid]["name"])
            now = after
        else:  # nie pomogło – cofamy
            for d, day in enumerate(plan["days"]):
                for m, (rec, por, sp) in zip(day["meals"], snapshot[d]):
                    m["recipe"], m["portions"] = rec, por
                    if sp is None:
                        m.pop("split", None)
                    else:
                        m["split"] = sp
    if replaced:
        plan["assumptions"].append(
            f"Limit niedzielnej sesji {fmt_minutes(limit)}: zamieniono na prostsze {len(replaced)} "
            f"{plural(len(replaced), 'danie', 'dania', 'dań')} ({', '.join(replaced)}) – sesja z ~{fmt_minutes(before)} "
            f"do ~{fmt_minutes(now)}.")
    if now > limit:
        plan["warnings"].append(
            f"Niedzielna sesja zajmie ok. {fmt_minutes(now)} – więcej niż limit {fmt_minutes(limit)}. "
            "Zmień limit albo ułóż plan ponownie.")
    return replaced


def plural(n, one, few, many):
    if n == 1:
        return one
    return few if n % 10 in (2, 3, 4) and n % 100 not in (12, 13, 14) else many


def fmt_minutes(m):
    h, mm = divmod(int(m), 60)
    return f"{h} h {mm} min" if h and mm else f"{h} h" if h else f"{mm} min"


def _off_note(plan):
    """Wpis „Poza planem: …” w założeniach – zgodny z aktualnymi dniami planu."""
    plan["assumptions"] = [a for a in plan.get("assumptions", []) if not a.startswith("Poza planem: ")]
    off = [DAY_SHORT[d] for d, day in enumerate(plan["days"]) if is_off(day)]
    if off:
        plan["assumptions"].append("Poza planem: " + ", ".join(off) + ".")


def drop_days(plan, days):
    """Usuwa wybrane dni z planu (stają się „poza planem”). Obiad na zapas zostaje w pozostałych dniach
    partii. Lista zakupów przelicza się z zachowaniem odhaczeń."""
    days = [d for d in clean_days(days) if d < len(plan["days"]) and not is_off(plan["days"][d])]
    if not days:
        raise ValueError("Wybierz dni, które są w planie")
    if all(is_off(day) or d in days for d, day in enumerate(plan["days"])):
        raise ValueError("Nie można usunąć wszystkich dni – usuń cały plan")
    prods = {p["name"]: p for p in storage.products()}
    lib = {r["id"]: r for r in storage.recipes()}
    changed = set()
    for d in days:
        for si in range(len(plan["days"][d]["meals"])):
            changed |= _detach(plan, d, si)
        for m in plan["days"][d]["meals"]:
            m["recipe"], m["portions"] = None, {}
            for k in ("split", "nutrition", "batch"):
                m.pop(k, None)
        plan["days"][d]["off"] = True
        ((plan.get("agent") or {}).get("notes") or {}).pop(str(d), None)
    for d in sorted(changed - set(days)):
        assign_day(plan, d, lib, prods)
    _off_note(plan)
    return rebuild(plan)


def _kept(keep, days, slots, grid, batch_of, skip=None):
    """Przepisuje do siatki dania dni zachowanych z poprzedniego planu (po nazwie posiłku).
    Partie meal prepu przycina do dni zachowanych. Zwraca zbiór tych dni."""
    if not keep:
        return set()
    kept = {d for d, day in enumerate(keep.get("days", [])[:7]) if d not in days and not is_off(day)}
    idx = {s["name"].strip().lower(): si for si, s in enumerate(slots)}
    old_slots = keep.get("slots") or []
    for d in kept:
        for m in keep["days"][d]["meals"]:
            name = old_slots[m["slot"]]["name"].strip().lower() if m["slot"] < len(old_slots) else ""
            si = idx.get(name)
            if si is None:
                continue
            grid[d][si] = m.get("recipe")
            if m.get("skip") and skip is not None:
                skip.setdefault(d, set()).add(si)
            b = [x for x in (m.get("batch") or []) if x in kept]
            if len(b) > 1:
                batch_of[(d, si)] = b
    return kept


def lunch_batches(days, prep, skip, si):
    """Partie obiadu (posiłek `si`) bez dni, w których ten posiłek jest pominięty – pominięcie przerywa partię."""
    return make_batches([d for d in days if si not in skip.get(d, ())], prep)


def generate(week, seed=None, menu=None, prep_mode=None, prep_limit=None, days=None, keep=None, skip=None):
    """`days` – dni (0–6) do ułożenia (None = cały tydzień); `keep` – dotychczasowy plan, z którego
    pozostałe dni przechodzą bez zmian. Dni ani układane, ani zachowane są „poza planem” (off).
    `skip` – {dzień: [indeksy posiłków]} pominięte w danym dniu (kcal dnia rozkłada się na pozostałe)."""
    ppl, st = people(), settings()
    days = clean_days(days)
    slots = meal_slots(st)
    prods = {p["name"]: p for p in storage.products()}
    lib = {r["id"]: r for r in storage.recipes()}
    rng = random.Random(seed)
    excl = exclusions(ppl)
    sf = st["fields"]
    lim_wd = num(sf.get(S["weekday"])) or 30
    lim_we = num(sf.get(S["weekend"])) or 60
    prep_mode = prep_mode if prep_mode in PREP_MODES else prep_mode_default(st)
    prep = prep_mode != "none"
    weekly = prep_mode == "weekly"
    if weekly:  # w dni robocze liczy się tylko wykończenie na świeżo
        lim_wd = min(lim_wd, 20)
    warnings = []

    def disliked(r):  # oceny 👎 przeważają o 2 lub więcej
        rt = r.get("rating") or {}
        return int(rt.get("down", 0)) - int(rt.get("up", 0)) >= 2

    ok = [r for r in lib.values() if recipe_ok(r, excl, prods) and not disliked(r)]
    skip = clean_skip(skip, len(slots), days)
    grid = [[None] * len(slots) for _ in range(7)]
    batch_of = {}
    kept = _kept(keep, days, slots, grid, batch_of, skip)
    active = sorted(set(days) | kept)
    used = {}
    for d in kept:
        for rid in grid[d]:
            if rid:
                used[rid] = used.get(rid, 0) + 1
    recent = recent_use(week) if not menu else {}

    if menu:
        for d in days:
            for si in range(len(slots)):
                grid[d][si] = menu[d][si] if si < len(menu[d]) else None
        for si, s in enumerate(slots):
            if s["slot"] == "obiad":
                for b in lunch_batches(days, prep, skip, si):
                    for d in b:
                        batch_of[(d, si)] = b
    else:
        for si, s in enumerate(slots):
            cands = [r for r in ok if s["slot"] in r["slots"]]
            if not cands:
                warnings.append(f"Brak przepisów dla „{s['name']}” po uwzględnieniu wykluczeń – dodaj przepis.")
                continue
            if s["slot"] == "obiad":
                taken = {grid[d][si] for d in kept} - {None}
                for b in lunch_batches(days, prep, skip, si):
                    cook_day = b[0] - 1 if len(b) > 1 else b[0]
                    limit = lim_we if cook_day in (-1, 5, 6) else lim_wd
                    r = _pick(cands, used, taken, limit, rng, prefer_prep=len(b) > 1, weekly=weekly,
                              ready_day=list(b) if weekly else None, recent=recent,
                              strict_ready=not weekly or ready_pool_ok(cands))
                    taken.add(r["id"])
                    used[r["id"]] = used.get(r["id"], 0) + len(b)
                    for d in b:
                        grid[d][si] = r["id"]
                        batch_of[(d, si)] = b
            else:
                strict = not (weekly and slot_ready(s, True)) or ready_pool_ok(cands)
                for d in days:
                    if si in skip.get(d, ()):
                        continue
                    avoid = set(grid[d]) | ({grid[d - 1][si]} if d else set())
                    limit = lim_we if d >= 5 else lim_wd
                    r = _pick(cands, used, avoid, limit, rng, weekly=weekly,
                              ready_day=d if weekly and slot_ready(s, True) else None, recent=recent,
                              strict_ready=strict)
                    grid[d][si] = r["id"]
                    used[r["id"]] = used.get(r["id"], 0) + 1

    targets = {p["id"]: target(p) for p in ppl}
    dates = week_dates(week)
    day_list = []
    for d in range(7):
        meals = []
        for si, s in enumerate(slots):
            off = si in skip.get(d, ())
            rid = grid[d][si] if d in active and not off else None
            m = {"slot": si, "recipe": rid, "portions": {}}
            if off and d in active:
                m["skip"] = True
            b = batch_of.get((d, si))
            if b and len(b) > 1 and d in active:
                m["batch"] = b
            meals.append(m)
        day = {"date": dates[d].isoformat(), "name": DAY_NAMES[d], "short": DAY_SHORT[d], "meals": meals}
        if d not in active:
            day["off"] = True
        day_list.append(day)

    assumptions = [f"{p['name']}: {targets[p['id']]['kcal']} kcal/dzień – {targets[p['id']]['source']}" for p in ppl]
    if excl["notes"]:
        assumptions.append("Wykluczenia: " + "; ".join(excl["notes"]))
    else:
        assumptions.append("Brak wpisanych alergii i nietolerancji – plan może zawierać gluten, laktozę, jaja i ryby.")
    for s in slots:
        if not s["time"]:
            warnings.append(f"Brak godziny posiłku „{s['name']}” w ustawieniach.")
    for p in ppl:
        t = targets[p["id"]]
        if t["kcal"] < t["min"]:
            warnings.append(f"{p['name']}: {t['kcal']} kcal to mniej niż bezpieczne minimum (~{t['min']}) – skonsultuj z lekarzem.")

    plan = {
        "week": week, "start": dates[0].isoformat(), "end": dates[-1].isoformat(),
        "generated": datetime.datetime.now().isoformat(timespec="seconds"),
        "persons": [{"id": p["id"], "name": p["name"]} for p in ppl],
        "targets": targets, "slots": slots, "days": day_list,
        "assumptions": assumptions, "warnings": warnings,
        "shopping": {"items": []}, "prep_mode": prep_mode,
    }
    for d in active:
        assign_day(plan, d, lib, prods)
    _off_note(plan)
    if weekly:
        plan["prep_limit"] = prep_limit if prep_limit in PREP_LIMITS else DEFAULT_PREP_LIMIT
        if plan["prep_limit"]:
            fit_prep_limit(plan, lib, prods, ok, lim_wd, rng, frozen=kept)
        not_ready = [f"{DAY_SHORT[d]} {slots[m['slot']]['name'].lower()}" for d, day in enumerate(plan["days"])
                     for m in day["meals"] if slot_ready(slots[m["slot"]], True) and m["recipe"] in lib
                     and not ready_for(lib[m["recipe"]], d)]
        if not_ready:
            plan["warnings"].append("Nie wszystko da się przygotować wcześniej – do zrobienia na świeżo: "
                                    + ", ".join(not_ready) + ". Przepisów gotowych z meal prepu jest za mało, "
                                    "żeby dania nie powtarzały się co tydzień – uzupełnisz je zadaniem AI "
                                    "w Ustawieniach (Instrukcje, porcjowanie i meal prep).")
        else:
            plan["assumptions"].append("Obiady, drugie śniadania i przekąski są gotowe z meal prepu (sesja w niedzielę "
                                       "lub w środę) – w dniu posiłku tylko odgrzać albo zjeść.")
    if kept:  # część dni zostaje z poprzedniego planu – razem z odhaczeniami zakupów i zadań
        carry_over(plan, keep, keys=("mise_checked",))
    return rebuild(plan)


def _balance_pieces(plan, day, targets, lib, prods):
    """Liczba sztuk każdej osoby w daniach „w sztukach” dobierana dla całego dnia (np. 2 wrapy zamiast 1,
    a za to placek mniej), żeby suma dnia była jak najbliżej celu. Posiłki „każdy osobno” liczymy wg celu."""
    pieces = [m for m in day["meals"] if (m.get("split") or {}).get("mode") == "pieces"]
    if not pieces:
        return
    share = day_shares(plan, day)
    unit = {}
    for m in pieces:
        sp = m["split"]
        unit[id(m)] = nutrition(sp["total"], prods)[0] / sp["total_units"]
    new_counts = {id(m): {} for m in pieces}
    for p, k in targets.items():
        planned = k * sum(share[id(m)] for m in day["meals"] if m["recipe"] in lib)
        fixed = sum(nutrition(m["portions"].get(p, {}), prods)[0] if m.get("split") else k * share[id(m)]
                    for m in day["meals"] if m["recipe"] in lib and m not in pieces)
        opts = []
        for m in pieces:
            ideal = k * share[id(m)] / unit[id(m)] if unit[id(m)] else 1
            lo = max(1, int(ideal) - 1)
            opts.append(list(range(lo, max(lo, int(ideal) + 2) + 1)))
        best = None
        for combo in itertools.product(*opts):
            got = fixed + sum(c * unit[id(m)] for c, m in zip(combo, pieces))
            # błąd dnia + lekka kara za odejście od „naturalnej” liczby sztuk danego posiłku
            dev = sum(abs(c * unit[id(m)] - k * share[id(m)]) for c, m in zip(combo, pieces)) / planned
            key = abs(got - planned) / planned + 0.05 * dev
            if best is None or key < best[0]:
                best = (key, combo)
        for c, m in zip(best[1], pieces):
            new_counts[id(m)][p] = c
    for m in pieces:
        sp, r = m["split"], lib[m["recipe"]]
        counts = new_counts[id(m)]
        units = sum(counts.values())
        upp = serving_of(r)["units_per_portion"]
        total = _scaled(r, units / upp, prods)
        m["portions"] = {p: _share_of(total, c / units) for p, c in counts.items()}
        sp.update(counts=counts, total_units=units, total=total)


# --- Meal prep na cały tydzień ---------------------------------------------------------

SUNDAY, MIDWEEK = -1, 2   # niedziela przed tygodniem, środa wieczorem
EQUIP_ORDER = {"piekarnik": 0, "garnek": 1, "patelnia": 2, "blender": 3, "bez obróbki": 4}


# Jaka część czasu etapu to praca przy kuchni (reszta dzieje się sama: pieczenie, gotowanie, duszenie).
ACTIVE_SHARE = {"piekarnik": 0.15, "garnek": 0.3, "patelnia": 0.8, "blender": 0.5, "bez obróbki": 1.0}
PACKING_MIN = 10
# Proste bazy, które gotuje się raz dla kilku dań („Ugotuj: ryż 450 g”).
BASE_WORDS = ("ryż", "kasza", "makaron", "ziemniak", "batat", "quinoa", "kuskus", "bulgur", "pęczak",
              "soczewica", "ciecierzyca sucha", "fasola sucha", "jajka")


def _round5(x):
    return max(5, int(5 * round(x / 5)))


def place(d, comp):
    """Gdzie przygotować etap jedzony w dniu d (0 = pn): (sesja, gdzie przechować) albo (None, 'fresh')."""
    if d + 1 <= comp["fridge_days"]:
        return SUNDAY, "fridge"
    if comp["freezes"]:
        return SUNDAY, "freezer"
    if d > MIDWEEK and d - MIDWEEK <= comp["fridge_days"]:
        return MIDWEEK, "fridge"
    return None, "fresh"


def _who(plan, m, prods_of, shares=None):
    sp = m.get("split") or {}
    P = plan["persons"]
    if sp.get("mode") == "shared":
        return ", ".join(f"{p['name']} {sp['parts'][p['id']]}/{sp['total_parts']}" for p in P)
    if sp.get("mode") == "pieces":
        return ", ".join(f"{p['name']} {sp['counts'][p['id']]} szt." for p in P)
    return "osobno: " + ", ".join(
        p["name"] + " " + " + ".join(f"{round(m['portions'].get(p['id'], {}).get(k, 0) * (shares or {}).get(k, 1))} g"
                                     for k in prods_of)
        for p in P)


def _meal_total(m):
    """Łączne gramy produktów posiłku (wszystkie osoby)."""
    total = dict((m.get("split") or {}).get("total") or {})
    if not total:
        for por in m["portions"].values():
            for k, g in por.items():
                total[k] = total.get(k, 0) + g
    return total


# --- Przygotowanie składników: krojenie na początku każdej sesji / dnia gotowania ---------

MISE_MEAT_DEPT = "Mięso i ryby"


def mise_add(acc, recipe, amounts, prods, only=None):
    """Dolicza do `acc` składniki przepisu do przygotowania (tylko produkty z `only`, gdy podane)."""
    mo = mise_of(recipe, prods)
    for it in mo["items"]:
        k = it["product"]
        g = amounts.get(k, 0)
        if g <= 0 or (only is not None and k not in only):
            continue
        e = acc.setdefault(k, {"total": 0, "cuts": {}, "auto": False})
        e["total"] += g
        e["auto"] = e["auto"] or mo["auto"]
        c = e["cuts"].setdefault(it["cut"] or it["action"], {"action": it["action"], "cut": it["cut"],
                                                             "source": it["source"], "grams": 0, "recipes": [],
                                                             "recipe_ids": []})
        c["grams"] += g
        c.setdefault("by_recipe", {})[recipe["name"]] = c.get("by_recipe", {}).get(recipe["name"], 0) + g
        if recipe["name"] not in c["recipes"]:
            c["recipes"].append(recipe["name"])
            c["recipe_ids"].append(recipe.get("id"))  # link do przepisu źródłowego


def mise_list(acc, scope, prods, checked=()):
    """Zbiorcza lista „co pokroić i ile łącznie”: warzywa i owoce najpierw, mięso i ryby na końcu."""
    out = []
    for k, e in acc.items():
        prod = prods.get(k, {})
        iid = f"mise:{scope}:{k}"
        cuts = sorted(e["cuts"].values(), key=lambda c: -c["grams"])
        for c in cuts:
            c["grams"] = round(c["grams"], 1)
            c["text"] = amount_text(prod, c["grams"])
            br = c.pop("by_recipe", None)
            if br is not None:  # ile z tego cięcia idzie do którego dania (osobne miski)
                ids = dict(zip(c["recipes"], c.get("recipe_ids") or []))
                c["split"] = [{"recipe": n, "recipe_id": ids.get(n), "grams": round(g, 1), "text": amount_text(prod, g)}
                              for n, g in br.items()]
            c["id"] = f"{iid}#{c['cut'] or c['action']}"  # subtask: jedno cięcie tego produktu
        item = {"id": iid, "product": k, "total": round(e["total"], 1), "total_text": amount_text(prod, e["total"]),
                "cuts": cuts, "auto": e["auto"], "meat": prod.get("dept") == MISE_MEAT_DEPT}
        _mise_checks(item, set(checked))
        out.append(item)
    return sorted(out, key=lambda x: (x["meat"], -x["total"], x["product"]))


def _mise_checks(item, done):
    """Stan odhaczenia pozycji i jej cięć. Id pozycji w `done` (także z wersji bez subtasków) = wszystkie cięcia."""
    whole = item["id"] in done
    for c in item["cuts"]:
        c.setdefault("id", f"{item['id']}#{c.get('cut') or c.get('action')}")  # plan sprzed subtasków
        c["checked"] = whole or c["id"] in done
    item["checked"] = all(c["checked"] for c in item["cuts"])


def mise_days(plan, lib, prods):
    """Gotowanie dzień po dniu: jedna lista przygotowania na dzień (dania z tego dnia + partie na zapas
    gotowane tego dnia wieczorem – niedzielne trafiają na poniedziałek)."""
    acc = {}
    for d, day in enumerate(plan["days"]):
        for m in day["meals"]:
            r = lib.get(m["recipe"])
            if not r:
                continue
            b = m.get("batch")
            cook = max(0, b[0] - 1) if b else d
            mise_add(acc.setdefault(cook, {}), r, _meal_total(m), prods)
    checked = plan.get("mise_checked") or []
    return {str(d): mise_list(a, f"d{d}", prods, checked) for d, a in sorted(acc.items()) if a}


def _add_seas(acc, seas, factor):
    for x in seas:
        e = acc.setdefault(x["name"], {"amount": 0, "unit": x["unit"]})
        e["amount"] += x["amount"] * factor


def _mise_cut(mise, product, recipes):
    """(cięcie, miska, gramy do miski) produktu z listy krojenia – dla podpowiedzi przy kroku."""
    item = next((x for x in mise or [] if x["product"] == product), None)
    if not item:
        return "", "", None
    c = next((c for c in item["cuts"] if set(c["recipes"]) & set(recipes)), None)
    if not c:
        return "", "", None
    many = len({n for cc in item["cuts"] for n in cc["recipes"]}) > 1
    mine = [x for x in c.get("split", []) if x["recipe"] in recipes]
    bowl = ", ".join(x["recipe"] for x in mine) if many and mine else ""
    return c.get("cut") or "", bowl, (mine[0]["text"] if bowl and len(mine) == 1 else None)


def step_items(steps, amounts, seas, prods, mise, recipes):
    """Podpowiedzi przy krokach: który składnik, ile (na całą partię), jak pokrojony i z której miski.
    {"steps": [[chip]], "other": [chip]}, chip = {name, text, cut, bowl, again, seasoning}."""
    refs = step_refs(steps, [k for k, g in amounts.items() if g > 0], list(seas))

    def chip(x, i=None):
        n = x["name"] if isinstance(x, dict) else x
        if n in seas:
            return {"name": n, "text": seasoning_text(seas[n]["amount"], seas[n]["unit"]), "cut": "", "bowl": "",
                    "again": None, "seasoning": True}
        cut, bowl, _ = _mise_cut(mise, n, recipes)
        again = x["first"] + 1 if isinstance(x, dict) and x["first"] != i else None
        return {"name": n, "text": amount_text(prods.get(n, {}), amounts[n]), "cut": cut, "bowl": bowl,
                "again": again, "seasoning": False}
    return {"steps": [[chip(x, i) for x in st] for i, st in enumerate(refs["steps"])],
            "other": [chip(n) for n in refs["other"]]}


def seas_list(seas):
    return [{"name": n, "text": seasoning_text(e["amount"], e["unit"])} for n, e in seas.items()]


SESSION_WHEN = {SUNDAY: "w niedzielę", MIDWEEK: "w środę"}


def _dish_card(acc, stages, where_all, sid, prods, mise):
    """Karta dania w sesji (P1–P3): pełny przepis z notatkami, przyprawami i przechowywaniem; ilości z etapów
    robionych w tej sesji. Kroki innych etapów dostają podpowiedź („w dniu posiłku”, „w środę”, „osobne zadanie”)."""
    r, pp = acc["_r"], acc["_pp"]
    ins = instructions(r)
    steps = ins["steps"] or steps_list(r)
    stages_of = step_stages(r, pp) if ins["steps"] else []
    where = where_all.get(r["id"], {})
    tags = []
    for k in stages_of:
        if k is None:
            tags.append("w dniu posiłku")
        elif k in acc["_here"]:
            tags.append("")
        elif k in acc["_base"]:
            tags.append(f"osobne zadanie: {acc['_base'][k]}")
        else:
            w = where.get(k, set()) - {sid}
            tags.append("w dniu posiłku" if None in w or not w else SESSION_WHEN.get(min(w), ""))
    amounts = {}
    for t in stages:
        for k, g in t["amounts"].items():
            amounts[k] = round(amounts.get(k, 0) + g, 1)
    return {"recipe": r["name"], "recipe_id": r["id"], "before": ins["prep_notes"], "steps": steps, "tags": tags,
            "seasonings": seas_list(acc["_seas"]),
            "step_items": step_items(steps, amounts, acc["_seas"], prods, mise, [r["name"]]),
            "storage": str(r.get("storage") or "").strip()[:600],
            "minutes": sum(t["minutes"] for t in stages),
            "amount_text": ", ".join(f"{k} {amount_text(prods.get(k, {}), g)}" for k, g in amounts.items())}


def weekly_prep(plan, lib, prods):
    """Sesje przygotowań (niedziela, ewentualnie środa), rozmrażanie i wykończenia na świeżo."""
    old = {t["id"]: t.get("checked", False) for s in (plan.get("prep") or {}).get("sessions", []) for t in s["tasks"]}
    old_rec = {}  # (sesja, przepis) → odhaczenia jego etapów; gdy etapy zmieniły nazwy, przenosimy „wszystko zrobione”
    for tid, ch in old.items():
        p = tid.split(":", 2)
        if len(p) == 3 and p[1] != "base":
            old_rec.setdefault((p[0], p[1]), []).append(ch)

    def was_checked(key, session, rid):
        if key in old:
            return old[key]
        prev = old_rec.get((str(session), rid)) if rid else None
        return bool(prev) and all(prev)
    checked = plan.get("mise_checked") or []
    tasks, thaw, fresh, dishes, where_all = {}, {}, {}, {}, {}
    mise_ses, mise_fresh = {}, {}
    for d, day in enumerate(plan["days"]):
        for m in day["meals"]:
            r = lib.get(m["recipe"])
            if not r:
                continue
            pp = prep_plan_of(r)
            total = _meal_total(m)
            factor = portions_factor(r, total)
            seas_comp, seas_fresh = split_seasonings(r, pp)
            in_comp = {k for c in pp["components"] for k in c["products"]}
            only_fresh = {k: g for k, g in total.items() if k not in in_comp}
            mise_add(mise_fresh.setdefault(d, {}), r, only_fresh, prods)  # składniki wykończenia na świeżo
            slot_name = plan["slots"][m["slot"]]["name"]
            fr = fresh.setdefault(str(d), {}).setdefault(str(m["slot"]), {
                "minutes": pp["on_day"]["minutes"], "steps": list(pp["on_day"]["steps"]),
                "from_fridge": [], "from_freezer": [], "auto": pp["auto"],
                "_amounts": dict(only_fresh), "_seas": {}, "_recipe": r["name"]})
            _add_seas(fr["_seas"], seas_fresh, factor)
            for c in pp["components"]:
                session, where = place(d, c)
                shares = c.get("shares") or {}
                amounts = {k: round(total.get(k, 0) * shares.get(k, 1), 1) for k in c["products"]}
                mise_add((mise_fresh.setdefault(d, {}) if session is None else mise_ses.setdefault(session, {})),
                         r, amounts, prods)
                if session is None:
                    where_all.setdefault(r["id"], {}).setdefault(c["name"], set()).add(None)
                    fr["steps"] = c["steps"] + fr["steps"]
                    fr["minutes"] += c["minutes"]
                    for k, g in amounts.items():
                        fr["_amounts"][k] = fr["_amounts"].get(k, 0) + g
                    _add_seas(fr["_seas"], seas_comp.get(c["name"], []), factor)
                    continue
                (fr["from_freezer"] if where == "freezer" else fr["from_fridge"]).append(c["name"])
                if where == "freezer":
                    thaw.setdefault(str(d - 1), []).append(f"{c['name']} – {DAY_SHORT[d]} {slot_name.lower()}")
                base = (len(c["products"]) == 1 and c["equipment"] == "garnek"
                        and any(w in c["products"][0] for w in BASE_WORDS))
                key = f"{session}:" + (f"base:{c['products'][0]}" if base else f"{r['id']}:{c['name']}")
                t = tasks.setdefault(key, {
                    "id": key, "session": session, "name": f"Ugotuj: {c['products'][0]}" if base else c["name"],
                    "recipes": [], "recipe_ids": [], "equipment": c["equipment"], "minutes": c["minutes"],
                    "steps": c["steps"], "amounts": {}, "containers": [],
                    "checked": was_checked(key, session, None if base else r["id"]), "_seas": {}})
                # P1–P3: etapy jednego dania w sesji składają się w kartę z pełnym przepisem
                dk = f"{session}:{r['id']}"
                dish = dishes.setdefault(dk, {"_r": r, "_pp": pp, "_seas": {}, "_meals": set(), "_here": set(), "_base": {}})
                if base:
                    dish["_base"][c["name"]] = t["name"]
                else:
                    t["dish"] = dk
                    dish["_here"].add(c["name"])
                if id(m) not in dish["_meals"]:
                    dish["_meals"].add(id(m))
                    _add_seas(dish["_seas"], seasonings_of(r), factor)
                where_all.setdefault(r["id"], {}).setdefault(c["name"], set()).add(session)
                t["minutes"] = max(t["minutes"], c["minutes"])
                if r["name"] not in t["recipes"]:
                    t["recipes"].append(r["name"])
                    t["recipe_ids"].append(r["id"])
                for k, g in amounts.items():
                    t["amounts"][k] = round(t["amounts"].get(k, 0) + g, 1)
                _add_seas(t["_seas"], seas_comp.get(c["name"], []), factor)
                t["containers"].append({"day": d, "slot": m["slot"], "where": where,
                                        "label": f"{c['name']} · {DAY_SHORT[d]} · {slot_name.lower()}",
                                        "who": _who(plan, m, c["products"], shares),
                                        "amount": " + ".join(amount_text(prods.get(k, {}), g) for k, g in amounts.items())})
    sessions = []
    for sid, label in ((SUNDAY, "Niedziela przed tygodniem"), (MIDWEEK, "Środa wieczorem")):
        ts = sorted((t for t in tasks.values() if t["session"] == sid),
                    key=lambda t: (EQUIP_ORDER.get(t["equipment"], 9), -t["minutes"], t["name"]))
        if not ts:
            continue
        mise = mise_list(mise_ses.get(sid, {}), f"s{sid}", prods, checked)
        for t in ts:
            seas = t.pop("_seas")
            t["amount_text"] = ", ".join(f"{k} {amount_text(prods.get(k, {}), g)}" for k, g in t["amounts"].items())
            t["seasonings"] = seas_list(seas)
            t["step_items"] = step_items(t["steps"], t["amounts"], seas, prods, mise, t["recipes"])
            t["active"] = max(1, round(t["minutes"] * ACTIVE_SHARE.get(t["equipment"], 1)))
            t["phase"] = "start" if t["equipment"] in ("piekarnik", "garnek") else "meanwhile"
        cards = {}
        for t in ts:
            dk = t.get("dish")
            if dk and dk not in cards:
                cards[dk] = _dish_card(dishes[dk], [x for x in ts if x.get("dish") == dk], where_all, sid,
                                       prods, mise)
        # Realny czas: piekarnik i garnki pracują w tle, więc liczy się praca przy kuchni (aktywna)
        # albo najdłuższe zadanie, jeśli trwa dłużej. Do tego ~10 min na pakowanie do pojemników.
        active = sum(t["active"] for t in ts) + PACKING_MIN
        longest = max(t["minutes"] for t in ts)
        sessions.append({"day": sid, "label": label, "minutes": _round5(max(longest, active)),
                         "active": _round5(active), "tasks": ts, "mise": mise, "dishes": cards})
    mise_day = {str(d): mise_list(a, f"d{d}", prods, checked) for d, a in sorted(mise_fresh.items()) if a}
    for d, slots in fresh.items():
        for fr in slots.values():
            amounts, seas, rname = fr.pop("_amounts"), fr.pop("_seas"), fr.pop("_recipe")
            fr["seasonings"] = seas_list(seas)
            fr["step_items"] = step_items(fr["steps"], amounts, seas, prods, mise_day.get(d), [rname])
    return {"sessions": sessions, "thaw": thaw, "fresh": fresh, "mise_day": mise_day}


def carry_over(new, old, keys=("agent", "generated", "mise_checked")):
    """Przenosi do nowego planu odhaczenia zakupów i zadań meal prepu oraz wybrane pola starego planu."""
    new["shopping"] = old.get("shopping", {"items": []})
    if old.get("prep"):
        new["prep"] = old["prep"]
    for k in keys:
        if old.get(k):
            new[k] = old[k]
    return new


def refresh(plan):
    """Przelicza plan po zmianie ustawień lub profili, zachowując wybrane dania (po nazwie posiłku),
    odhaczenia zakupów i zadań meal prepu. Posiłki, których wcześniej nie było, uzupełnia generator."""
    st = settings()
    slots = meal_slots(st)
    by_name, skip_names = {}, set()
    for d, day in enumerate(plan["days"]):
        for m in day["meals"]:
            name = plan["slots"][m["slot"]]["name"].strip().lower()
            by_name[(d, name)] = m.get("recipe")
            if m.get("skip"):
                skip_names.add((d, name))
    active = [d for d, day in enumerate(plan["days"][:7]) if not is_off(day)] or None
    skip = {}
    for d in range(7):
        si = [i for i, s in enumerate(slots) if (d, s["name"].strip().lower()) in skip_names]
        if si and len(si) < len(slots):
            skip[d] = si
    base = generate(plan["week"], seed=7, prep_mode=plan.get("prep_mode"), days=active, skip=skip)
    menu = [[by_name.get((d, s["name"].strip().lower())) or base["days"][d]["meals"][si]["recipe"]
             for si, s in enumerate(slots)] for d in range(7)]
    new = generate(plan["week"], menu=menu, prep_mode=plan.get("prep_mode"), prep_limit=0, days=active,
                   skip=skip)  # dania zostają
    if "prep_limit" in plan:
        new["prep_limit"] = plan["prep_limit"]
    carry_over(new, plan)
    new["refreshed"] = datetime.datetime.now().isoformat(timespec="seconds")
    return rebuild(new)


def prep_toggle(plan, task_id, checked):
    for s in (plan.get("prep") or {}).get("sessions", []):
        for t in s["tasks"]:
            if t["id"] == task_id:
                t["checked"] = bool(checked)
    return plan


MISE_FORMAT = 6  # podbij przy zmianie budowy listy krojenia (3 = podział na dania, składniki przy krokach, 4 = id przepisów, 5 = pełne kroki całego dania, 6 = karty dań w sesji)


def mise_sig(plan, lib):
    """Podpis danych, z których liczona jest lista krojenia (format listy + mise i kroki przepisów z planu)."""
    rids = sorted({m["recipe"] for d in plan["days"] for m in d["meals"] if m.get("recipe")})
    data = [MISE_FORMAT] + [(rid, *(lib.get(rid, {}).get(k) for k in ("mise", "steps", "prep_plan", "seasonings", "prep_notes", "storage")))
                            for rid in rids]
    return hashlib.sha1(json.dumps(data, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]


def mise_stale(plan, lib=None):
    """Plan bez listy krojenia albo policzony ze starszych przepisów (np. przed uzupełnieniem cięć przez AI)."""
    lib = lib if lib is not None else {r["id"]: r for r in storage.recipes()}
    if plan.get("prep_mode") == "weekly":
        prep = plan.get("prep") or {}
        if "mise_day" not in prep or any("mise" not in s for s in prep.get("sessions", [])):
            return True
    elif "mise_days" not in plan:
        return True
    if any(m["recipe"] in lib and meal_out_of_sync(m, lib[m["recipe"]]) for d in plan["days"] for m in d["meals"]):
        return True  # przepis zmienił składniki albo produkt zmienił nazwę – porcje do dopasowania
    return plan.get("mise_sig") != mise_sig(plan, lib)


def upgrade_plans():
    """Przelicza listę krojenia w planach, w których jest nieaktualna. Tylko przeliczenie (rebuild):
    dania, porcje i odhaczenia zostają bez zmian. Zwraca listę przeliczonych tygodni."""
    done = []
    lib = {r["id"]: r for r in storage.recipes()}
    for week in storage.list_weeks():
        with storage.LOCK:
            plan = storage.load_plan(week)
            if not plan or not mise_stale(plan, lib):
                continue
            plan = rebuild(plan)
            storage.save_plan(plan, to_markdown(plan))
        done.append(week)
    return done


def _mise_items(plan):
    prep = plan.get("prep") or {}
    lists = [ses.get("mise", []) for ses in prep.get("sessions", [])]
    lists += list((prep.get("mise_day") or {}).values()) + list((plan.get("mise_days") or {}).values())
    return [it for lst in lists for it in lst]


def mise_toggle(plan, item_id, checked):
    """Odhaczenie w liście krojenia. „mise:<sesja|dzień>:<produkt>” – cała pozycja (wszystkie cięcia),
    „…#<cięcie>” – jedno cięcie (subtask)."""
    item_id = str(item_id)
    parent = item_id.split("#", 1)[0]
    done = set(plan.get("mise_checked") or [])
    item = next((it for it in _mise_items(plan) if it["id"] == parent), None)
    if "#" in item_id:
        if parent in done:  # pozycja była odhaczona w całości – rozbij na cięcia
            done.discard(parent)
            done.update(c["id"] for c in (item or {}).get("cuts", []))
        (done.add if checked else done.discard)(item_id)
    else:
        done = {x for x in done if x != parent and not x.startswith(parent + "#")}
        if checked:
            done.add(parent)
    plan["mise_checked"] = sorted(done)
    for it in _mise_items(plan):
        _mise_checks(it, done)
    return plan


def schedule(plan, lib):
    out = []
    seen = set()
    for d, day in enumerate(plan["days"]):
        for m in day["meals"]:
            b = m.get("batch")
            if not b or tuple(b) + (m["slot"],) in seen or m["recipe"] not in lib:
                continue
            seen.add(tuple(b) + (m["slot"],))
            cook = b[0] - 1
            label = ("Niedziela przed tygodniem (albo rano w poniedziałek)" if cook < 0
                     else f"{DAY_NAMES[cook]} wieczór")
            out.append({"cook_day": cook, "label": label, "recipe": m["recipe"],
                        "name": lib[m["recipe"]]["name"], "time": lib[m["recipe"]]["time"],
                        "for": " i ".join(DAY_SHORT[x] for x in b)})
    for d, day in enumerate(plan["days"]):
        for m in day["meals"]:
            r = lib.get(m["recipe"])
            if r and not m.get("batch") and plan["slots"][m["slot"]]["slot"] == "obiad" and r["time"] >= 30:
                out.append({"cook_day": d, "label": f"{DAY_NAMES[d]}, przed obiadem", "recipe": r["id"],
                            "name": r["name"], "time": r["time"], "for": DAY_SHORT[d]})
    return sorted(out, key=lambda x: x["cook_day"])


def _sync_amounts(amounts, base, aliases, prods):
    """Gramy posiłku zgodne z aktualnymi składnikami przepisu: stare nazwy produktów (po zmianie nazwy
    albo scaleniu) → nowe, składniki dopisane do przepisu – w tej samej skali co reszta, usunięte – precz."""
    out = {}
    for k, g in amounts.items():
        k = aliases.get(k, k)
        out[k] = out.get(k, 0) + g
    known = [k for k in base if k in out]
    f = sum(out[k] for k in known) / (sum(base[k] for k in known) or 1) if known else 1
    return {k: out[k] if k in out else rnd(prods.get(k, {}), base[k] * f) for k in base}


def meal_out_of_sync(m, recipe):
    names = {i["product"] for i in recipe.get("ingredients", [])}
    return any(set(por) != names for por in m.get("portions", {}).values())


def sync_meals(plan, lib, prods, aliases=None):
    """Dopasowuje porcje zapisane w planie do aktualnych przepisów (np. „passata pomidorowa” przemianowana
    na „przecier pomidorowy” – bez tego przepis pokazywał „0 g”). Zwraca liczbę poprawionych posiłków."""
    aliases = storage.aliases() if aliases is None else aliases
    n = 0
    for day in plan["days"]:
        for m in day["meals"]:
            r = lib.get(m["recipe"])
            if not r or not meal_out_of_sync(m, r):
                continue
            base = nutrition_base(r)
            m["portions"] = {pid: _sync_amounts(por, base, aliases, prods) for pid, por in m["portions"].items()}
            sp = m.get("split") or {}
            if sp.get("total"):
                sp["total"] = _sync_amounts(sp["total"], base, aliases, prods)
            n += 1
    return n


def nutrition_base(recipe):
    out = {}
    for i in recipe["ingredients"]:
        out[i["product"]] = out.get(i["product"], 0) + float(i["grams"])
    return out


def rebuild(plan):
    """Przelicza sumy dni, harmonogram i listę zakupów (zachowując odhaczenia)."""
    prods = {p["name"]: p for p in storage.products()}
    lib = {r["id"]: r for r in storage.recipes()}
    aliases = storage.aliases()
    sync_meals(plan, lib, prods, aliases)
    totals_needed = {}
    for day in plan["days"]:
        tot = {}
        for m in day["meals"]:
            m["name"] = ("— pominięto —" if m.get("skip") else
                         lib.get(m["recipe"], {}).get("name", "— brak dania —"))
            m["nutrition"] = {}
            for pid, ingr in m["portions"].items():
                n = nutrition(ingr, prods)
                m["nutrition"][pid] = n
                t = tot.setdefault(pid, [0, 0, 0, 0])
                for i in range(4):
                    t[i] += n[i]
                for k, g in ingr.items():
                    totals_needed[k] = totals_needed.get(k, 0) + g
        day["totals"] = {pid: [round(x) for x in t] for pid, t in tot.items()}
    plan["mise_sig"] = mise_sig(plan, lib)
    if plan.get("prep_mode") == "weekly":
        plan["schedule"] = []
        plan["prep"] = weekly_prep(plan, lib, prods)
        plan.pop("mise_days", None)
    else:
        plan["schedule"] = schedule(plan, lib)
        plan["mise_days"] = mise_days(plan, lib, prods)
        plan.pop("prep", None)

    old = {aliases.get(i["id"], i["id"]): i for i in plan.get("shopping", {}).get("items", [])}
    items = []
    for name, g in totals_needed.items():
        prod = prods.get(name, {})
        prev = old.get(name, {})
        item = {"id": name, "name": name, "amount": g, "amount_text": amount_text(prod, g),
                "dept": prod.get("dept", "Inne"), "checked": prev.get("checked", False),
                "checked_at": prev.get("checked_at"), "checked_by": prev.get("checked_by")}
        # Ile już kupiono: przy odhaczeniu zapamiętujemy ilość. Gdy po zmianie planu trzeba więcej,
        # pozycja wraca na listę jako „dokup +X” (a gdy znów wystarczy – sama się odhacza).
        bought = prev.get("bought", prev.get("amount") if prev.get("checked") else None)
        if bought is not None:
            tol = max(5.0, 0.05 * bought, 0.5 * (prod.get("piece") or 0))
            if g > bought + tol:
                item.update(checked=False, checked_at=None, bought=bought, extra=round(g - bought, 1),
                            extra_text=amount_text(prod, g - bought), bought_text=amount_text(prod, bought))
            else:
                item.update(checked=True, checked_at=prev.get("checked_at"), checked_by=prev.get("checked_by"),
                            bought=bought)
        items.append(item)
    items += [i for i in old.values() if i.get("custom")]
    plan["shopping"] = {"items": items}
    return plan


def swap(plan, day, slot, recipe_id=None, seed=None):
    prods = {p["name"]: p for p in storage.products()}
    lib = {r["id"]: r for r in storage.recipes()}
    if is_off(plan["days"][day]):
        raise ValueError("Ten dzień jest poza planem – najpierw go zaplanuj")
    meal = plan["days"][day]["meals"][slot]
    s = plan["slots"][slot]
    meal.pop("skip", None)  # „Dodaj z powrotem” pominięty posiłek
    if recipe_id is None:
        excl = exclusions(people())
        cur = {m["recipe"] for m in plan["days"][day]["meals"]}
        cands = [r for r in lib.values() if s["slot"] in r["slots"] and r["id"] not in cur
                 and recipe_ok(r, excl, prods)]
        if not cands:
            raise ValueError("Brak innych pasujących przepisów")
        if plan.get("prep_mode") == "weekly" and slot_ready(s, True):  # gotowe z meal prepu na wszystkie dni partii
            ready = [r for r in cands if all(ready_for(r, d) for d in meal.get("batch") or [day])]
            cands = ready or cands
        recipe_id = random.Random(seed).choice(cands)["id"]
    if recipe_id not in lib:
        raise ValueError("Nieznany przepis")
    for d in meal.get("batch") or [day]:
        plan["days"][d]["meals"][slot]["recipe"] = recipe_id
        assign_day(plan, d, lib, prods)
    return rebuild(plan)


def _detach(plan, day, slot):
    """Wyjmuje posiłek dnia z grupy „na zapas” (meal prep). Zwraca dni, których grupa się zmieniła."""
    meal = plan["days"][day]["meals"][slot]
    b = meal.pop("batch", None)
    if not b:
        return {day}
    rest = [d for d in b if d != day]
    for d in rest:
        m = plan["days"][d]["meals"][slot]
        if len(rest) > 1:
            m["batch"] = rest
        else:
            m.pop("batch", None)
    return {day, *rest}


def move(plan, day, slot, to_day, mode="swap"):
    """Przenosi danie na inny dzień w tym samym slocie: `swap` zamienia dania obu dni,
    `copy` daje dniowi docelowemu to samo danie. Zmienione dni wypadają z meal prepu."""
    n = len(plan["days"])
    if not (0 <= day < n and 0 <= to_day < n):
        raise ValueError("Nieprawidłowy dzień")
    if day == to_day:
        raise ValueError("Wybierz inny dzień")
    if is_off(plan["days"][day]) or is_off(plan["days"][to_day]):
        raise ValueError("Ten dzień jest poza planem – najpierw go zaplanuj")
    if not 0 <= slot < len(plan["slots"]):
        raise ValueError("Nieprawidłowy posiłek")
    if mode not in ("swap", "copy"):
        raise ValueError("Nieznany tryb przeniesienia")
    prods = {p["name"]: p for p in storage.products()}
    lib = {r["id"]: r for r in storage.recipes()}
    src = plan["days"][day]["meals"][slot]
    dst = plan["days"][to_day]["meals"][slot]
    changed = _detach(plan, to_day, slot)
    if mode == "swap":
        changed |= _detach(plan, day, slot)
        src["recipe"], dst["recipe"] = dst["recipe"], src["recipe"]
        a, b = bool(src.pop("skip", None)), bool(dst.pop("skip", None))
        if b:
            src["skip"] = True
        if a:
            dst["skip"] = True
    else:
        if src.get("skip"):
            raise ValueError("Ten posiłek jest pominięty – nie ma czego skopiować")
        dst["recipe"] = src["recipe"]
        dst.pop("skip", None)
    for d in sorted(changed):
        assign_day(plan, d, lib, prods)
    return rebuild(plan)


# --- Lista zakupów ---------------------------------------------------------------

_PL = str.maketrans("ąćęłńóśźż", "acelnoszz")


def fold(text):
    """Małe litery bez polskich znaków – do porównywania nazw („Jabłka” = „jablka”)."""
    return " ".join(str(text or "").lower().translate(_PL).split())


def guess_dept(text, products=None):
    """Dział dla pozycji dopisanej ręcznie: z bazy produktów (ta sama nazwa, nazwa produktu na początku tekstu
    albo tekst jako początek nazwy produktu, np. „mleko” → „mleko 2%”); brak dopasowania = „Inne”."""
    t = fold(text)
    if not t:
        return "Inne"
    best = None   # (siła dopasowania, długość nazwy, dział)
    for p in (storage.products() if products is None else products):
        dept, n = p.get("dept"), fold(p.get("name"))
        if not dept or dept == "Inne" or not n:
            continue
        if n == t:
            score = 3
        elif t.startswith(n + " ") or t.startswith(n + ","):
            score = 2
        elif n.startswith(t) and (len(t) >= 3):
            score = 1
        else:
            continue
        cand = (score, len(n) if score > 1 else -len(n), dept)
        if best is None or cand[:2] > best[:2]:
            best = cand
    return best[2] if best else "Inne"


def shopping_op(plan, op, data, user=None):
    items = plan["shopping"]["items"]
    if op == "toggle":
        for i in items:
            if i["id"] == data["id"]:
                i["checked"] = bool(data.get("checked"))
                i["checked_at"] = datetime.datetime.now().isoformat(timespec="seconds") if i["checked"] else None
                i["checked_by"] = user if i["checked"] else None
                for k in ("extra", "extra_text", "bought_text"):
                    i.pop(k, None)
                if i["checked"] and not i.get("custom"):
                    i["bought"] = i.get("amount")  # kupione w całości (także po „dokup”)
                else:
                    i.pop("bought", None)
    elif op == "add":
        text = (data.get("text") or "").strip()[:120]
        if text:
            dept = str(data.get("dept") or "").strip()[:60] or guess_dept(text)
            items.append({"id": f"custom-{datetime.datetime.now().timestamp():.0f}-{len(items)}", "name": text,
                          "amount_text": "", "dept": dept, "custom": True, "checked": False})
    elif op == "remove":
        plan["shopping"]["items"] = [i for i in items if not (i["id"] == data["id"] and i.get("custom"))]
    elif op == "clear":
        plan["shopping"]["items"] = [i for i in items if not (i.get("custom") and i["checked"])]
        for i in plan["shopping"]["items"]:
            i["checked"], i["checked_at"], i["checked_by"] = False, None, None
    else:
        raise ValueError("Nieznana operacja")
    return plan


# --- Eksport Markdown ----------------------------------------------------------

def portion_text(m, pid):
    """Porcja osoby w posiłku: „1/2 garnka”, „2 szt.” albo „350 g”."""
    sp = m.get("split") or {}
    if sp.get("mode") == "shared":
        return f"{sp['parts'][pid]}/{sp['total_parts']} garnka"
    if sp.get("mode") == "pieces":
        return f"{sp['counts'][pid]} szt."
    return f"{round(sum(m['portions'].get(pid, {}).values()))} g"


def chip_md(c):
    extra = [x for x in (c.get("cut"), f"miska: {c['bowl']}" if c.get("bowl") else "",
                         f"z kroku {c['again']}" if c.get("again") else "") if x]
    return f"{c['name']} {c['text']}" + (f" ({'; '.join(extra)})" if extra else "")


def _steps_md(t):
    si = t.get("step_items") or {}
    out = []
    if si.get("other"):
        out.append("  - Przygotuj: " + ", ".join(chip_md(c) for c in si["other"]))
    for i, x in enumerate(t["steps"]):
        chips = (si.get("steps") or [])[i] if i < len(si.get("steps") or []) else []
        out.append(f"  - {x}" + (f" — *{', '.join(chip_md(c) for c in chips)}*" if chips else ""))
    if t.get("seasonings"):
        out.append("  - Przyprawy: " + ", ".join(f"{s['name']} {s['text']}" for s in t["seasonings"]))
    return out


def to_markdown(plan):
    prods = {p["name"]: p for p in storage.products()}
    lib = {r["id"]: r for r in storage.recipes()}
    P = plan["persons"]
    d0, d1 = plan["start"], plan["end"]
    o = [f"# Plan diety {plan['week']} ({d0[8:10]}.{d0[5:7]} – {d1[8:10]}.{d1[5:7]}.{d1[:4]})\n"]
    o.append("Cele dzienne: " + " · ".join(f"{p['name']} **{plan['targets'][p['id']]['kcal']} kcal**" for p in P) + "\n")
    o.append("## Założenia\n")
    o += [f"- {a}" for a in plan["assumptions"] + plan["warnings"]]
    def mise_md(items, title):
        if not items:
            return []
        out = [f"\n**{title}**"]
        for it in items:
            out.append(f"- [{'x' if it.get('checked') else ' '}] {it['product']} – **{it['total_text']}**: " +
                       "; ".join(f"{c['text']} {c['action']} (" + (", ".join(f"{x['recipe']} {x['text']}" for x in c["split"])
                                 if len(c.get("split") or []) > 1 else ", ".join(c["recipes"])) + ")" for c in it["cuts"]))
        return out

    for ses in (plan.get("prep") or {}).get("sessions", []):
        o.append(f"\n## Meal prep – {ses['label'].lower()} (ok. {ses['minutes']} min)\n")
        o += mise_md(ses.get("mise"), "Najpierw: krojenie i przygotowanie składników")
        if ses.get("mise"):
            o.append("\n**Potem:**")
        for t in ses["tasks"]:
            o.append(f"- [{'x' if t.get('checked') else ' '}] **{t['name']}** ({t['equipment']}, ~{t['minutes']} min): "
                     f"{t['amount_text']}")
            o += _steps_md(t)
            o += [f"  - 📦 {c['label']}{' · zamrażarka' if c['where'] == 'freezer' else ''} – {c['amount']} ({c['who']})"
                  for c in t["containers"]]
    if plan["schedule"]:
        o.append("\n## Harmonogram gotowania\n\n| Kiedy | Co | Na | Czas |\n|---|---|---|---|")
        o += [f"| {s['label']} | {s['name']} | {s['for']} | ~{s['time']} min |" for s in plan["schedule"]]
    for day in plan["days"]:
        if is_off(day):
            o.append(f"\n## {day['name']} {day['date'][8:10]}.{day['date'][5:7]} – poza planem\n")
            continue
        o.append(f"\n## {day['name']} {day['date'][8:10]}.{day['date'][5:7]}\n")
        o.append("| Godz. | Posiłek | Danie | " + " | ".join(f"{p['name']} (porcja, kcal, B/W/T)" for p in P) + " |")
        o.append("|---|---|---|" + "---|" * len(P))
        for m in day["meals"]:
            s = plan["slots"][m["slot"]]
            cells = []
            for p in P:
                n = m["nutrition"].get(p["id"], [0, 0, 0, 0])
                cells.append(f"{portion_text(m, p['id'])} · {n[0]:.0f} kcal · {n[1]:.0f}/{n[2]:.0f}/{n[3]:.0f}")
            o.append(f"| {s['time']} | {s['name']} | {m['name']} | " + " | ".join(cells) + " |")
        di = str(plan["days"].index(day))
        prep = plan.get("prep") or {}
        o += mise_md((prep.get("mise_day") or plan.get("mise_days") or {}).get(di),
                     "🔪 Najpierw przygotuj składniki na dziś")
        if prep.get("thaw", {}).get(di):
            o.append("\n🧊 **Wieczorem przenieś z zamrażarki do lodówki:** " + "; ".join(prep["thaw"][di]))
        for si, fr in sorted((prep.get("fresh") or {}).get(di, {}).items(), key=lambda x: int(x[0])):
            if fr["from_fridge"] or fr["from_freezer"]:
                o.append(f"\n**{plan['slots'][int(si)]['name']} – na świeżo (~{fr['minutes']} min):** "
                         f"z lodówki: {', '.join(fr['from_fridge'] + fr['from_freezer'])}. " + " ".join(fr["steps"]))
        o.append("\n**Suma dnia** – " + " · ".join(
            f"{p['name']}: {day['totals'][p['id']][0]} kcal (cel {plan['targets'][p['id']]['kcal']})"
            for p in P if p["id"] in day["totals"]))
    o.append("\n## Przepisy\n")
    seen = set()
    for day in plan["days"]:
        for m in day["meals"]:
            key = (m["recipe"], m["slot"])
            if key in seen or m["recipe"] not in lib:
                continue
            seen.add(key)
            r = lib[m["recipe"]]
            o.append(f"### {r['name']}\n*{plan['slots'][m['slot']]['name']} · ok. {r['time']} min*\n")
            sp = m.get("split") or {}
            if sp.get("mode") == "shared":
                o.append(f"**Podział:** ugotuj całość i podziel na {sp['total_parts']} równe części – " +
                         ", ".join(f"{p['name']} {sp['parts'][p['id']]}" for p in P) + ".\n")
            elif sp.get("mode") == "pieces":
                o.append(f"**Podział:** {sp['total_units']} szt. ({sp['unit']}) – " +
                         ", ".join(f"{p['name']} {sp['counts'][p['id']]}" for p in P) + ".\n")
            o.append("| Składnik | " + " | ".join(p["name"] for p in P) + " |")
            o.append("|---|" + "---|" * len(P))
            for i in r["ingredients"]:
                k = i["product"]
                o.append(f"| {k} | " + " | ".join(amount_text(prods.get(k, {}), m["portions"].get(p["id"], {}).get(k, 0)) for p in P) + " |")
            ins = instructions(r)
            if ins["prep_notes"]:
                o.append("\n**Przed gotowaniem:**")
                o += [f"- {x}" for x in ins["prep_notes"]]
            if ins["steps"]:
                o.append("\n**Przygotowanie:**")
                o += [f"{n}. {x}" for n, x in enumerate(ins["steps"], 1)]
            if ins["storage"]:
                o.append(f"\n**Przechowywanie i odgrzewanie:** {ins['storage']}")
            o.append("")
    o.append("## Lista zakupów\n")
    depts = {}
    for i in plan["shopping"]["items"]:
        depts.setdefault(i["dept"], []).append(i)
    for dept, items in depts.items():
        o.append(f"**{dept}**")
        o += [f"- [{'x' if i['checked'] else ' '}] {i['name']}" + (f" – {i['amount_text']}" if i.get("amount_text") else "") for i in items]
        o.append("")
    return "\n".join(o) + "\n"
