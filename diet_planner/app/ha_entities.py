"""Encje Home Assistant dla widgetów: dzisiejsze posiłki, najbliższy posiłek i lista zakupów.

Dodatek publikuje stany przez Supervisor → Core REST API (`POST /core/api/states/<entity_id>`).
Tylko dane – wygląd robi karta w HA. Bez `SUPERVISOR_TOKEN` (lokalnie) nic nie jest wysyłane,
a te same dane widać pod `GET /api/ha`.
"""
import datetime
import hashlib
import json
import os
import sys
import threading
import time
import urllib.request

import planner
import storage
from nutrition import amount_text, instructions

API = "http://supervisor/core/api"
INTERVAL = 300          # odświeżanie w tle: zmiana dnia, najbliższy posiłek, restart HA
DEBOUNCE = 2.0          # po zmianie planu (odhaczenia idą seriami)
NEXT_GRACE = 45         # posiłek jest „najbliższy” jeszcze 45 min po swojej godzinie (jak w zakładce Dziś)
NO_PLAN = "brak planu"

ENTITIES = {
    "today": ("sensor.diet_planner_dzisiaj", "Dieta – dziś", "mdi:food"),
    "next_meal": ("sensor.diet_planner_nastepny_posilek", "Dieta – najbliższy posiłek", "mdi:clock-outline"),
    "shopping": ("sensor.diet_planner_lista_zakupow", "Dieta – lista zakupów", "mdi:cart"),
}

EVENT = "diet_planner_shopping_updated"   # zdarzenie HA po każdej zmianie listy zakupów
API_V1 = "/api/v1/shopping"               # wewnętrzne API dla innych dodatków (tylko odczyt)

_timer = None
_timer_lock = threading.Lock()
_last_shopping = None                     # skrót ostatnio ogłoszonej listy (zdarzenie tylko po zmianie)


# --- Budowanie danych ------------------------------------------------------------------

def _load(week):
    with storage.LOCK:
        return storage.load_plan(week)


def _minutes(hhmm):
    try:
        h, m = str(hhmm).split(":")[:2]
        return int(h) * 60 + int(m)
    except (ValueError, AttributeError):
        return None


def _people(plan):
    return [{"id": p["id"], "name": p["name"], "kcal": plan["targets"].get(p["id"], {}).get("kcal")}
            for p in plan["persons"]]


def _meal(plan, di, m, lib, prods):
    slot = plan["slots"][m["slot"]]
    r = lib.get(m["recipe"]) or {}
    ins = instructions(r) if r else {"prep_notes": [], "steps": [], "storage": ""}
    prep = plan.get("prep") if plan.get("prep_mode") == "weekly" else None
    fr = ((prep or {}).get("fresh") or {}).get(str(di), {}).get(str(m["slot"])) or {}
    from_store = bool(fr.get("from_fridge") or fr.get("from_freezer"))
    out = {
        "time": slot.get("time"), "slot": slot["name"], "name": m.get("name") or r.get("name"),
        "recipe_id": m["recipe"], "minutes": r.get("time"),
        "kcal": {}, "macros": {}, "portion": {}, "ingredients": {},
        "prep_notes": ins["prep_notes"], "steps": ins["steps"], "storage": ins["storage"],
        "from_fridge": fr.get("from_fridge", []) if from_store else [],
        "from_freezer": fr.get("from_freezer", []) if from_store else [],
        "fresh_minutes": fr.get("minutes") if from_store else None,
        "fresh_steps": fr.get("steps", []) if from_store else [],
        "batch_days": [plan["days"][x]["short"] for x in m["batch"]] if m.get("batch") and not prep else [],
    }
    for p in plan["persons"]:
        pid = p["id"]
        n = (m.get("nutrition") or {}).get(pid, [0, 0, 0, 0])
        out["kcal"][p["name"]] = round(n[0])
        out["macros"][p["name"]] = {"protein": round(n[1]), "carbs": round(n[2]), "fat": round(n[3])}
        out["portion"][p["name"]] = planner.portion_text(m, pid)
        out["ingredients"][p["name"]] = [{"product": k, "amount_text": amount_text(prods.get(k, {}), g)}
                                         for k, g in m["portions"].get(pid, {}).items() if g]
    return out


def _session(ses, week):
    return {"week": week, "label": ses["label"], "minutes": ses["minutes"], "active": ses.get("active"),
            "done": sum(1 for t in ses["tasks"] if t.get("checked")), "total": len(ses["tasks"]),
            "tasks": [{"name": t["name"], "equipment": t["equipment"], "minutes": t["minutes"],
                       "amount_text": t.get("amount_text", ""), "steps": t["steps"], "checked": t.get("checked", False),
                       "containers": [{"label": c["label"], "amount": c["amount"], "who": c["who"],
                                       "where": c["where"]} for c in t["containers"]]}
                      for t in ses["tasks"]]}


def _libs():
    return ({r["id"]: r for r in storage.recipes()}, {p["name"]: p for p in storage.products()})


def build_today(date=None):
    date = date or datetime.date.today()
    week, di = planner.current_week(date), date.weekday()
    plan = _load(week)
    base = {"date": date.isoformat(), "week": week, "day": planner.DAY_NAMES[di], "persons": [],
            "totals": {}, "meals": [], "cooking_today": [], "prep_sessions": [], "thaw_tonight": []}
    nxt = _load(planner.current_week(date + datetime.timedelta(days=1))) if di == 6 else None
    if nxt and nxt.get("prep_mode") == "weekly":
        base["prep_sessions"] += [_session(s, nxt["week"]) for s in (nxt.get("prep") or {}).get("sessions", [])
                                  if s["day"] < 0]
    if not plan or planner.is_off(plan["days"][di]):
        return {"state": NO_PLAN, **base}
    lib, prods = _libs()
    day = plan["days"][di]
    base["persons"] = _people(plan)
    base["totals"] = {p["name"]: dict(zip(("kcal", "protein", "carbs", "fat"), day.get("totals", {}).get(p["id"], [0] * 4)))
                      for p in plan["persons"]}
    base["meals"] = [_meal(plan, di, m, lib, prods) for m in day["meals"] if not m.get("skip")]
    base["cooking_today"] = [{"label": c["label"], "name": c["name"], "for": c["for"], "minutes": c["time"],
                              "before_week": c["cook_day"] < 0}
                             for c in plan.get("schedule", []) if max(0, c["cook_day"]) == di]
    if plan.get("prep_mode") == "weekly":
        prep = plan.get("prep") or {}
        base["thaw_tonight"] = prep.get("thaw", {}).get(str(di), [])
        base["prep_sessions"] = [_session(s, week) for s in prep.get("sessions", []) if s["day"] == di] + base["prep_sessions"]
    return {"state": f"{planner.DAY_NAMES[di]} {date:%d.%m}", **base}


def build_next_meal(now=None):
    now = now or datetime.datetime.now()
    nm = now.hour * 60 + now.minute
    for offset in (0, 1):
        date = now.date() + datetime.timedelta(days=offset)
        plan = _load(planner.current_week(date))
        if not plan:
            continue
        di = date.weekday()
        for m in plan["days"][di]["meals"]:
            if not m.get("recipe"):  # dzień poza planem albo pusty posiłek
                continue
            t = _minutes(plan["slots"][m["slot"]].get("time"))
            if offset or t is None or t + NEXT_GRACE >= nm:
                lib, prods = _libs()
                meal = _meal(plan, di, m, lib, prods)
                return {"state": (meal["name"] or "")[:250], "date": date.isoformat(),
                        "day": planner.DAY_NAMES[di], "today": offset == 0,
                        "minutes_until": (t - nm + offset * 1440) if t is not None else None,
                        "persons": _people(plan), **meal}
    return {"state": NO_PLAN, "date": None, "day": None, "today": False, "minutes_until": None, "persons": []}


def _items(plan):
    return [{"name": i["name"], "amount_text": i.get("extra_text") and f"dokup {i['extra_text']}" or i.get("amount_text", ""),
             "dept": i.get("dept", "Inne"), "checked": bool(i.get("checked")), "custom": bool(i.get("custom")),
             "checked_by": i.get("checked_by")}
            for i in plan.get("shopping", {}).get("items", [])]


def _list(plan):
    items = _items(plan)
    by_dept = {}
    for i in items:
        if not i["checked"]:
            by_dept.setdefault(i["dept"], []).append(f"{i['name']} – {i['amount_text']}" if i["amount_text"] else i["name"])
    return {"week": plan["week"], "total": len(items), "remaining": sum(not i["checked"] for i in items),
            "items": items, "by_dept": by_dept}


def build_shopping(date=None):
    date = date or datetime.date.today()
    plan = _load(planner.current_week(date))
    nxt = _load(planner.current_week(date + datetime.timedelta(days=7)))
    out = _list(plan) if plan else {"week": None, "total": 0, "remaining": 0, "items": [], "by_dept": {}}
    out["next_week"] = _list(nxt) if nxt else None
    return {"state": out["remaining"] if plan else NO_PLAN, **out}


# --- Wewnętrzne API dla innych dodatków (kontrakt v1, tylko odczyt) -------------------

def _v1_item(i):
    amount = i.get("amount")
    num = isinstance(amount, (int, float)) and not isinstance(amount, bool) and not i.get("custom")
    extra = i.get("extra_text")
    return {"id": str(i["id"]), "name": i["name"],
            "amount_text": f"dokup {extra}" if extra else i.get("amount_text", ""),
            "quantity": float(i["extra"] if extra and isinstance(i.get("extra"), (int, float)) else amount) if num else None,
            "unit": "g" if num else None,
            "category": i.get("dept", "Inne"), "checked": bool(i.get("checked")), "custom": bool(i.get("custom")),
            "checked_at": i.get("checked_at"), "checked_by": i.get("checked_by")}


def _v1_list(plan, current):
    items = [_v1_item(i) for i in plan.get("shopping", {}).get("items", [])]
    return {"id": plan["week"], "name": f"Dieta – tydzień {plan['week']}", "current": current,
            "start": plan.get("start"), "end": plan.get("end"),
            "total": len(items), "remaining": sum(not i["checked"] for i in items), "items": items}


def _mtime(week):
    try:
        return storage.plan_path(week).stat().st_mtime
    except OSError:
        return None


def build_shopping_v1(date=None, week=None):
    """Stabilny format listy zakupów dla agregatorów. `week` – tylko ten tydzień (None, gdy brak planu)."""
    date = date or datetime.date.today()
    cur = planner.current_week(date)
    weeks = [week] if week else [cur, planner.current_week(date + datetime.timedelta(days=7))]
    lists, stamps = [], []
    for w in weeks:
        plan = _load(w)
        if plan:
            lists.append(_v1_list(plan, w == cur))
            stamps.append(_mtime(w))
    if week and not lists:
        return None
    stamps = [t for t in stamps if t]
    updated = datetime.datetime.fromtimestamp(max(stamps)).astimezone().isoformat(timespec="seconds") if stamps else None
    return {"source": "diet_planner", "version": 1, "updated_at": updated, "lists": lists}


def shopping_digest(data):
    """Skrót samej treści list (bez `updated_at`) – zmienia się tylko, gdy zmieniła się lista."""
    raw = json.dumps(data["lists"], ensure_ascii=False, sort_keys=True).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def build_all(now=None):
    now = now or datetime.datetime.now()
    return {"today": build_today(now.date()), "next_meal": build_next_meal(now), "shopping": build_shopping(now.date())}


# --- Wysyłanie do Home Assistant -------------------------------------------------------

def _token():
    return os.environ.get("SUPERVISOR_TOKEN")


def _request(method, path, body=None):
    req = urllib.request.Request(API + path, method=method,
                                 data=json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None,
                                 headers={"Authorization": f"Bearer {_token()}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read() or b"{}")


def push():
    """Wysyła wszystkie encje. Zwraca liczbę wysłanych; błędy tylko loguje."""
    if not _token():
        return 0
    sent = 0
    try:
        data = build_all()
    except Exception as e:  # noqa: BLE001
        sys.stderr.write(f"[diet-planner] encje HA: błąd budowania danych: {e}\n")
        return 0
    for key, (entity, name, icon) in ENTITIES.items():
        attrs = dict(data[key])
        state = attrs.pop("state")
        try:
            _request("POST", f"/states/{entity}",
                     {"state": str(state)[:255], "attributes": {**attrs, "friendly_name": name, "icon": icon}})
            sent += 1
        except Exception as e:  # noqa: BLE001
            sys.stderr.write(f"[diet-planner] encje HA: nie udało się wysłać {entity}: {e}\n")
    announce()
    return sent


def announce():
    """Zdarzenie `diet_planner_shopping_updated`, gdy lista zakupów zmieniła się od ostatniego ogłoszenia
    (także pierwszy raz po starcie). Zwraca True, gdy wysłano."""
    global _last_shopping
    if not _token():
        return False
    try:
        data = build_shopping_v1()
        digest = shopping_digest(data)
        if digest == _last_shopping:
            return False
        cur = next((x for x in data["lists"] if x["current"]), None)
        _request("POST", f"/events/{EVENT}",
                 {"week": cur["id"] if cur else None, "total": cur["total"] if cur else 0,
                  "remaining": cur["remaining"] if cur else 0, "weeks": [x["id"] for x in data["lists"]],
                  "updated_at": data["updated_at"], "url": API_V1})
        _last_shopping = digest
        return True
    except Exception as e:  # noqa: BLE001
        sys.stderr.write(f"[diet-planner] encje HA: nie udało się wysłać zdarzenia {EVENT}: {e}\n")
        return False


def notify():
    """Odśwież encje wkrótce po zmianie planu (w tle, z opóźnieniem zbierającym serię zmian)."""
    global _timer
    if not _token():
        return
    with _timer_lock:
        if _timer:
            _timer.cancel()
        _timer = threading.Timer(DEBOUNCE, push)
        _timer.daemon = True
        _timer.start()


def _ensure_tz():
    """Strefa czasowa z HA, gdy kontener jej nie dostał (inaczej „dziś” liczyłoby się w UTC)."""
    if os.environ.get("TZ") or not hasattr(time, "tzset"):
        return
    try:
        tz = _request("GET", "/config").get("time_zone")
        if tz:
            os.environ["TZ"] = tz
            time.tzset()
    except Exception as e:  # noqa: BLE001
        sys.stderr.write(f"[diet-planner] encje HA: brak strefy czasowej z HA: {e}\n")


def _loop():
    _ensure_tz()
    while True:
        push()
        time.sleep(INTERVAL)


def start():
    if not _token():
        sys.stderr.write("[diet-planner] encje HA: brak SUPERVISOR_TOKEN – encje nie będą publikowane\n")
        return
    threading.Thread(target=_loop, name="ha-entities", daemon=True).start()
