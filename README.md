# Diet Planner – dodatek do Home Assistant

[![Wersja](https://img.shields.io/badge/dynamic/yaml?url=https%3A%2F%2Fraw.githubusercontent.com%2Fremeyes%2Fha-diet-planner%2Fmain%2Fdiet_planner%2Fconfig.yaml&query=%24.version&label=wersja&color=blue)](diet_planner/CHANGELOG.md)
![Architektury](https://img.shields.io/badge/arch-amd64%20%7C%20aarch64-lightgrey)
![Ingress](https://img.shields.io/badge/HA-Ingress-41BDF5)

Planer diety dla całego domu, wbudowany w Home Assistant jako panel **Dieta**. Układa tygodniowy jadłospis
z porcjami dopasowanymi do każdej osoby, liczy kalorie i makro, tworzy listę zakupów odhaczaną na kilku
telefonach naraz i prowadzi krok po kroku przez meal prep na cały tydzień. Agenci AI (Claude, Gemini, Grok, GPT)
importują przepisy z książek kucharskich, rozpisują instrukcje i pomagają dobrać dania. Liczenie kalorii,
porcji i pilnowanie alergii zawsze robi kod aplikacji, nie model.

Bez klucza AI działa planowanie, porcjowanie, lista zakupów, przepisy i encje HA. AI to dodatek.

---

## Spis treści

- [Najważniejsze funkcje](#najważniejsze-funkcje)
- [Instalacja](#instalacja)
- [Pierwsze kroki](#pierwsze-kroki)
- [Integracja z Home Assistant](#integracja-z-home-assistant)
- [AI: dostawcy i modele](#ai-dostawcy-i-modele)
- [Dane i prywatność](#dane-i-prywatność)
- [Dokumentacja i zmiany](#dokumentacja-i-zmiany)

---

## Najważniejsze funkcje

### 🗓️ Plan tygodnia dla kilku osób
- **Profile domowników** z kalkulatorem zapotrzebowania (Mifflin–St Jeor, aktywność, deficyt/nadwyżka) albo własnym celem kcal.
- **Alergie, nietolerancje i „nie lubi”** jako twarde ograniczenie – takie dania nie trafią do planu.
- **Jeden garnek, różne porcje:** każdy przepis ma sposób porcjowania
  - 🍲 *wspólny garnek* – podział na proste części („Osoba 1: 3, Osoba 2: 2”),
  - 🥞 *w sztukach* – całkowita liczba placków, pulpetów, kanapek na osobę,
  - *każdy osobno* – własne gramatury, które wyrównują dzienny bilans kcal.
- **Oceny 👍/👎**, historia i sezon wpływają na dobór dań.
- **Zamiana dania** z listą ułożoną od najbardziej podobnego makro (różnica B/W/T w gramach dla każdej osoby).
- **Przenoszenie posiłków** między dniami (zamiana lub kopia) – porcje, zakupy i gotowanie przeliczają się same.
- Widoki **Dziś** (ekran startowy z przypomnieniami) i **Tydzień** (przegląd 7 dni, przełączanie tygodni).

### 🛒 Lista zakupów
- Generowana z planu, pogrupowana według działów sklepu, z łącznymi ilościami ze wszystkich dań.
- **Odhaczanie zsynchronizowane** między telefonami (widać, kto co kupił), własne pozycje dopisywane ręcznie.
- Po zmianie planu: „dokup +X” dla produktów już kupionych w zbyt małej ilości.
- Lista na **przyszły tydzień** dostępna od razu po ułożeniu planu.

### 👩‍🍳 Meal prep na cały tydzień
- Tryb gotowania wybierany osobno dla każdego tygodnia: na świeżo, obiady co 2 dni albo cały tydzień w niedzielę (z limitem czasu sesji 1–3 h).
- **Niedzielna lista zadań** w 3 krokach: *Na start* (piekarnik, garnki pracujące same) → *W międzyczasie* (patelnia, krojenie) → *Pakowanie* (pojemniki według dni). Ten sam ryż czy kaszę do kilku dań gotujesz raz.
- **Lista krojenia** na początek sesji: łączne ilości ze wszystkich dań, rodzaj i rozmiar cięcia (np. cebula 600 g – 450 g w kostkę, 150 g w piórka), podział na miski dla poszczególnych dań.
- **Etykiety składników przy każdym kroku** – ile na całą partię, jak pokrojone i z której miski; przyprawy przeliczone na łyżki i łyżeczki dla całej partii.
- **Świeżość pod kontrolą:** to, co nie dotrwa w lodówce, idzie do zamrażarki (z przypomnieniem „🧊 przenieś do lodówki” dzień wcześniej) albo na krótką sesję w środę.
- **„⚡ Dziś na świeżo”** w dniu posiłku: co wziąć z lodówki, a co dorobić.
- **Tryb kuchenny na iPadzie:** duże pola do odhaczania, przyklejony pasek postępu, „Nie wygaszaj ekranu”, większy tekst.

### 📖 Przepisy i produkty
- Startowa baza ok. 30 przepisów + własne przepisy (ręcznie, z tekstu albo z książek).
- **Karta przepisu:** kcal, białko, węglowodany, tłuszcze i błonnik dla każdego składnika, sumy, wartości na 100 g i rozkład energii.
- **Instrukcje w trzech częściach:** 🔥 przed gotowaniem, numerowane kroki z czasem i temperaturą (odhaczane kliknięciem), 🧊 przechowywanie i odgrzewanie.
- **Baza produktów** (SQLite): wyszukiwarka, działy, zmiana nazw przenoszona na przepisy, scalanie duplikatów.
- **„Mam w lodówce…”** – szukanie przepisów po produktach.
- **⚡ Szybki zamiennik** – dania z tego, co jest w domu: z listy produktów albo ze **zdjęcia lodówki** (AI).
- Tłumaczenie obcojęzycznych przepisów na polski.

### 📚 Import książek kucharskich
- PDF (z tekstem), EPUB, MOBI/AZW3 – wgrane w panelu albo przez udział Samba.
- **Tani skan spisu przepisów**, potem import całości albo tylko zaznaczonych przepisów.
- **Szacowanie kosztu** przed startem, praca w tle z pauzą i wznowieniem.
- Składniki przeliczane na gramy na porcję i dopasowywane do bazy produktów; brakujące produkty dodawane z wartościami oznaczonymi jako „szacunek”.
- Zakładka **Do przejrzenia** z filtrami i zatwierdzaniem/odrzucaniem wielu szkiców naraz.

### 🤖 Agenci AI
| Agent | Co robi |
|---|---|
| **Agent diety** | Układa plan z biblioteki pod preferencje, oceny, historię, sezon i życzenia wpisane w okienku. Pokazuje uzasadnienie („Dlaczego taki plan”). |
| **Agent przepisów** | Zamienia tekst lub fragment książki w przepis z gramaturami, etapami meal prepu, sposobem porcjowania i krojenia. |
| **Instrukcje i meal prep** | Rozpisuje stare przepisy na kroki, etapy, przechowywanie i cięcia – z podglądem kosztu. |
| **Szybki zamiennik** | Rozpoznaje produkty na zdjęciu lodówki i proponuje dania. |
| **Błonnik** | Uzupełnia brakujące wartości błonnika. |

---

## Instalacja

[![Dodaj repozytorium do Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https://github.com/remeyes/ha-diet-planner)

albo ręcznie: **Ustawienia → Aplikacje → Zainstaluj aplikację → ⋮ → Repozytoria** i wklej:

```
https://github.com/remeyes/ha-diet-planner
```

Następnie:

1. Odśwież sklep, wybierz **Diet Planner** i kliknij **Zainstaluj** (pierwsze budowanie trwa kilka minut).
2. W zakładce **Konfiguracja** wpisz klucz AI (opcjonalnie – patrz [AI](#ai-dostawcy-i-modele)).
3. Włącz **Pokaż na pasku bocznym** i kliknij **Uruchom**. W menu HA pojawi się **Dieta**.

Panel działa przez Ingress: logowanie i dostęp z zewnątrz (Nabu Casa, Tailscale, VPN) zapewnia Home Assistant,
bez otwierania dodatkowych portów. Panel widzą wszyscy użytkownicy HA, nie tylko administratorzy.

Nowe wersje pojawiają się w **Ustawienia → Aktualizacje** jak przy oficjalnych dodatkach.

### Opcje konfiguracji

| Opcja | Opis |
|---|---|
| `api_key` | Klucz Anthropic (Claude) |
| `google_api_key` | Klucz Google (Gemini) |
| `xai_api_key` | Klucz xAI (Grok) |
| `openai_api_key` | Klucz OpenAI (GPT) |
| `model` | Domyślny model agentów (np. `claude-opus-5-5`) |
| `import_model` | Domyślny model importu książek (np. `claude-haiku-5-5`) |
| `shopping_api_token` | Opcjonalny token dla API listy zakupów |

---

## Pierwsze kroki

1. **Ustawienia → Osoby** – uzupełnij profile „Osoba 1” i „Osoba 2” (albo dodaj kolejne): wiek, wzrost, waga, aktywność, cel, alergie, „nie lubi”.
2. **Ustawienia → Posiłki i gotowanie** – godziny i rodzaje posiłków, sposób gotowania.
3. **Ułóż plan** – automatycznie albo *z agentem*, wybierz tryb meal prepu.
4. **Zakupy** – lista gotowa do odhaczania w sklepie.
5. **Dziś / Tydzień** – co jeść, ile, i co ugotować.

---

## Integracja z Home Assistant

### Encje dla dashboardu
Dodatek sam tworzy encje, odświeżane kilka sekund po każdej zmianie planu i co 5 minut:

| Encja | Stan | Najważniejsze atrybuty |
|---|---|---|
| `sensor.diet_planner_dzisiaj` | dzień i data | posiłki z porcjami, makro, krokami, „na świeżo”, rozmrażanie, sesje meal prepu |
| `sensor.diet_planner_nastepny_posilek` | nazwa najbliższego posiłku | porcje, `minutes_until`, składniki |
| `sensor.diet_planner_lista_zakupow` | liczba pozycji do kupienia | pozycje, podział na działy, lista na przyszły tydzień |

```jinja
{{ state_attr('sensor.diet_planner_dzisiaj', 'meals') | map(attribute='name') | list }}
```

Gotowe do kart Markdown, powiadomień („za 30 min obiad”), automatyzacji na tablecie w kuchni itp.

### API listy zakupów dla innych dodatków
Agregatory list zakupów mogą pobierać listę przez wewnętrzne, **tylko do odczytu** API w sieci Supervisora
(niedostępne z sieci domowej ani z internetu), opcjonalnie z tokenem Bearer:

```bash
curl -s http://4568a350-diet-planner:8099/api/v1/shopping
```

Po każdej zmianie listy dodatek wysyła zdarzenie HA `diet_planner_shopping_updated`, więc zamiast odpytywać API
wystarczy automatyzacja z wyzwalaczem `event`. Stabilny format `version: 1` opisuje [DOCS.md](diet_planner/DOCS.md#lista-zakupów-dla-innych-dodatków).

---

## AI: dostawcy i modele

Obsługiwani dostawcy: **Anthropic (Claude)**, **Google (Gemini)**, **xAI (Grok)**, **OpenAI (GPT)** – wystarczy jeden klucz.

- W **Ustawienia → AI** wybierasz model **osobno dla każdej funkcji** (agent diety, przepis z tekstu, import książek, instrukcje, szybki zamiennik, zdjęcie lodówki, błonnik) w formacie `dostawca:model`, np. `anthropic:claude-opus-5-5`, `google:gemini-3.8-flash`.
- **Model zapasowy** przejmuje zadanie, gdy główny nie odpowiada, brakuje klucza albo wyczerpał się limit wydatków.
- Przycisk **Test** sprawdza model, a **Zużycie AI** pokazuje koszty z podziałem na dostawców.
- Klucze zostają na serwerze i nigdy nie trafiają do przeglądarki. Zdjęcia lodówki są zmniejszane przed wysłaniem.

---

## Dane i prywatność

Repozytorium zawiera wyłącznie kod i ogólne dane startowe (szablony profili, domyślne ustawienia, podstawowe przepisy).
Twoje profile, plany, przepisy, książki i klucze API zostają na Twoim serwerze Home Assistant w
`addon_configs/…_diet_planner` (dostęp przez udział Samba):

```
profiles/      profile domowników (Markdown)
config/        ustawienia posiłków i gotowania
plans/         plany tygodni i listy zakupów (JSON + Markdown)
library/       baza przepisów i produktów (SQLite), szkice, postęp importu
books/         Twoje książki kucharskie
```

Aktualizacja dodatku **nigdy nie nadpisuje** tych plików, a kopię zapasową robi zwykły backup Home Assistant.
Do dostawcy AI trafia tylko to, co potrzebne do danego zadania (np. fragment książki przy imporcie).

---

## Dokumentacja i zmiany

- 📘 Pełna instrukcja: [diet_planner/DOCS.md](diet_planner/DOCS.md) (widoczna też w zakładce **Dokumentacja** dodatku w HA)
- 📝 Historia zmian: [diet_planner/CHANGELOG.md](diet_planner/CHANGELOG.md)
- 🐞 Błędy i pomysły: [Issues](https://github.com/remeyes/ha-diet-planner/issues)
