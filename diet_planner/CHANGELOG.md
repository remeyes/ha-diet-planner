# Zmiany

## 1.28.2
- Zakupy: jedna definicja z aplikacją Zakupy – „Z diety” to składniki z przepisów jadłospisu, „Domowe” to wszystko dopisane ręcznie (w Diecie albo w Zakupach). Plakietka „Dieta” tylko przy składnikach z przepisów.
- Lista w Diecie pokazuje też pozycje dopisane w aplikacji Zakupy (bieżący tydzień): odhaczanie i usuwanie zapisuje się w Zakupach (`GET /api/zakupy-dom`, `POST /api/zakupy-dom/check|remove` przez API Home Assistanta). Obie aplikacje pokazują te same liczby.

## 1.28.1
- Dodatek nazywa się „Dieta” (pasek tytułu HA na telefonie).
- Zakupy jak aplikacja Zakupy: karta podsumowania (zdanie z pogrubioną liczbą, kafle Do kupienia / Z diety / Domowe / Kupione, blok z paskiem i procentem), chipy działów z „Wszystkie” (filtrują listę), wiersze min. 54 px z okrągłym polem 34 px i plakietką „Dom” / „Dieta”. Usuwanie własnej pozycji przeniesione do jej edycji (ołówek).
- Przepisy: filtry pory posiłku jako osobne chipy 44 px, ikona typu posiłku w kółku na karcie przepisu, małe znaczniki jako plakietki (promień 6 px, bez obwódki, kolor tylko gdy coś znaczy).
- Ustawienia: podzakładki, wybór osoby i wybory w formularzu (płeć, aktywność) jako chipy; kalkulator w Roboto z cyframi tabelarycznymi.
- Dziś: plan dnia jako grupa wierszy (godzina, tytuł, kcal osób); bieżący posiłek podbarwiony, zjedzony przekreślony z ✓, pominięty z „Dodaj z powrotem”. Rozwijanie szczegółów zostaje w wierszu.

## 1.28.0
- Jedna rama aplikacji z ekranem Dom: boczne menu zniknęło. Każdy widok ma nagłówek strony (tytuł, opis, akcje jako okrągłe przyciski 40 px), a pod nim przypięty pasek zakładek-chipów: Dziś, Tydzień, Zakupy, Przepisy, Ustawienia (z licznikami). Bez dolnego paska na telefonie; nawigację między aplikacjami daje dok HAOS. Tytuł karty: „Dieta”.
- Przyciski w trzech wariantach, min. 44 px: zwykły, akcja (niebieski tekst na lekkim niebieskim tle) i niebezpieczny (czerwony tekst). Bez pełnych wypełnień kolorem (aktywny dzień, przełączniki, numery kroków). Filtry to te same chipy co zakładki.
- Zamiast emoji linie SVG 24 px (w tym ikony typów posiłku w neutralnym kółku). Promienie z tokenów, komplet tokenów `--d-…` z ekranu głównego.
- Układ: treść wyśrodkowana do 1280 px; w panelu HA zapas 112 px pod dokiem, a okienka i paski przy dole unoszą się nad dok.

## 1.27.0
- Wygląd jak ekran główny Home Assistanta: kolory i tokeny HAOS (`--d-…`), ciemny motyw domyślnie, jasny według motywu HA (w panelu) albo systemu (poza HA), pismo HA (Roboto) zamiast Bricolage i tylko rozmiary 11/13/15/20/36. Akcje i postęp na niebiesko, rzeczy wymagające reakcji na różowo, osoby w kolorach serii.
- Zakupy w układzie list HAOS: zdanie „Do kupienia N pozycji”, blok postępu, grupy działów i wiersze min. 54 px z okrągłym polem odhaczenia (dostępne też z klawiatury).
- Podpowiedzi przy dodawaniu: do 8 produktów z bazy Diety i rzeczy domowych z integracji HA „Zakupy”, bez polskich znaków i od początku słowa, strzałki/Enter/dotyk; wybór trafia od razu do właściwego działu, a pozycja już na liście jest oznaczona „już na liście”. Pozycja wpisana ręcznie dostaje dział z bazy produktów zamiast „Inne”.
- API: nowe `GET /api/v1/products` (baza produktów: nazwa, dział, jednostka, tylko odczyt); `op: "add"` przyjmuje opcjonalne `dept`. Format `/api/v1/shopping` bez zmian.

## 1.26.1
- Sesja meal prep: cała karta zadania rozwija i zwija przepis (nie tylko mały przycisk), a zwijane są wszystkie zadania – także krótkie, jak „Ugotuj: jajka”.

## 1.26.0
- Mniej powtórek: dania z zeszłego tygodnia nie wracają (rotacja w agencie i w generatorze), dania sprzed 2–3 tygodni rzadziej. Gdy gotowych obiadów z meal prepu jest mało, plan nie powtarza ich co tydzień, tylko dobiera danie z krótkim wykończeniem. Zadanie AI „Instrukcje, porcjowanie i meal prep” przerabia obiady na gotowe z sesji, gdy danie na to pozwala.

## 1.25.1
- Sesja meal prep: pełny przepis w karcie dania jest zwinięty – rozwijasz go przyciskiem „Przepis” (otwarty jeden naraz).

## 1.25.0
- Sesja meal prep: każde danie to jedna karta z pełnym przepisem (przed gotowaniem, przyprawy, wszystkie kroki z ilościami, przechowywanie). Kroki na później są przygaszone z podpowiedzią („w dniu posiłku”, „w środę”), a etapy dania odhaczasz osobno w jednej karcie.

## 1.24.1
- Sesja meal prep pokazuje kroki od razu rozwinięte, z ilościami przy każdym kroku; stuknięcie przekreśla krok. Gdy w sesji robisz całe danie, widzisz pełny przepis (wszystkie kroki, „przed gotowaniem” i przyprawy).

## 1.24.0
- Meal prep na cały tydzień: obiady (obok drugich śniadań i przekąsek) robione w całości w sesji w niedzielę lub w środę – w dniu posiłku tylko odgrzewanie. Generator, „Zamień danie”, limit sesji i agent diety wybierają do nich wyłącznie dania gotowe po sesji.
- Liczba posiłków na każdy dzień: w oknie „Ułóż plan” siatka dni × posiłki (np. 4 w środę, 5 w weekend). Kalorie dnia rozkładają się na pozostałe posiłki; pominięty posiłek widać w tygodniu i w dniu z przyciskiem „Dodaj z powrotem”.
- Dokładniejsze przepisy w sesji: kroki etapów meal prepu tak szczegółowe jak przepis, z momentem dodania każdego składnika (także wody w ml i słodzików). Pieczywo jest składnikiem przepisu przy pastach, kanapkach i daniach z chlebem, więc kalorie i porcje je uwzględniają. Zadanie AI w Ustawieniach znajduje i poprawia istniejące przepisy z brakami.
- Linki: zadania sesji meal prep i pozycje krojenia prowadzą do przepisu; przepis i zakładka „Gotowanie” pokazują „W meal prepie tego tygodnia” z przejściem do zadania (przewinięcie, podświetlenie, „Wróć do przepisu”).

## 1.23.0
- Usuwanie wybranych dni z istniejącego planu: w menu planu „Usuń dni z planu” i w widoku dnia „Usuń ten dzień z planu”. Lista zakupów przelicza się od razu (odhaczenia pozostałych pozycji zostają), obiad na zapas zostaje w drugim dniu partii, a usunięty dzień można potem zaplanować od nowa.

## 1.22.0
- Układanie planu na wybrane dni tygodnia: okno „Ułóż plan” pyta, na które dni (domyślnie N dni od dziś wg ustawienia „Domyślna długość planu”). Niezaznaczone dni zostają bez zmian razem z odhaczeniami zakupów, a dni bez planu są oznaczone „poza planem” z przyciskiem „Zaplanuj”.

## 1.21.1
- iPad w poziomie: ekran Dziś w dwóch kolumnach (z lewej najbliższy posiłek, bilans i lista do zrobienia, z prawej plan dnia), szersza treść na dużych ekranach, Zakupy w trzech kolumnach, przyciski min. 44 px i większy tekst przy obsłudze palcem, podświetlenie po najechaniu tylko z myszą, menu zwinięte do ikon na mniejszych tabletach w poziomie i wysokość menu dopasowana do widocznego ekranu w Safari.

## 1.21.0
- Nowy wygląd: paleta „piasek i granat” (jasny i ciemny motyw), krój Bricolage Grotesque dla nagłówków i liczb (dołączony lokalnie, działa bez internetu), liniowe ikony zamiast emoji, kolory z jednym znaczeniem (granat – akcje, osobne kolory dla każdej osoby, koral – tylko rzeczy wymagające reakcji).
- Dziś: najbliższy posiłek na górze z przyciskami Gotuj, Porcje i Zamień danie; bilans kcal mówi, czyj cel się zmienił i o ile; meal prep, gotowanie na zapas, rozmrażanie i krojenie w jednej liście „Do zrobienia w kuchni”; posiłki na osi czasu z linią „teraz”; wieczorem podgląd jutra.
- Tydzień: tabela dni × pory posiłków, obiad gotowany na kilka dni jako jedno scalone pole z informacją, kiedy go gotujesz; kropka przy kcal pokazuje, czy dzień mieści się w dopuszczalnym odchyleniu od celu.
- Zakupy: postęp w nagłówku, przypięte działy z liczbą pozycji, dwie kolumny na tablecie, pole „Dodaj” przy kciuku na telefonie, „Cofnij” po odhaczeniu.
- Przepisy: biblioteka jako główny widok (Produkty, Książki i Do przejrzenia jako „Baza”), filtry w jednym wierszu, karty w siatce z paskiem B/W/T. Ustawienia: cel kcal i kalkulator obok formularza profilu, oznaczenie niepełnego profilu, zwięzła lista modeli AI.
- Poprawki: okna „Opcje planu” i „Dodaj przepis” znów pokazują opcje jako listę; karta posiłku bez przepisu w bibliotece mówi, co zrobić; chip podziału porcji nie jest już zgnieciony.
- Drugie śniadanie i przekąski są gotowe z meal prepu: generator, „Zamień danie”, limit niedzielnej sesji i agent diety wybierają do nich dania, które po sesji wystarczy odgrzać albo zjeść od razu (najwyżej 5 min). Gdy takich dań brakuje, plan ostrzega, które dni trzeba zrobić na świeżo.
- Nowe wytyczne dla agentów przepisów: to, co dobrze znosi przechowanie, robi się w sesji – łącznie ze złożeniem całego dania; każde danie dostaje znacznik „gotowe po meal prepie”.
- Bezpieczeństwo danych: zadanie „Instrukcje, porcjowanie i meal prep” dokłada istniejącym przepisom tylko znacznik „gotowe” – nie nadpisuje ręcznie ustawionego porcjowania, krojenia ani etapów meal prepu. Odhaczone zadania sesji zostają odhaczone, gdy etapy przepisu zmienią nazwę.

## 1.20.2
- Lista „Możliwe duplikaty” w Produktach nie zwija się już po scaleniu pary ani po „Różne produkty” i zachowuje pozycję przewinięcia; przyciski „Zostaw „nazwa”” z liczbą przepisów (wyróżniona częściej używana nazwa), długa lista przewija się wewnątrz karty.

## 1.20.1
- Poprawka: po zmianie nazwy produktu (np. „passata pomidorowa” → „przecier pomidorowy” z propozycji tłumaczeń) albo dopisaniu składnika do przepisu meal prep i przepis pokazywały „0 g”, bo zapisany plan trzymał porcje pod starą nazwą. Plany dopasowują teraz porcje do aktualnych składników (stare nazwy przez aliasy, nowe składniki w tej samej skali) – przeliczają się same przy starcie i otwarciu; dania i odhaczenia zostają, odhaczenie w zakupach idzie za nową nazwą.

## 1.20.0
- Inne dodatki mogą zgłosić, że pozycja z listy zakupów została kupiona: `POST /api/v1/shopping/check` z `id` albo `ids` (opcjonalnie `checked: false` cofa odhaczenie, `by` – kto kupił). Zmianę od razu widać w panelu, w sensorze i w zdarzeniu `diet_planner_shopping_updated`.

## 1.19.0
- Meal prep: przy każdym kroku etykieta ze składnikiem – ile na całą partię, jak pokrojony i z której miski (np. „cebula 250 g · kostka · miska Zupa krem · z kroku 1”). Składnik bez wzmianki w krokach jest w linijce „Przygotuj też”.
- Lista krojenia: gdy ten sam produkt idzie do kilku dań, pokazuje podział na osobne miski z ilością dla każdego dania.
- Przyprawy z ilościami (łyżeczki, łyżki, szczypty, ząbki) przeliczane na całą partię i pokazywane przy kroku. Przepisy bez listy przypraw są oznaczone do przepisania w Ustawieniach → Instrukcje, porcjowanie i meal prep (kroki z nazwanymi składnikami, bez samego „dopraw”).
- Ten sam składnik w dwóch etapach meal prepu dzieli ilość między etapy (wcześniej drugi etap nie miał ilości).
- Podtytuł zadania pokazuje wszystkie składniki (bez „+1”); ilości zaokrąglone jak w reszcie aplikacji.
- Poprawka: edycja przepisu nie gubi już podziału na etapy meal prepu.

## 1.18.2
- Poprawka: odhaczanie w liście krojenia kończyło się błędem „'id'” w planach przeliczonych przed 1.18 (cięcia bez identyfikatorów). Takie plany przeliczają się teraz same przy starcie i otwarciu – dania, porcje i odhaczenia bez zmian.

## 1.18.1
- Poprawka: opisy opcji w konfiguracji dodatku (tłumaczenia PL/EN) znów się wczytują – błąd składni YAML z 1.16.0 sprawiał, że HA pokazywał techniczne nazwy opcji bez opisów. Budowanie dodatku sprawdza teraz poprawność plików YAML.

## 1.18.0
- Gotowanie na iPadzie: produkt krojony na kilka sposobów to zadanie z podzadaniami (np. cebula – drobna kostka / piórka / kostka 1 cm, każde z własnym polem; rodzic odhacza się sam albo odhacza wszystkie naraz). Duże pola 44 pkt, cały wiersz do stuknięcia, odhaczone wyszarzone na końcu listy. Przyklejony pasek postępu, przełącznik „Nie wygaszaj ekranu” (iPadOS 16.4+) i większy tekst w meal prepie, liście krojenia i zakładce Gotowanie.

## 1.17.1
- Meal prep: odhaczone zadania i produkty do krojenia przechodzą na dół listy (pod „✓ Odhaczone”), a karta krojenia w widoku dnia nie zwija się sama po odhaczeniu wszystkiego.
- Checkboxy w meal prepie są kwadratowe i w pełni wypełnione także w Safari na iPadzie.

## 1.20.0
- Zakładka Książki: przepisy każdej książki z etykietą stanu (W bibliotece / Do przejrzenia / Niezaimportowany / Odrzucony), filtry (szukaj, stan, książka) i zaznaczanie wielu przepisów z „Importuj zaznaczone” – AI czyta tylko fragmenty z wybranymi przepisami.
- Tani „Skan spisu przepisów” (tylko tytuły) przed importem; „Importuj całość” bez zmian.
- Do przejrzenia: filtry (szukaj, książka, posiłek, uwagi) oraz „Zatwierdź / Odrzuć zaznaczone”.
- Poprawka: przepisy z plików z polskimi literami w nazwie są poprawnie przypisane do swojej książki.
- Zmiany wyłącznie dopisują dane – biblioteka przepisów i produktów zostaje nietknięta.

## 1.16.0
- Lista zakupów dla innych dodatków (np. agregatorów zakupów): wewnętrzne API tylko do odczytu `http://4568a350-diet-planner:8099/api/v1/shopping` w sieci Supervisora (bieżący i przyszły tydzień, stabilny format v1) oraz zdarzenie HA `diet_planner_shopping_updated` po każdej zmianie listy. Opcjonalny token w konfiguracji (`shopping_api_token`). Reszta aplikacji nadal tylko przez panel HA.

## 1.15.1
- Przenoszenie posiłków między dniami: przy posiłku przycisk „⇄ Inny dzień” – zamień danie z tym samym posiłkiem w innym dniu albo skopiuj je tam. Porcje, sumy dnia, harmonogram gotowania i lista zakupów przeliczają się same; zmienione dni wypadają z meal prepu „na zapas”.

## 1.15.0
- Jak pokroić: przy każdym składniku widać rodzaj i rozmiar cięcia (np. kostka 1 cm, cienkie paski, starte na grubych oczkach) – na liście „Najpierw przygotuj składniki”, w zakładce Porcja, na górze zakładki Gotowanie („✂️ Jak pokroić”) i w widoku przepisu. Od razu odczytane z kroków przepisów; dokładny rozmiar dla wszystkich uzupełnia zadanie AI w Ustawieniach → Instrukcje, porcjowanie i meal prep. Plany przeliczają listę same po zmianie przepisów (dania i porcje bez zmian).

## 1.14.1
- Plany zapisane przed 1.14.0 dostają listę krojenia automatycznie przy starcie dodatku – bez zmiany dań, porcji i odhaczeń (nie trzeba klikać „Przelicz porcje”).

## 1.14.0
- Krojenie na początku gotowania: każda sesja meal prep (niedziela, środa) i każdy dzień gotowania zaczyna się od jednej listy składników do przygotowania z łącznymi ilościami ze wszystkich dań (np. cebula 600 g – 450 g w kostkę, 150 g w piórka), z odhaczaniem. Sposób krojenia w nowym polu przepisu „Przygotowanie składników” – uzupełnia je zadanie AI w Ustawieniach → Instrukcje, porcjowanie i meal prep (do tego czasu ogólna reguła). Obecne plany: Opcje planu → Przelicz porcje.

## 1.13.1
- Szybkie, czyste zatrzymanie dodatku (obsługa SIGTERM) – restart i aktualizacja nie czekają już 10 s na zabicie procesu.

## 1.13.0
- Encje dla widgetów na ekranie głównym HA: `sensor.diet_planner_dzisiaj` (posiłki na dziś z porcjami, krokami, „na świeżo”, rozmrażaniem i gotowaniem na zapas), `sensor.diet_planner_nastepny_posilek` i `sensor.diet_planner_lista_zakupow` (z podziałem na działy). Odświeżają się po każdej zmianie planu i co 5 minut. Podgląd danych: `api/ha`.

## 1.12.1
- Tłumaczenie: obcy tytuł zwrócony przez model bez zmian nie jest już liczony jako przetłumaczony. W Ustawieniach → AI jest lista takich tytułów i przycisk „Przetłumacz tytuły ponownie” (tytuły z 1.12.0 oznaczają się same).
- Mocniejsze polecenie tłumaczenia tytułów (z przykładami); nazwy własne potraw zostają.
- Nazwy produktów nie zmieniają się już same – propozycje polskich nazw do zatwierdzenia w zakładce Produkty („Zmień”, „Inna nazwa…”, „Zostaw”). Zapożyczenia (tortilla, passata, wrap, tofu…) nie są proponowane.

## 1.12.0
- Baza produktów i przepisów w SQLite (`library/diet.db`) – składniki powiązane z produktami; dane z plików JSON przenoszą się same przy pierwszym starcie (stare pliki zostają jako `*.json.migrated`).
- Nowa zakładka Przepisy → Produkty: wyszukiwarka, działy, karta produktu z listą przepisów, zmiana nazwy (przenosi się na przepisy), scalanie duplikatów i usuwanie nieużywanych.
- Szukanie przepisów po produktach („Mam w lodówce…”) i klikalne składniki w karcie przepisu.
- Tłumaczenie przepisów na polski (Ustawienia → AI) – tytuły i treść, bez nazw własnych; import zawsze po polsku.
- Poprawka: szacowany koszt w karcie „Instrukcje” znów się wyświetla.

## 1.11.1
- Panel „Dieta” widoczny dla wszystkich użytkowników HA, nie tylko administratorów (`panel_admin: false`, jak w wersji lokalnej).

## 1.11.0
- Czwarty dostawca AI: OpenAI (GPT) – klucz `openai_api_key`, modele np. `openai:gpt-6.2-sol`.
- Wyczerpany limit wydatków u dostawcy od razu przełącza na model zapasowy.

## 1.10.0
- Modele AI od trzech dostawców: Anthropic (Claude), Google (Gemini) i xAI (Grok).
- Wybór modelu i modelu zapasowego osobno dla każdej funkcji (Ustawienia → AI), przycisk „Test”.
- Zużycie AI z podziałem na dostawców.

## 1.9.0
- Instalacja i aktualizacje z repozytorium dodatków (bez kopiowania plików na serwer).
- Dane startowe to tylko szablony: profile „Osoba 1/2”, domyślne posiłki i podstawowe przepisy.
- Obraz bazowy `python:3.12-alpine` z Docker Hub (bez `build.yaml` i bez ghcr.io).

## 1.8.2
- Lista zakupów: „dokup +X”, gdy po zmianie planu trzeba więcej już kupionego produktu.
- Ilości bez „.0”.

## 1.8.1
- Limit czasu niedzielnej sesji meal prepu (1 h / 1,5 h / 2 h / 3 h).

## 1.8.0
- Zakładki „Dziś” i „Tydzień”, prostsza lista zadań meal prepu, przepisy jako lista.
