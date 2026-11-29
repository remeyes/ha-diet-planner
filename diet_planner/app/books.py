"""Import przepisów z książek kucharskich (PDF z tekstem, EPUB, MOBI/AZW3).

Pliki leżą w katalogu danych `books/`. Tekst jest dzielony na fragmenty, a każdy
fragment trafia do agenta przepisów. Postęp zapisuje się w library/books.json,
więc przerwany import można wznowić.
"""
import hashlib
import posixpath
import re
import shutil
import threading
import unicodedata
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET

import ai
import recipe_agent
import storage

EXTS = {".pdf", ".epub", ".mobi", ".azw3", ".azw"}
CHUNK = 12000
OVERLAP = 800
_lock = threading.RLock()
_job = {"thread": None, "cancel": False, "book": None}


class BookError(ValueError):
    pass


# --- Stan -------------------------------------------------------------------------

def books_dir():
    d = storage.path("books")
    d.mkdir(parents=True, exist_ok=True)
    return d


def _state():
    return storage.read_json(storage.path("library", "books.json"), {})


def _save_state(s):
    storage.write_json(storage.path("library", "books.json"), s)


def _update(name, **kw):
    with _lock:
        s = _state()
        s.setdefault(name, {}).update(kw)
        _save_state(s)
        return s[name]


def _hash(path):
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()[:16]


def list_books():
    s = _state()
    out = []
    for f in sorted(books_dir().iterdir()):
        if f.suffix.lower() not in EXTS or not f.is_file():
            continue
        st = s.get(f.name, {})
        if st.get("size") != f.stat().st_size:  # nowy albo podmieniony plik
            st = {"status": "new"}
        out.append({"file": f.name, "size": f.stat().st_size, "title": st.get("title") or f.stem,
                    "status": st.get("status", "new"), "chunks_total": st.get("chunks_total", 0),
                    "chunks_done": st.get("chunks_done", 0), "drafts": st.get("drafts", 0),
                    "errors": st.get("errors", []), "estimate": st.get("estimate"),
                    "running": _job["book"] == f.name})
    return out


def recover():
    """Po restarcie serwera przerwane importy oznacza jako wstrzymane."""
    with _lock:
        s = _state()
        for st in s.values():
            if st.get("status") == "importing":
                st["status"] = "paused"
        _save_state(s)


def save_upload(filename, stream, length):
    name = Path(filename).name
    if Path(name).suffix.lower() not in EXTS:
        raise BookError("Obsługiwane formaty: PDF, EPUB, MOBI, AZW3.")
    if length > 300 * 1024 * 1024:
        raise BookError("Plik jest za duży (limit 300 MB).")
    dst = books_dir() / name
    tmp = dst.with_name(dst.name + ".part")
    left = length
    with open(tmp, "wb") as f:
        while left > 0:
            block = stream.read(min(1 << 20, left))
            if not block:
                break
            f.write(block)
            left -= len(block)
    if left:
        tmp.unlink()
        raise BookError("Przesyłanie przerwane.")
    tmp.replace(dst)
    return name


def delete_book(name):
    f = books_dir() / Path(name).name
    if f.exists():
        f.unlink()
    with _lock:
        s = _state()
        s.pop(f.name, None)
        _save_state(s)


# --- Odczyt tekstu ------------------------------------------------------------------

class _Text(HTMLParser):
    BLOCK = {"p", "div", "br", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "section", "table", "ul", "ol"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts, self.title, self._in_title, self._skip = [], "", False, 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self._skip += 1
        if tag in self.BLOCK:
            self.parts.append("\n")
        if tag in ("h1", "h2", "title"):
            self._in_title = True

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self._skip:
            self._skip -= 1
        if tag in self.BLOCK:
            self.parts.append("\n")
        if tag in ("h1", "h2", "title"):
            self._in_title = False

    def handle_data(self, data):
        if self._skip:
            return
        if self._in_title and not self.title.strip():
            self.title = data.strip()
        self.parts.append(data)

    def text(self):
        t = "".join(self.parts)
        t = re.sub(r"[ \t\xa0]+", " ", t)
        return re.sub(r"\n\s*\n+", "\n\n", t).strip()


def html_to_text(data):
    p = _Text()
    p.feed(data)
    return p.title, p.text()


def read_epub(path):
    try:
        z = zipfile.ZipFile(path)
    except zipfile.BadZipFile:
        raise BookError("Plik EPUB jest uszkodzony.")
    names = set(z.namelist())
    if "META-INF/encryption.xml" in names:
        enc = z.read("META-INF/encryption.xml").decode("utf-8", "ignore")
        # Zaszyfrowane fonty są dozwolone, zaszyfrowana treść (DRM) – nie.
        if re.search(r'URI="[^"]+\.(x?html?|xml)"', enc):
            raise BookError("Ten EPUB jest zabezpieczony DRM – nie da się odczytać treści.")
    ns = {"c": "urn:oasis:names:tc:opendocument:xmlns:container", "o": "http://www.idpf.org/2007/opf",
          "dc": "http://purl.org/dc/elements/1.1/"}
    opf_path = ET.fromstring(z.read("META-INF/container.xml")).find(".//c:rootfile", ns).get("full-path")
    opf = ET.fromstring(z.read(opf_path))
    base = posixpath.dirname(opf_path)
    title_el = opf.find(".//dc:title", ns)
    manifest = {i.get("id"): i.get("href") for i in opf.findall(".//o:manifest/o:item", ns)}
    sections = []
    for ref in opf.findall(".//o:spine/o:itemref", ns):
        href = manifest.get(ref.get("idref"))
        if not href:
            continue
        full = posixpath.normpath(posixpath.join(base, urllib_unquote(href)))
        if full not in names:
            continue
        t, txt = html_to_text(z.read(full).decode("utf-8", "ignore"))
        if txt.strip():
            sections.append((t, txt))
    return (title_el.text.strip() if title_el is not None and title_el.text else None), sections


def urllib_unquote(s):
    from urllib.parse import unquote
    return unquote(s)


def read_pdf(path):
    try:
        from pypdf import PdfReader
    except ImportError:
        raise BookError("Brak biblioteki pypdf (pip install -r requirements.txt).")
    try:
        r = PdfReader(str(path))
        if r.is_encrypted and not r.decrypt(""):
            raise BookError("Ten PDF jest zabezpieczony hasłem/DRM.")
    except BookError:
        raise
    except Exception as e:  # noqa: BLE001
        raise BookError(f"Nie udało się otworzyć PDF: {e}")
    title = None
    try:
        title = (r.metadata or {}).get("/Title")
    except Exception:  # noqa: BLE001
        pass
    sections, buf, first = [], [], 1
    for i, page in enumerate(r.pages, 1):
        try:
            buf.append(page.extract_text() or "")
        except Exception:  # noqa: BLE001
            buf.append("")
        if sum(len(x) for x in buf) >= CHUNK or i == len(r.pages):
            sections.append((f"s. {first}–{i}", "\n".join(buf)))
            buf, first = [], i + 1
    text_len = sum(len(t) for _, t in sections)
    if text_len < 200 * max(1, len(r.pages)) * 0.1:
        raise BookError("PDF prawie nie zawiera tekstu (to chyba skan) – obsługiwane są PDF-y z tekstem.")
    return title, sections


def read_mobi(path):
    try:
        import mobi
    except ImportError:
        raise BookError("Brak biblioteki mobi (pip install -r requirements.txt).")
    try:
        tmpdir, out = mobi.extract(str(path))
    except Exception as e:  # noqa: BLE001
        raise BookError(f"Nie udało się otworzyć pliku (możliwy DRM): {e}")
    try:
        out = Path(out)
        if out.suffix.lower() == ".epub":
            return read_epub(out)
        if out.suffix.lower() == ".pdf":
            return read_pdf(out)
        t, txt = html_to_text(out.read_text(encoding="utf-8", errors="ignore"))
        return t, [(t, txt)]
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


def read_book(path):
    ext = Path(path).suffix.lower()
    if ext == ".epub":
        return read_epub(path)
    if ext == ".pdf":
        return read_pdf(path)
    if ext in (".mobi", ".azw3", ".azw"):
        return read_mobi(path)
    raise BookError("Nieobsługiwany format.")


def chunk_sections(sections, size=CHUNK, overlap=OVERLAP):
    """Łączy sekcje w fragmenty ~size znaków, dzieląc po akapitach, z zakładką."""
    chunks, cur, cur_title = [], "", None
    for title, text in sections:
        for para in re.split(r"\n\s*\n", text):
            para = para.strip()
            if not para:
                continue
            while len(para) > size:  # bardzo długi akapit
                chunks.append((title, (cur + "\n\n" + para[:size]).strip()))
                cur, para = "", para[size - overlap:]
            if len(cur) + len(para) + 2 > size and cur:
                chunks.append((cur_title, cur))
                cur = cur[-overlap:]
            if not cur.strip():
                cur_title = title
            cur = (cur + "\n\n" + para).strip()
    if cur.strip():
        chunks.append((cur_title, cur))
    return chunks


# --- Szacowanie i import -----------------------------------------------------------------

def prepare(name):
    path = books_dir() / Path(name).name
    if not path.exists():
        raise BookError("Nie ma takiego pliku.")
    size = path.stat().st_size
    try:
        title, sections = read_book(path)
    except BookError as e:
        _update(path.name, status="error", size=size, errors=[str(e)])
        raise
    chunks = chunk_sections(sections)
    if not chunks:
        _update(path.name, status="error", size=size, errors=["Nie znaleziono tekstu w pliku."])
        raise BookError("Nie znaleziono tekstu w pliku.")
    return path, (title or path.stem), chunks, size


def estimate(name):
    path, title, chunks, size = prepare(name)
    model = ai.resolve("book_import")[0]
    chars = sum(len(t) for _, t in chunks)
    prods = len(storage.products())
    tin = chars / 3.2 + len(chunks) * (1500 + prods * 6)
    tout = chars / 3.2 * 0.35 + len(chunks) * 300
    pr = ai.price(model)
    est = {"chunks": len(chunks), "chars": chars, "model": ai.label(model),
           "tokens_in": round(tin), "tokens_out": round(tout),
           "usd": round(tin / 1e6 * pr[0] + tout / 1e6 * pr[1], 3) if pr else None}
    prev = _state().get(path.name, {})
    keep = prev.get("hash") == _hash(path) and prev.get("chunks_total") == len(chunks)
    _update(path.name, title=title, size=size, hash=_hash(path), estimate=est, chunks_total=len(chunks),
            status=prev.get("status") if keep and prev.get("status") not in (None, "error") else "ready",
            chunks_done=prev.get("chunks_done", 0) if keep else 0,
            drafts=prev.get("drafts", 0) if keep else 0, errors=prev.get("errors", []) if keep else [])
    return est


def start_import(name):
    with _lock:
        if _job["thread"] and _job["thread"].is_alive():
            raise BookError(f"Trwa już import książki „{_job['book']}”. Poczekaj albo go zatrzymaj.")
        st = ai.ai_status("book_import")
        if not st["available"]:
            raise BookError(st["reason"])
        path, title, chunks, size = prepare(name)
        st = _state().get(path.name, {})
        if st.get("hash") != _hash(path) or st.get("chunks_total") != len(chunks):
            estimate(path.name)
            st = _state()[path.name]
        _job.update(cancel=False, book=path.name)
        _update(path.name, status="importing")
        t = threading.Thread(target=_run, args=(path.name, title, chunks, st.get("chunks_done", 0)), daemon=True)
        _job["thread"] = t
        t.start()


def cancel():
    _job["cancel"] = True


def _run(name, title, chunks, start):
    model = None  # model z ustawień zadania „Import książek” (z zapasowym)
    errors = list(_state().get(name, {}).get("errors", []))
    try:
        for i in range(start, len(chunks)):
            if _job["cancel"]:
                _update(name, status="paused")
                return
            chapter, text = chunks[i]
            try:
                drafts = recipe_agent.from_text(text, {"book": title, "file": name, "chapter": chapter}, model=model, task="book_import")
                if drafts:
                    recipe_agent.add_to_inbox(drafts)
                st = _state().get(name, {})
                _update(name, chunks_done=i + 1, drafts=st.get("drafts", 0) + len(drafts))
            except ai.TransientError as e:
                # Fragment NIE jest pomijany: import się wstrzymuje i po wznowieniu zacznie od niego.
                errors.append(f"Fragment {i + 1}: {e} Import wstrzymany – kliknij „Wznów import”.")
                _update(name, status="paused", errors=errors[-20:])
                return
            except ValueError as e:
                msg = str(e)
                errors.append(f"Fragment {i + 1}: {msg}")
                _update(name, errors=errors[-20:], chunks_done=i + 1)
                if any(w in msg for w in ("klucz", "Brak biblioteki", "limit")):
                    _update(name, status="paused")
                    return
        _update(name, status="done")
    except Exception as e:  # noqa: BLE001
        errors.append(f"Przerwano: {e} – kliknij „Wznów import”.")
        _update(name, status="paused", errors=errors[-20:])
    finally:
        _job["book"] = None



# --- Spis przepisów (skan), katalog i import zaznaczonych ----------------------------------
# Wszystko tu jest addytywne: skan i katalog tylko czytają bazę, a import zaznaczonych dodaje
# szkice do „Do przejrzenia” – tak jak zwykły import. Stan w library/books.json (nowe klucze).

SCAN_SYSTEM = """Jesteś asystentem, który robi spis przepisów z fragmentu książki kucharskiej.
Wypisz WSZYSTKIE kompletne przepisy z tego fragmentu (mają listę składników i sposób przygotowania).
Pomijaj wstępy, porady, spisy treści, jadłospisy bez przepisów i przepisy urwane na granicy fragmentu.
`title` – tytuł dokładnie jak w tekście (bez numeracji); `chapter` – rozdział/dzień/sekcja, jeśli widać, inaczej pusty tekst."""

SCAN_SCHEMA = {"type": "object", "additionalProperties": False, "required": ["recipes"],
               "properties": {"recipes": {"type": "array", "items": {
                   "type": "object", "additionalProperties": False, "required": ["title", "chapter"],
                   "properties": {"title": {"type": "string"}, "chapter": {"type": "string"}}}}}}

STATUS_LIB, STATUS_INBOX, STATUS_NEW, STATUS_REJECTED = "library", "inbox", "new", "rejected"


def _nfc(s):
    return unicodedata.normalize("NFC", s or "")


def _state_key(s, name):
    """Klucz w books.json dla pliku – także gdy zapisano go w innej postaci Unicode."""
    if name in s:
        return name
    return next((k for k in s if _nfc(k) == _nfc(name)), name)


def _key(title):
    return recipe_agent.norm_name(title)


def _same(a, b):
    """Ten sam przepis? Równe klucze albo jeden zawiera drugi (co najmniej dwa słowa)."""
    if not a or not b:
        return False
    if a == b:
        return True
    short, long_ = sorted((a, b), key=len)
    return len(short.split()) >= 2 and f" {short} " in f" {long_} "


def scan_chunk(text, model=None):
    out = ai.ask_json([{"type": "text", "text": f"Fragment książki:\n<tekst>\n{text}\n</tekst>"}], SCAN_SCHEMA,
                      purpose="spis przepisów z książki", task="book_scan", model=model, effort="low",
                      max_tokens=8000, system=SCAN_SYSTEM)
    return [(str(r.get("title") or "").strip()[:120], str(r.get("chapter") or "").strip()[:100])
            for r in out.get("recipes", []) if str(r.get("title") or "").strip()]


def estimate_scan(name):
    path, title, chunks, size = prepare(name)
    model = ai.resolve("book_scan")[0]
    chars = sum(len(t) for _, t in chunks)
    tin = chars / 3.2 + len(chunks) * 400
    tout = len(chunks) * 350
    pr = ai.price(model)
    est = {"chunks": len(chunks), "model": ai.label(model), "tokens_in": round(tin), "tokens_out": round(tout),
           "usd": round(tin / 1e6 * pr[0] + tout / 1e6 * pr[1], 3) if pr else None}
    _update(path.name, title=title, size=size, scan_estimate=est)
    return est


def _merge_toc(toc, found, chunk_i):
    by_key = {e["key"]: e for e in toc}
    for t, ch in found:
        k = _key(t)
        if not k:
            continue
        hit = by_key.get(k) or next((e for e in toc if _same(e["key"], k)), None)
        if hit:
            if chunk_i not in hit["chunks"]:
                hit["chunks"].append(chunk_i)
            continue
        e = {"key": k, "title": t, "chapter": ch, "chunks": [chunk_i]}
        toc.append(e)
        by_key[k] = e
    return toc


def start_scan(name):
    with _lock:
        if _job["thread"] and _job["thread"].is_alive():
            raise BookError(f"Trwa już zadanie dla „{_job['book']}”. Poczekaj albo je zatrzymaj.")
        st = ai.ai_status("book_scan")
        if not st["available"]:
            raise BookError(st["reason"])
        path, title, chunks, size = prepare(name)
        h = _hash(path)
        prev = _state().get(path.name, {})
        same = prev.get("toc_hash") == h
        start = prev.get("toc_chunks_done", 0) if same and not prev.get("toc_done") else 0
        _update(path.name, title=title, size=size, toc_hash=h, toc_total=len(chunks), toc_chunks_done=start,
                toc=prev.get("toc", []) if same and start else [], toc_done=False, scanning=True)
        _job.update(cancel=False, book=path.name)
        t = threading.Thread(target=_run_scan, args=(path.name, chunks, start), daemon=True)
        _job["thread"] = t
        t.start()


def _run_scan(name, chunks, start):
    errors = list(_state().get(name, {}).get("errors", []))
    try:
        for i in range(start, len(chunks)):
            if _job["cancel"]:
                _update(name, scanning=False)
                return
            try:
                found = scan_chunk(chunks[i][1])
            except ai.TransientError as e:
                errors.append(f"Spis, fragment {i + 1}: {e} Wstrzymano – kliknij „Wznów skan”.")
                _update(name, scanning=False, errors=errors[-20:])
                return
            except ValueError as e:
                errors.append(f"Spis, fragment {i + 1}: {e}")
                found = []
            with _lock:
                st = _state().get(name, {})
                toc = _merge_toc(st.get("toc", []), [(t, ch or (chunks[i][0] or "")) for t, ch in found], i)
                _update(name, toc=toc, toc_chunks_done=i + 1, errors=errors[-20:])
        _update(name, toc_done=True, scanning=False)
    except Exception as e:  # noqa: BLE001
        errors.append(f"Spis przerwany: {e}")
        _update(name, scanning=False, errors=errors[-20:])
    finally:
        _job["book"] = None


def mark_rejected(file, title):
    """Zapamiętuje odrzucony szkic z książki (żeby lista pokazała „Odrzucony”)."""
    if not file:
        return
    with _lock:
        s = _state()
        file = _state_key(s, next((f.name for f in books_dir().iterdir() if _nfc(f.name) == _nfc(file)), file))
        st = s.setdefault(file, {})
        k = _key(title)
        if k and k not in st.get("rejected", []):
            st["rejected"] = st.get("rejected", []) + [k]
            _save_state(s)


def catalog(name, recipes=None, drafts=None, st=None):
    """Przepisy książki z etykietą stanu. Tylko odczyt."""
    if st is None:
        s = _state()
        st = s.get(_state_key(s, name), {})
    recipes = recipes if recipes is not None else storage.recipes()
    drafts = drafts if drafts is not None else recipe_agent.inbox()
    rows, used = [], set()

    def facts(r):
        return round(((r.get("nutrition") or {}).get("per_portion") or {}).get("kcal") or 0)

    nf = _nfc(name)  # ta sama nazwa pliku bywa zapisana jako „ó” albo „o + ́” (macOS / Samba)
    lib = [r for r in recipes if _nfc((r.get("source") or {}).get("file")) == nf]
    inb = [d for d in drafts if _nfc((d["recipe"].get("source") or {}).get("file")) == nf]
    for r in lib:
        keys = {_key(r["name"]), _key(r.get("original_name"))} - {""}
        rows.append({"key": _key(r.get("original_name") or r["name"]), "keys": keys, "title": r["name"],
                     "chapter": (r.get("source") or {}).get("chapter", ""), "status": STATUS_LIB,
                     "recipe_id": r["id"], "slots": r.get("slots", []), "kcal": facts(r)})
    for d in inb:
        r = d["recipe"]
        rows.append({"key": _key(r["name"]), "keys": {_key(r["name"])}, "title": r["name"],
                     "chapter": (r.get("source") or {}).get("chapter", ""), "status": STATUS_INBOX,
                     "draft_id": d["id"], "slots": r.get("slots", []),
                     "kcal": round((d.get("nutrition") or {}).get("per_portion", {}).get("kcal") or 0)})
    rejected = set(st.get("rejected", []))
    for e in st.get("toc", []):
        if any(_same(e["key"], k) for row in rows for k in row["keys"]):
            continue
        rows.append({"key": e["key"], "keys": {e["key"]}, "title": e["title"], "chapter": e.get("chapter", ""),
                     "status": STATUS_REJECTED if e["key"] in rejected else STATUS_NEW, "slots": [], "kcal": 0})
    for row in rows:
        row.pop("keys")
    return rows


def counts(rows):
    c = {STATUS_LIB: 0, STATUS_INBOX: 0, STATUS_NEW: 0, STATUS_REJECTED: 0}
    for r in rows:
        c[r["status"]] += 1
    return c


def books_with_catalog():
    recipes, drafts, s = storage.recipes(), recipe_agent.inbox(), _state()
    out = []
    for b in list_books():
        st = s.get(b["file"], {})
        rows = catalog(b["file"], recipes, drafts, {**s.get(_state_key(s, b["file"]), {}), **st})
        out.append({**b, "catalog": rows, "counts": counts(rows), "toc_done": bool(st.get("toc_done")),
                    "toc_total": st.get("toc_total", 0), "toc_chunks_done": st.get("toc_chunks_done", 0),
                    "scanning": bool(st.get("scanning")) and b["running"], "scan_estimate": st.get("scan_estimate"),
                    "selected": st.get("selected")})
    return out


def start_import_selected(selection):
    """selection: {plik: [key…]} – AI czyta tylko fragmenty z zaznaczonymi przepisami."""
    with _lock:
        if _job["thread"] and _job["thread"].is_alive():
            raise BookError(f"Trwa już zadanie dla „{_job['book']}”. Poczekaj albo je zatrzymaj.")
        st = ai.ai_status("book_import")
        if not st["available"]:
            raise BookError(st["reason"])
        plan = []
        for name, keys in (selection or {}).items():
            path, title, chunks, size = prepare(name)
            bst = _state().get(path.name, {})
            if bst.get("toc_hash") != _hash(path):
                raise BookError(f"Plik „{path.name}” zmienił się od skanu – zeskanuj spis ponownie.")
            toc = {e["key"]: e for e in bst.get("toc", [])}
            want = [toc[k] for k in dict.fromkeys(keys or []) if k in toc]
            if not want:
                continue
            by_chunk = {}
            for e in want:
                by_chunk.setdefault(e["chunks"][0], []).append(e)
            plan.append((path.name, title, chunks, by_chunk))
            # zaznaczenie odrzuconego = ponowna próba
            _update(path.name, rejected=[k for k in bst.get("rejected", []) if k not in {e["key"] for e in want}],
                    selected={"total": len(by_chunk), "done": 0, "recipes": len(want)})
        if not plan:
            raise BookError("Zaznacz przepisy oznaczone jako niezaimportowane.")
        _job.update(cancel=False, book=plan[0][0])
        t = threading.Thread(target=_run_selected, args=(plan,), daemon=True)
        _job["thread"] = t
        t.start()


def _run_selected(plan):
    try:
        for name, title, chunks, by_chunk in plan:
            _job["book"] = name
            errors = list(_state().get(name, {}).get("errors", []))
            done = 0
            for ci, entries in sorted(by_chunk.items()):
                if _job["cancel"]:
                    return
                chapter, text = chunks[ci]
                # fragment z przepisem i następny (przepis może przechodzić przez granicę fragmentu)
                if ci + 1 < len(chunks) and any(ci + 1 in e["chunks"] for e in entries):
                    text = text + "\n\n" + chunks[ci + 1][1]
                try:
                    drafts = recipe_agent.from_text(text, {"book": title, "file": name, "chapter": chapter},
                                                    task="book_import", only=[e["title"] for e in entries])
                except ai.TransientError as e:
                    errors.append(f"Import zaznaczonych: {e} Wstrzymano – zaznacz brakujące i spróbuj ponownie.")
                    _update(name, errors=errors[-20:])
                    return
                except ValueError as e:
                    errors.append(f"Import zaznaczonych ({', '.join(x['title'] for x in entries)[:200]}): {e}")
                    drafts = []
                for d in drafts:  # chwilowo w szkicu: rozdział ze spisu, jeśli agent go nie podał
                    d["recipe"].setdefault("source", {}).setdefault("chapter", entries[0].get("chapter") or chapter)
                if drafts:
                    recipe_agent.add_to_inbox(drafts)
                got = {_key(d["recipe"]["name"]) for d in drafts}
                miss = [e["title"] for e in entries if not any(_same(e["key"], g) for g in got)]
                if miss:
                    errors.append("Nie znaleziono w tekście (albo już są w bazie): " + ", ".join(miss)[:300])
                done += 1
                st = _state().get(name, {})
                _update(name, errors=errors[-20:], drafts=st.get("drafts", 0) + len(drafts),
                        selected={**(st.get("selected") or {}), "done": done})
    except Exception as e:  # noqa: BLE001
        name = _job.get("book")
        if name:
            errors = list(_state().get(name, {}).get("errors", []))
            _update(name, errors=(errors + [f"Import zaznaczonych przerwany: {e}"])[-20:])
    finally:
        _job["book"] = None
