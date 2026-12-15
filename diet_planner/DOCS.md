# Diet Planner – dodatek do Home Assistant

Panel **Dieta** w menu bocznym Home Assistant. Zawiera:
- **plan tygodnia** dzień po dniu, z porcjami dla każdej osoby;
- **listę zakupów** z odhaczaniem, zsynchronizowaną między telefonami;
- **przepisy** z możliwością dodawania własnych;
- **profile** z kalkulatorem zapotrzebowania;
- **ustawienia** posiłków i gotowania.

Logowanie i dostęp z zewnątrz zapewnia Home Assistant (Ingress). Jeśli łączysz się z HA przez Tailscale, panel działa tak samo jak reszta HA. Nie trzeba otwierać żadnego dodatkowego portu.

## Instalacja

1. W HA otwórz **Ustawienia → Aplikacje → Zainstaluj aplikację** (sklep). Z menu **⋮** wybierz **Repozytoria**.
2. Dodaj adres repozytorium z dodatkiem (adres GitHub, np. `https://github.com/<użytkownik>/<repozytorium>`) i zamknij okno.
3. Odśwież stronę – na liście pojawi się **Diet Planner**. Kliknij **Zainstaluj**. Pierwsze budowanie trwa kilka minut.
4. W zakładce **Konfiguracja** wpisz klucz Claude API w `api_key` (opcjonalnie – bez niego działa wszystko poza AI).
5. Włącz **Pokaż na pasku bocznym** i kliknij **Uruchom**. W menu HA pojawi się pozycja **Dieta**.

## Modele AI (Anthropic, Google, xAI, OpenAI)

Funkcje AI mogą korzystać z modeli czterech dostawców: **Anthropic (Claude)**, **Google (Gemini)**, **xAI (Grok)** i **OpenAI (GPT)**.

1. Załóż klucz u wybranych dostawców (wystarczy jeden): console.anthropic.com, aistudio.google.com, console.x.ai, platform.openai.com.
2. W HA otwórz **Aplikacje → Diet Planner → Konfiguracja** i wpisz klucze w polach `api_key` (Anthropic), `google_api_key`, `xai_api_key`, `openai_api_key`. Zapisz i uruchom dodatek ponownie.
3. W aplikacji: **Ustawienia → AI → Modele AI** wybierz model dla każdej funkcji (agent diety, przepis z tekstu, import książek, instrukcje i meal prep, szybki zamiennik, zdjęcie lodówki, błonnik) i opcjonalnie **model zapasowy**. Przycisk **Test** sprawdza, czy model odpowiada.

Model zapisujesz jako `dostawca:model`, np. `anthropic:claude-opus-5-5`, `google:gemini-3.8-flash`, `xai:grok-4.7`, `openai:gpt-6.2-sol`. Gdy główny dostawca nie odpowiada albo brakuje klucza, aplikacja sama użyje modelu zapasowego. Kalorie, porcje i alergie zawsze liczy i pilnuje kod aplikacji – niezależnie od modelu.

Klucze zostają na serwerze i nie trafiają do przeglądarki. Zdjęcia lodówki są przed wysłaniem zmniejszane i trafiają do wybranego dostawcy.

## Agenci AI

Model dla każdego agenta wybierasz w **Ustawienia → AI** (patrz wyżej).

- **Agent diety:** przycisk **Ułóż plan → Ułóż z agentem**. Dobiera dania z biblioteki pod Wasze preferencje, oceny 👍/👎, historię, sezon i życzenia wpisane w okienku. Alergie i produkty z „Nie lubi” pilnuje kod aplikacji, a porcje, kalorie i zakupy też liczy aplikacja. Uzasadnienie wyboru zobaczysz w karcie „Dlaczego taki plan”.
- **Agent przepisów:** **Przepisy → ✨ Z tekstu** albo import książki. Rozpoznaje składniki, przelicza je na gramy na porcję i dopasowuje do bazy produktów. Brakujące produkty dodaje z szacowanymi wartościami, oznaczonymi jako „szacunek”. Szkice trafiają do zakładki **Do przejrzenia**, gdzie je zatwierdzasz.
- **Kaloryczność:** liczy ją jeden moduł aplikacji. Wynik ma każdy przepis, a plik `library/nutrition.md` zawiera tabelę kcal/B/W/T, którą może czytać też skill Claude.

### Zakładki Dziś i Tydzień

- **Dziś** (ekran startowy): posiłki na dzisiaj z porcjami dla każdej osoby, przypomnienia o rozmrażaniu i sesji meal prepu. W niedzielę pojawia się też sesja na przyszły tydzień.
- **Tydzień:** przegląd 7 dni, karta „Gotowanie w tym tygodniu” i przełączanie tygodni strzałkami ‹ ›. Stuknij dzień, żeby zobaczyć szczegóły.

### Meal prep na cały tydzień

Tryb gotowania wybierasz osobno dla każdego tygodnia w oknie **Ułóż plan**: bez meal prepu, obiady co 2 dni albo cały tydzień w niedzielę. W trybie tygodniowym:
- **Lista zadań na niedzielę** (Tydzień → Gotowanie w tym tygodniu) ma 3 kroki:
  1. **Na start:** piekarnik i garnki, które pracują same.
  2. **W międzyczasie:** patelnia i krojenie.
  3. **Pakowanie:** pojemniki według dni.
  
  Czas sesji uwzględnia, że garnki i piekarnik pracują w tle. Ten sam ryż albo kaszę do kilku dań gotujesz raz.
- **Świeżość:** etap, który nie dotrwa w lodówce, trafia do zamrażarki, jeśli się mrozi. Wtedy dzień wcześniej pojawia się przypomnienie „🧊 przenieś do lodówki”. Etap, który się nie mrozi, robisz na krótkiej sesji w środę wieczorem albo na świeżo w dniu posiłku.
- **W dniu posiłku:** karta pokazuje „⚡ Dziś na świeżo”, czyli co wziąć z lodówki i co dorobić, np. usmażyć mięso albo odgrzać ryż i sos.

Etapy każdego przepisu ustala agent przepisów. Rozpisanie istniejących przepisów uruchomisz w **Ustawienia → Instrukcje, porcjowanie i meal prep**. Do tego czasu przepis „na zapas” jest traktowany ostrożnie: jako całość, 2 dni w lodówce, bez mrożenia. Pozostałe przepisy robisz na świeżo.

### Podział porcji między osoby

Każdy przepis ma sposób porcjowania, który ustala agent przepisów:
- **🍲 Wspólny garnek** (zupa, gulasz, zapiekanka): ugotuj całość i podziel na najwyżej 5 równych części, np. „Osoba 1: 3, Osoba 2: 2”. Przy meal prepie rozłóż całość na pojemniki, po jednym na dzień.
- **🥞 W sztukach** (placki, pulpety, kanapki): plan podaje całkowitą liczbę sztuk dla każdej osoby, np. „13 szt.: Osoba 1: 7, Osoba 2: 6”.
- **Każdy osobno** (owsianka, jogurt, przekąski): każdy dostaje swoje gramatury. Te posiłki wyrównują różnicę kcal z garnków, więc suma dnia trzyma się celu.

Przepisy, które agent jeszcze nie sklasyfikował, mają oznaczenie „auto” (tryb zgadnięty po nazwie). Klasyfikację uruchomisz w **Ustawienia → Instrukcje, porcjowanie i meal prep**.

### Makro i podobne dania

- **Karta przepisu:** przy każdym składniku widać kcal, białko, węglowodany, tłuszcze i błonnik, do tego sumę, wartości na 100 g i pasek rozkładu energii. Brakujący błonnik uzupełnisz przyciskiem **Uzupełnij błonnik (AI)**: w karcie przepisu albo w **Ustawienia → Agenci AI**. Te wartości są szacunkowe.
- **Zamień danie:** lista jest ułożona od dania o najbardziej podobnym makro. Przy każdym daniu widać różnicę B/W/T w gramach dla każdej osoby, przy tej samej kaloryczności porcji.

### Instrukcje przepisów

Każdy przepis ma trzy części:
- **🔥 Przed gotowaniem:** co zrobić najpierw, np. rozgrzać piekarnik, namoczyć strączki, wyjąć mięso z lodówki;
- **Przygotowanie:** numerowane kroki z czasem, temperaturą i oznaką gotowości, bez gramatur, bo ilości są w tabeli składników. Kliknięcie kroku go odhacza;
- **🧊 Przechowywanie i odgrzewanie:** tylko przy daniach na zapas.

Agent przepisów tworzy te części dla nowych przepisów sam. Przepisy ze starym, skróconym opisem rozpiszesz w **Ustawienia → Instrukcje przepisów**:
1. Wybierz model: tańszy albo dokładniejszy.
2. Kliknij **Oszacuj koszt**, a potem **Rozpisz instrukcje**.

Składniki i kalorie się nie zmieniają. Kopia sprzed zmiany trafia do `library/recipes.before-instructions.json`.

### Książki kucharskie

1. Wrzuć pliki PDF (z tekstem), EPUB albo MOBI/AZW3 do `addon_configs/xxxxxxxx_diet_planner/books/` przez udział Samba. Możesz też wgrać plik w **Przepisy → Książki**.
2. Kliknij **Oszacuj koszt**, a potem **Importuj przepisy**. Import działa w tle, można go wstrzymać i wznowić.
3. Przejrzyj szkice w zakładce **Do przejrzenia**.

Ważne informacje:
- **Treść książki** trafia we fragmentach do Claude API.
- **Model importu** wybierasz w **Ustawienia → AI** (funkcja „Import książek kucharskich”), domyślnie tani `claude-haiku-5-5`.
- **Pliki z DRM** (np. Kindle, Legimi) i **skany bez warstwy tekstu** nie dadzą się odczytać.
- **Biblioteka przepisów jest prywatna** i służy tylko Tobie.

## Dane

Pierwsze uruchomienie tworzy **szablony**: dwa profile („Osoba 1”, „Osoba 2”) do uzupełnienia w **Ustawienia → Osoby**, domyślne ustawienia posiłków i podstawową bazę ok. 30 przepisów. Dodatek nie zawiera żadnych danych osobowych.

Wszystko, co wprowadzisz, leży w katalogu dodatku `addon_configs/…_diet_planner` (dostęp przez udział Samba `addon_configs`):

- `profiles/*.md`, `config/diet-settings.md`: profile i ustawienia (nazwa pliku = osoba; możesz dodać kolejne);
- `plans/RRRR-Wtt.json` i `.md`: plany tygodni i listy zakupów;
- `library/`: przepisy, produkty, szkice i postęp importu książek;
- `books/`: Twoje książki kucharskie.

Aktualizacja dodatku **nigdy nie nadpisuje** tych plików. Kopię zapasową robi zwykły backup Home Assistant.

## Aktualizacja

Gdy w repozytorium pojawi się nowa wersja, HA pokaże ją w **Ustawienia → Aktualizacje** (jak przy oficjalnych dodatkach). Kliknij **Aktualizuj**. Jeśli nie widać jej od razu: **Aplikacje → sklep → ⋮ → Sprawdź aktualizacje**.

## Rozwiązywanie problemów

- **Panel jest pusty albo pokazuje błąd:** otwórz zakładkę **Dziennik** dodatku i sprawdź komunikaty.
- **Strona zwraca „Dostęp tylko przez Home Assistant”:** dodatek przyjmuje połączenia wyłącznie przez panel HA. To celowe zabezpieczenie.

## Encje dla widgetów (ekran główny HA)

Dodatek sam tworzy w HA trzy encje z danymi – wygląd karty ustawiasz w HA (np. karta Markdown albo dowolna karta z szablonami). Encje odświeżają się kilka sekund po każdej zmianie planu (odhaczenie zakupu, zamiana dania, nowy plan) i co 5 minut (zmiana dnia, najbliższy posiłek, restart HA).

**`sensor.diet_planner_dzisiaj`** – stan: dzień i data (np. `Sobota 28.11`) albo `brak planu`. Atrybuty:
- `date`, `week`, `day`, `persons` (`id`, `name`, `kcal` – cel), `totals` (`{osoba: {kcal, protein, carbs, fat}}`);
- `meals` – lista posiłków: `time`, `slot`, `name`, `recipe_id`, `minutes`, `kcal{osoba}`, `macros{osoba}`, `portion{osoba}` (np. `1/2 garnka`, `2 szt.`, `350 g`), `ingredients{osoba: [{product, amount_text}]}`, `prep_notes`, `steps`, `storage`, `from_fridge`, `from_freezer`, `fresh_minutes`, `fresh_steps` (co dorobić na świeżo w trybie meal prepu), `batch_days` (dni, na które gotujesz na zapas);
- `cooking_today` – co dziś ugotować na zapas (`label`, `name`, `for`, `minutes`, `before_week`);
- `prep_sessions` – sesje meal prepu na dziś (w niedzielę także z planu następnego tygodnia): `label`, `minutes`, `done`/`total`, `tasks` (`name`, `steps`, `amount_text`, `checked`, `containers`);
- `thaw_tonight` – co wieczorem przełożyć z zamrażarki do lodówki.

**`sensor.diet_planner_nastepny_posilek`** – stan: nazwa najbliższego posiłku (posiłek liczy się jako bieżący jeszcze 45 min po swojej godzinie; po ostatnim – pierwszy jutrzejszy). Atrybuty jak pojedynczy element `meals` oraz `date`, `day`, `today`, `minutes_until`, `persons`.

**`sensor.diet_planner_lista_zakupow`** – stan: liczba pozycji do kupienia albo `brak planu`. Atrybuty: `week`, `total`, `remaining`, `items` (`name`, `amount_text`, `dept`, `checked`, `custom`, `checked_by`), `by_dept` (`{dział: ["jajka – 10 szt.", …]}` – tylko do kupienia), `next_week` (to samo dla planu na przyszły tydzień albo `null`).

Przykład w szablonie: `{{ state_attr('sensor.diet_planner_dzisiaj', 'meals') | map(attribute='name') | list }}`.

Podgląd tych danych w przeglądarce: adres panelu + `/api/ha`.

Atrybuty z krokami przepisów bywają duże (ponad 16 KB) – HA wtedy nie zapisuje ich w historii, ale encje działają normalnie. Żeby uniknąć ostrzeżeń w logu, wyklucz je z historii w `configuration.yaml`:

```yaml
recorder:
  exclude:
    entity_globs:
      - sensor.diet_planner_*
```

## Lista zakupów dla innych dodatków

Dodatki, które zbierają zakupy z wielu źródeł (agregatory list zakupów), mogą pobierać listę z Diet Plannera przez wewnętrzne API i zgłaszać, że coś zostało kupione. API działa wyłącznie w wewnętrznej sieci Home Assistant (nie z sieci domowej ani z internetu). Reszta aplikacji nadal działa tylko przez panel HA.

**Adres:** `http://4568a350-diet-planner:8099/api/v1/shopping` (bieżący i przyszły tydzień) albo `…/api/v1/shopping?week=2026-W49` (jeden tydzień, `404` gdy brak planu).

```bash
curl -s http://4568a350-diet-planner:8099/api/v1/shopping
```

Odpowiedź (format `version: 1` – nowe pola mogą dochodzić, istniejące się nie zmienią):

```json
{
  "source": "diet_planner", "version": 1, "updated_at": "2026-11-29T12:00:00+01:00",
  "lists": [{
    "id": "2026-W49", "name": "Dieta – tydzień 2026-W49", "current": true,
    "start": "2026-11-30", "end": "2026-12-06", "total": 42, "remaining": 30,
    "items": [{
      "id": "chleb żytni razowy", "name": "chleb żytni razowy", "amount_text": "635 g",
      "quantity": 635.0, "unit": "g", "category": "Pieczywo i produkty zbożowe",
      "checked": false, "custom": false, "checked_at": null, "checked_by": null
    }]
  }]
}
```

- `amount_text` – ilość do wyświetlenia (np. `2 szt.`, `dokup 200 g`); `quantity` + `unit` – ta sama ilość w gramach do sumowania (dla pozycji dopisanych ręcznie `null`).
- `checked` – kupione (odhaczone w panelu); `custom` – pozycja dopisana ręcznie.
- `id` pozycji jest stały w obrębie tygodnia.

**Zgłoszenie zakupu:** `POST http://4568a350-diet-planner:8099/api/v1/shopping/check` z treścią JSON:

```bash
curl -s -X POST http://4568a350-diet-planner:8099/api/v1/shopping/check \
  -H 'Content-Type: application/json' \
  -d '{"ids": ["jajka", "chleb żytni razowy"], "by": "Moja lista zakupów"}'
```

- `id` (jedna pozycja) albo `ids` (lista) – `id` pozycji z odpowiedzi `GET`.
- `checked` – `true` = kupione (domyślnie), `false` = cofnij odhaczenie.
- `week` – opcjonalnie; bez niego pozycja jest szukana w bieżącym, a potem w przyszłym tygodniu.
- `by` – opcjonalnie, kto kupił (widać w panelu i w `checked_by`); domyślnie „Inny dodatek”.

Odpowiedź: `{"updated": [{"id", "week", "checked"}], "unchanged": [...], "not_found": [...]}`. Pozycja już w tym stanie trafia do `unchanged` (nie nadpisuje, kto i kiedy ją odhaczył). Gdy nie znaleziono żadnej pozycji – `404`. Zakup kupuje całą potrzebną ilość, tak jak odhaczenie w panelu. Zmiana od razu odświeża sensor i wysyła zdarzenie `diet_planner_shopping_updated`. Inne zmiany listy (dopisywanie, usuwanie) są możliwe tylko w panelu.

**Baza produktów (od 1.27):** `GET http://4568a350-diet-planner:8099/api/v1/products` – nazwy produktów z bazy Diety z działem sklepu i jednostką, np. do podpowiedzi przy dodawaniu w innej liście zakupów (tylko odczyt, ten sam token):

```json
{"version": 1, "products": [{"name": "mleko 2%", "dept": "Nabiał i jaja", "unit": "ml"}]}
```

**Podpowiedzi w panelu:** pole „Dodaj” w zakładce Zakupy podpowiada (do 8 pozycji, bez polskich znaków, od początku słowa) produkty z bazy Diety i rzeczy domowe z integracji HA **Zakupy** (`/api/zakupy/v1/products`, pobierane przez Supervisor, odświeżane co 10 min – bez integracji podpowiada tylko baza Diety). Wybrana podpowiedź trafia od razu do właściwego działu; pozycja wpisana ręcznie dostaje dział z bazy produktów, gdy nazwa pasuje (np. „mleko” → Nabiał i jaja), inaczej „Inne”.

**Token (opcjonalnie):** w **Konfiguracji** dodatku wpisz `shopping_api_token`. Wtedy żądania z innych dodatków (odczyt i zgłoszenia zakupu) muszą mieć nagłówek `Authorization: Bearer <token>` (inaczej `401`).

**Zdarzenie po zmianie:** po każdej zmianie listy (odhaczenie, dopisanie, nowy plan) dodatek wysyła w HA zdarzenie `diet_planner_shopping_updated` z danymi `week`, `total`, `remaining`, `weeks`, `updated_at`, `url`. Wysyłane jest też raz po starcie dodatku. Agregator może na nie reagować zamiast odpytywać API, np. w automatyzacji:

```yaml
triggers:
  - trigger: event
    event_type: diet_planner_shopping_updated
```
