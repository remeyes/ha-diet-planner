"""Agent diety: dobiera dania na tydzień (AI wybiera, kod liczy).

Alergie i „nie lubi” filtruje kod (twarde ograniczenie). Model dostaje tylko
dozwolonych kandydatów, a jego wybór jest sprawdzany komórka po komórce;
błędne pozycje uzupełnia zwykły generator. Porcje, kcal i zakupy liczy planner.
"""
import datetime

import ai
import nutrition
import planner
import storage

PREF_SECTIONS = ("Cel", "Styl żywienia", "Preferencje żywnościowe", "Zwyczaje", "Uwagi dla planisty")
SEASON = {12: "zima", 1: "zima", 2: "zima", 3: "wiosna", 4: "wiosna", 5: "wiosna",
          6: "lato", 7: "lato", 8: "lato", 9: "jesień", 10: "jesień", 11: "jesień"}

SYSTEM = """Jesteś agentem diety w domowej aplikacji. Układasz jadłospis na tydzień dla domowników,
wybierając dania WYŁĄCZNIE z podanej listy kandydatów (po identyfikatorach).
Porcje i kalorie przeliczy aplikacja – Ty dbasz o dobór dań:
- urozmaicenie (różne źródła białka, warzywa, kasze/ryż/makaron/ziemniaki; to samo danie najwyżej 2 razy w tygodniu poza meal prepem),
- każdy tydzień ma być wyraźnie inny niż poprzednie: dań oznaczonych „w zeszłym tygodniu” nie wybieraj, chyba że naprawdę
  brakuje innych; dania sprzed 2–3 tygodni wybieraj rzadko, a chętnie te, których dawno (albo nigdy) nie było,
- preferencje i życzenia domowników, oceny dań (dodatnie częściej, ujemne rzadko), sezon,
- czas gotowania: w dni robocze krótsze dania, dłuższe w weekend,
- przepisy z książek użytkownika chętnie, gdy pasują,
- białko: przy celu „masa” lub treningach wybieraj dania z większą ilością białka.
- obiady na zapas (meal prep): najlepiej dania „wspólny garnek” albo „w sztukach” – łatwo je podzielić między osoby.
Pisz uzasadnienia krótko, po polsku, konkretnie (bez ogólników)."""


def _history(week, n=3):
    """{id dania: {"n": ile razy w n poprzednich planach, "ago": ile planów temu ostatnio (1 = zeszły)}}."""
    counts = {}
    weeks = [x for x in storage.list_weeks() if x < week][-n:]
    for ago, w in enumerate(reversed(weeks), 1):
        p = storage.load_plan(w) or {}
        for d in p.get("days", []):
            for m in d.get("meals", []):
                if m.get("recipe"):
                    h = counts.setdefault(m["recipe"], {"n": 0, "ago": ago})
                    h["n"] += 1
    return counts


ROTATE_MIN = 8  # po odrzuceniu dań z zeszłego tygodnia musi zostać co najmniej tyle kandydatów (i 2× tyle, ile wyborów)


def rotate(cands, hist, need):
    """Rotacja między tygodniami: bez dań z zeszłego tygodnia, o ile zostaje dość innych kandydatów.
    `need` = {rodzaj posiłku: ile dań trzeba wybrać}. Odpowiedzi spoza kandydatów zastępuje zapasowy generator."""
    out = {}
    for s, lst in cands.items():
        fresh = [r for r in lst if (hist.get(r["id"]) or {}).get("ago") != 1]
        out[s] = fresh if len(fresh) >= max(ROTATE_MIN, 2 * need.get(s, 0)) else lst
    return out


def rating_score(r):
    rt = r.get("rating") or {}
    return int(rt.get("up", 0)) - int(rt.get("down", 0))




def candidates(slots, ppl, prods, recipes, weekly=False, days=None):
    """Kandydaci dla rodzajów posiłków. Przy meal prepie tygodniowym posiłki „gotowe z meal prepu”
    (obiad, drugie śniadanie, przekąski) dostają tylko dania gotowe po sesji – o ile jest ich dość."""
    excl = planner.exclusions(ppl)
    days = list(range(7)) if days is None else days
    out = {}
    for s in {x["slot"] for x in slots}:
        out[s] = [r for r in recipes if s in r["slots"] and planner.recipe_ok(r, excl, prods)
                  and rating_score(r) > -2]
        if weekly and any(planner.slot_ready(x, True) for x in slots if x["slot"] == s):
            ready = [r for r in out[s] if any(planner.ready_for(r, d) for d in days)]
            if len(ready) >= planner.READY_POOL:  # mało gotowych: wszystkie, gotowe mają pierwszeństwo
                out[s] = ready
    return out, excl


def _describe(r, hist, prods):
    f = r.get("nutrition") or nutrition.recipe_facts(r, prods)
    pp = f["per_portion"]
    bits = [r["id"], r["name"], f"{r['time']} min", f"{pp['kcal']} kcal/B{round(pp['protein'])}"]
    if r.get("meal_prep"):
        bits.append("na zapas")
    pp = nutrition.prep_plan_of(r)
    if nutrition.is_ready(pp):
        bits.append("gotowe z meal prepu")
    if pp["components"]:
        bits.append(f"wykończenie {pp['on_day']['minutes']} min, etapy na zapas: "
                    + ", ".join(c["name"] + (" (mrozi się)" if c["freezes"] else "") for c in pp["components"]))
    sv = nutrition.serving_of(r)
    bits.append({"shared": "wspólny garnek", "individual": "każdy osobno"}.get(sv["mode"])
                or f"w sztukach ({sv['unit']})")
    if (r.get("source") or {}).get("book"):
        bits.append(f"książka: {r['source']['book']}")
    sc = rating_score(r)
    if sc:
        bits.append(f"ocena {sc:+d}")
    h = hist.get(r["id"])
    if h:
        bits.append(f"ostatnio {h['n']}×, " + ("w zeszłym tygodniu" if h["ago"] == 1 else f"{h['ago']} tyg. temu"))
    return " | ".join(bits)


def _prefs(person):
    lines = []
    for k, v in person["fields"].items():
        if v and k.split(" / ")[0] in PREF_SECTIONS:
            lines.append(f"  - {k.split(' / ', 1)[-1]}: {v}")
    return "\n".join(lines) or "  - (brak wpisanych preferencji)"


def _kept_lines(keep, days, lib_names):
    """Dania dni, które zostają z poprzedniego planu – żeby agent ich nie powtarzał."""
    out = []
    for d, day in enumerate((keep or {}).get("days", [])[:7]):
        if d in days or planner.is_off(day):
            continue
        names = [lib_names.get(m.get("recipe"), m.get("name") or "") for m in day["meals"] if m.get("recipe")]
        if names:
            out.append(f"  - {planner.DAY_NAMES[d]}: " + ", ".join(names))
    return out


def soft_ready(slots, cands):
    """Rodzaje posiłków „gotowych z meal prepu”, dla których gotowych dań jest za mało (kandydaci mają też inne)."""
    return [s for s in dict.fromkeys(x["slot"] for x in slots if planner.slot_ready(x, True))
            if not planner.ready_pool_ok(cands.get(s, []))]


def build_prompt(week, wishes, ppl, st, slots, cands, hist, prods, prep, batches, weekly=False, prep_limit=0,
                 days=None, kept=(), skip=None):
    dates = planner.week_dates(week)
    days = list(range(7)) if days is None else days
    sf = st["fields"]
    parts = [f"Tydzień {week}: {dates[0].isoformat()} – {dates[-1].isoformat()}, sezon: {SEASON[dates[0].month]}."]
    parts.append("Dni do zaplanowania: " + ", ".join(f"{i}={planner.DAY_NAMES[i]} {dates[i]:%d.%m}" for i in days) + ".")
    if kept:
        parts.append("Pozostałe dni tygodnia mają już ustalone dania (nie zmieniaj ich, unikaj powtórzeń):\n"
                     + "\n".join(kept))
    parts.append("Posiłki (slot = indeks): " + ", ".join(
        f"{i}={s['name']} ({planner.SLOT_LABEL[s['slot']]}, {round(s['share'] * 100)}% kcal{', ' + s['time'] if s['time'] else ''})"
        for i, s in enumerate(slots)) + ".")
    if skip:
        parts.append("Pominięte posiłki (w tych dniach NIE wybieraj dla nich dania): " + "; ".join(
            f"{planner.DAY_NAMES[d]}: " + ", ".join(f"{i}={slots[i]['name']}" for i in sorted(si))
            for d, si in sorted(skip.items())) + ".")
    parts.append(f"Gotowanie: dni robocze {sf.get(planner.S['weekday']) or '30 min'}, weekend {sf.get(planner.S['weekend']) or '60 min'}.")
    if prep:
        parts.append("Meal prep: obiady gotujemy na zapas w partiach dni " +
                     ", ".join("+".join(str(d) for d in b) for b in batches) +
                     ". W obiedzie wybierz TO SAMO danie dla wszystkich dni partii, najlepiej z oznaczeniem „na zapas”.")
    if weekly:
        ready_slots = [f"{i}={s['name']}" for i, s in enumerate(slots) if planner.slot_ready(s, True)]
        parts.append("MEAL PREP NA CAŁY TYDZIEŃ: w niedzielę przygotowujemy z wyprzedzeniem wszystko, co się da "
                     "(bazy, sosy, pieczone mięso, pokrojone warzywa), a w dniu posiłku zostaje krótkie wykończenie. "
                     "Wybieraj dania z krótkim wykończeniem (zwłaszcza pn–pt), dania, których etapy dobrze się mrożą, "
                     "na czwartek–niedzielę, oraz wspólne bazy (np. ten sam ryż lub kasza w dwóch daniach). "
                     "Ryby najlepiej na początek tygodnia albo na świeżo. Niedzielna sesja ma być realna (ok. 2–3 h): "
                     "unikaj dań z bardzo długimi etapami (wyrastanie ciasta, pieczywo, dania powyżej 60 min przygotowań)."
                     + (" Posiłki " + ", ".join(ready_slots) + " (obiady, drugie śniadania, przekąski) przygotowujemy "
                        "W CAŁOŚCI w sesji w niedzielę albo w środę: wybieraj do nich dania oznaczone „gotowe z "
                        "meal prepu” (w dniu posiłku tylko odgrzać albo zjeść od razu, bez gotowania i krojenia)."
                        if ready_slots else "")
                     + ("".join(f" Gotowych dań na „{planner.SLOT_LABEL[s]}” jest mało – wybieraj je w pierwszej "
                                "kolejności, ale zamiast powtarzać danie z zeszłego tygodnia weź danie z krótkim "
                                "wykończeniem w dniu posiłku." for s in soft_ready(slots, cands)))
                     + (f" Limit niedzielnej sesji: {planner.fmt_minutes(prep_limit)} – całe przygotowania z "
                        "wyprzedzeniem muszą się w nim zmieścić (garnki i piekarnik pracują w tle)." if prep_limit else ""))
    for p in ppl:
        t = planner.target(p)
        parts.append(f"{p['name']}: cel {t['kcal']} kcal/dzień.\n{_prefs(p)}")
    parts.append("Życzenia na ten tydzień: " + (wishes.strip() or "(brak)"))
    for s, lst in cands.items():
        parts.append(f"Kandydaci – {planner.SLOT_LABEL[s]} (id | nazwa | czas | kcal porcji bazowej/białko | uwagi):\n" +
                     "\n".join("- " + _describe(r, hist, prods) for r in lst))
    parts.append("Zwróć dla każdego dnia do zaplanowania (" + ", ".join(map(str, days)) + ") wybór dania dla każdego "
                 "slotu oraz jedno zdanie uzasadnienia dnia, a także 2–4 zdania podsumowania planu.")
    return "\n\n".join(parts)


def _schema(n_slots):
    return {"type": "object", "additionalProperties": False, "required": ["summary", "days"],
            "properties": {
                "summary": {"type": "string"},
                "days": {"type": "array", "items": {
                    "type": "object", "additionalProperties": False, "required": ["day", "note", "meals"],
                    "properties": {
                        "day": {"type": "integer"}, "note": {"type": "string"},
                        "meals": {"type": "array", "items": {
                            "type": "object", "additionalProperties": False, "required": ["slot", "recipe"],
                            "properties": {"slot": {"type": "integer"}, "recipe": {"type": "string"}}}}}}}}}


def merge_menu(answer, slots, cands, fallback, batches, prep, days=None, weekly=False, lib=None, skip=None):
    """Łączy odpowiedź modelu z menu zapasowym (tylko dni `days`). Zwraca (menu, liczba poprawek, notatki dni).
    Przy meal prepie tygodniowym danie w posiłku „gotowym z meal prepu” musi dać się w całości przygotować
    w sesji na ten dzień (i na wszystkie dni partii obiadu) – inaczej zostaje wybór zapasowego generatora."""
    lib = lib or {}
    skip = skip or {}
    batch_of = {d: b for b in batches for d in b}
    days = list(range(7)) if days is None else days
    allowed = {s: {r["id"] for r in lst} for s, lst in cands.items()}
    soft = set(soft_ready(slots, cands)) if weekly else set()
    menu = [list(row) for row in fallback]
    fixed, notes = 0, {}
    chosen = {}
    for d in answer.get("days", []):
        di = d.get("day")
        if not isinstance(di, int) or di not in days:
            continue
        notes[di] = (d.get("note") or "").strip()
        for m in d.get("meals", []):
            si = m.get("slot")
            if isinstance(si, int) and 0 <= si < len(slots):
                chosen[(di, si)] = m.get("recipe")
    for di in days:
        for si, s in enumerate(slots):
            if si in skip.get(di, ()):
                menu[di][si] = None
                continue
            rid = chosen.get((di, si))
            if (weekly and rid in lib and planner.slot_ready(s, True) and s["slot"] not in soft
                    and not all(planner.ready_for(lib[rid], d)
                                for d in (batch_of.get(di, [di]) if s["slot"] == "obiad" else [di]))):
                rid = None
            if rid in allowed.get(s["slot"], set()):
                menu[di][si] = rid
            else:
                fixed += 1
    if prep:  # obiad: to samo danie w całej partii (bierzemy wybór z pierwszego dnia)
        for si, s in enumerate(slots):
            if s["slot"] != "obiad":
                continue
            for b in batches:
                for d in b[1:]:
                    if si not in skip.get(d, ()):
                        menu[d][si] = menu[b[0]][si]
    return menu, fixed, notes


def generate(week, wishes="", seed=None, prep_mode=None, prep_limit=None, days=None, keep=None, skip=None):
    ppl, st = planner.people(), planner.settings()
    slots = planner.meal_slots(st)
    prods = nutrition.products_map()
    recipes = storage.recipes()
    hist = _history(week)
    prep_mode = prep_mode if prep_mode in planner.PREP_MODES else planner.prep_mode_default(st)
    prep = prep_mode != "none"
    days = planner.clean_days(days)
    cands, excl = candidates(slots, ppl, prods, recipes, weekly=prep_mode == "weekly", days=days)
    skip = planner.clean_skip(skip, len(slots), days)
    lunch = next((i for i, s in enumerate(slots) if s["slot"] == "obiad"), None)
    batches = (planner.lunch_batches(days, prep, skip, lunch) if lunch is not None
               else planner.make_batches(days, prep))
    need = {}
    for si, s in enumerate(slots):
        n = len(batches) if si == lunch else sum(1 for d in days if si not in skip.get(d, ()))
        need[s["slot"]] = need.get(s["slot"], 0) + n
    cands = rotate(cands, hist, need)

    limit = prep_limit if prep_limit in planner.PREP_LIMITS else planner.DEFAULT_PREP_LIMIT
    base = planner.generate(week, seed=seed, prep_mode=prep_mode, prep_limit=limit,
                            days=days, keep=keep, skip=skip)  # zapasowe menu z kodu
    fallback = [[m["recipe"] for m in d["meals"]] for d in base["days"]]

    kept = _kept_lines(keep, days, {r["id"]: r["name"] for r in recipes})
    prompt = build_prompt(week, wishes or "", ppl, st, slots, cands, hist, prods, prep, batches,
                          weekly=prep_mode == "weekly", prep_limit=limit, days=days, kept=kept, skip=skip)
    answer = ai.ask_json([{"type": "text", "text": prompt}], _schema(len(slots)), purpose="agent diety",
                         task="diet", effort="medium", max_tokens=16000, system=SYSTEM)
    menu, fixed, notes = merge_menu(answer, slots, cands, fallback, batches, prep, days,
                                    weekly=prep_mode == "weekly", lib={r["id"]: r for r in recipes}, skip=skip)
    plan = planner.generate(week, menu=menu, prep_mode=prep_mode, prep_limit=limit,
                            days=days, keep=keep, skip=skip)  # kod pilnuje limitu
    plan["agent"] = {"model": ai.used_model(), "summary": (answer.get("summary") or "").strip(),
                     "notes": {str(k): v for k, v in notes.items() if v}, "wishes": wishes or "",
                     "replaced": fixed, "at": datetime.datetime.now().isoformat(timespec="seconds")}
    if fixed:
        plan["warnings"].append(f"Agent diety podał {fixed} niepasujących pozycji – uzupełnił je zwykły generator.")
    return plan


def rate(recipe_id, delta, user=None):
    with storage.LOCK:
        recipes = storage.recipes()
        r = next((x for x in recipes if x["id"] == recipe_id), None)
        if r is None:
            raise ValueError("Nie ma takiego przepisu")
        rt = r.setdefault("rating", {"up": 0, "down": 0})
        rt["up" if delta > 0 else "down"] += 1
        rt["last"] = {"by": user, "at": datetime.datetime.now().isoformat(timespec="seconds"), "delta": 1 if delta > 0 else -1}
        storage.save_recipes(recipes)
        return r
