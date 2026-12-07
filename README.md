# Czasomierz

Mała aplikacja przypięta do paska zadań, która liczy czas pracy nad projektami — osobno dla
każdej firmy i każdego projektu. Działa tak samo jak Podsumowywacz: Node.js bez żadnych
dodatkowych bibliotek, nic nie wychodzi do internetu, wszystko zostaje na tym komputerze.

## Instalacja (raz)

1. Dwuklik na **`Instaluj.bat`**. Instalator:
   - uruchamia Czasomierz w tle (bez czarnego okna),
   - dodaje go do autostartu, więc po każdym włączeniu komputera jest od razu gotowy,
   - tworzy skrót **Czasomierz** na pulpicie,
   - otwiera aplikację w przeglądarce.
2. Na górze strony kliknij **Zainstaluj** (albo ikonkę z plusem po prawej stronie paska
   adresu) i w okienku zaznacz **Przypnij do paska zadań**.

Od tej chwili Czasomierz ma własne okno z ikoną stopera na pasku zadań.

Gdyby okno pokazało „Czasomierz jeszcze nie wystartował” — kliknij skrót na pulpicie
albo `Czasomierz.vbs`. Autostart wyłącza **`Odinstaluj-autostart.bat`** (dane zostają).

## Codzienna obsługa

- **▶ przy projekcie** (po lewej stronie nazwy) — zaczyna liczyć jego czas. Jeśli liczył się
  inny projekt, zatrzymuje się sam, więc przeskok do innego zadania to jedno kliknięcie.
  Samo kliknięcie w pasek projektu niczego nie włącza — zaznacza projekt i otwiera dla niego
  na górze zegar „odejmij / dopisz” (opis niżej), także gdy licznik nie chodzi.
- **■ Przerwa** — zatrzymuje liczenie. W czasie przerwy na górze jest przycisk
  **▶ nazwa projektu**, który jednym kliknięciem wraca do ostatniego zadania.
- **± Czas…** (obok przycisku Przerwa) — zegar z aktualną godziną. Po lewej **odejmujesz**
  ostatnie minuty (np. odebrałaś telefon i nie zatrzymałaś licznika), po prawej
  **dopisujesz** ostatnie minuty (np. zapomniałaś włączyć licznik). Wpisujesz liczbę minut,
  a pod zegarem widać, od której do której godziny to będzie i ile czasu się zmieni;
  Enter albo przycisk zatwierdza. Czas liczy się zawsze wstecz od teraz, więc w raporcie
  zostają prawdziwe godziny (np. odjęcie 5 min dzieli sesję na 15:08–15:23 i dalej od 15:28).
  Zegar dotyczy projektu klikniętego na liście (zaznaczony przerywaną ramką); bez wyboru —
  projektu liczonego teraz albo ostatniego. Link **dokładne godziny / inny dzień…** pod
  zegarem pozwala dopisać czas od–do z dowolnego dnia. Zamyka go ✕, Esc albo ponowne
  kliknięcie w projekt. Starsze sesje poprawisz w raporcie (✎), także pole „Odjęte minuty”.
- **+ Nowy projekt** — wybierasz firmę (albo „+ nowa firma…”), wpisujesz nazwę
  i **Utwórz i zacznij liczyć**. Pozostałe projekty czekają na liście, nic się nie gubi.
- Chipy z nazwami firm u góry listy pokazują projekty tylko jednej firmy.
- **★ Wybrane** — kliknij ☆ przy projekcie, żeby dodać go do wybranych (gwiazdka zrobi się złota).
  Chip **★ Wybrane** pokazuje tylko te zadania, z różnych firm naraz, więc przeskakujesz między nimi
  jednym kliknięciem ▶. Nowy projekt założony w tym widoku od razu trafia do wybranych.
  W widoku **★ Wybrane** przycisk **☆ Dodaj istniejące projekty** pokazuje projekty wszystkich firm —
  kliknięcie dodaje projekt do wybranych. Czas dalej liczy się temu samemu projektowi w jego firmie.
  **Wyczyść wybrane** zdejmuje wszystkie gwiazdki naraz (z możliwością **Cofnij**) i od razu pokazuje
  listę, z której wybierasz nowe. Projekty, ich czas i firmy zostają bez zmian — projekt znika z listy
  firmy dopiero, gdy oznaczysz go jako skończony.
- Pod **⋯** przy projekcie: zmiana nazwy i **Projekt skończony** — projekt znika z listy, ale jego czas zostaje
  w raporcie. Zakończone projekty są na dole listy i można je przywrócić.
- Ołówek przy nazwie firmy zmienia jej nazwę.
- **Kolor firmy** — kliknij kolorowe kółko przed nazwą firmy i wybierz gotowy kolor albo
  dowolny inny w kółku z tęczą (np. kolor z logo firmy). Kolor można też wybrać od razu,
  zakładając nową firmę. Wszystkie projekty firmy, chipy i raport mają ten kolor.

Liczony jest prawdziwy czas z zegara komputera: zapisuje się godzina, o której
zaczynasz, i godzina, o której przerywasz. Przypadkowe kliknięcia krótsze niż 10 sekund
nie zostają w raporcie.

Na pasku zadań przy ikonie widać kropkę, kiedy licznik chodzi, a po najechaniu
myszą — ile czasu trwa bieżąca sesja i nad czym.

### Gdy komputer zaśnie albo się wyłączy

Jeśli licznik był włączony, a komputer został uśpiony lub wyłączony, po powrocie pojawi się
pytanie, co zrobić z tym czasem:

- **Odlicz przerwę i licz dalej** — czas wyłączenia nie jest liczony, licznik chodzi dalej,
- **Zakończ o …** — sesja kończy się w chwili wyłączenia,
- **Pracowałam cały czas** — czas zostaje policzony w całości.

## Raport

Raport otwiera się w panelu **po prawej stronie okna**, obok listy projektów:

- **ikonka słupków** na pasku projektu (zawsze w tym samym miejscu, przed ▶) — raport
  tego jednego projektu z listą wszystkich jego sesji,
- **Raport — wszystkie firmy** nad listą — czas z podziałem na firmy i projekty;
  kliknięcie w projekt rozwija jego sesje.

Okres do wyboru: dziś, ten tydzień, ten miesiąc, poprzedni miesiąc, ten rok, wszystko albo
wybrane dni. Czasy są z jednostkami i sekundami (`1h 32m 05s`, w pliku CSV zostaje `1:32` dla Excela) i przy trwającej sesji tykają razem z zegarem
na górze. Każdą sesję można poprawić (✎) albo usunąć: pośrodku widać czas sesji, po lewej
**Odejmij** skraca ją o wpisane minuty (od końca), po prawej **Dodaj** wydłuża; godziny od–do
i odjęte minuty są pod linkiem **dokładne godziny…**. Pod spodem jest **notatka** — co w tej sesji zostało zrobione; widać ją potem
pod sesją na liście i w pliku CSV (kolumna „Notatka”).
W raporcie projektu przycisk **Według notatek** zbiera sesje o tej samej notatce w jedną grupę
z sumą czasu (wielkość liter i spacje nie mają znaczenia); **Po kolei** wraca do zwykłej listy. Panel zamyka ✕, Esc albo ponowne
kliknięcie w ikonkę. Jeśli okno jest wąskie, Czasomierz próbuje je poszerzyć; gdy się nie
da, raport wysuwa się na całe okno.

**⤓ Pobierz do Excela** zapisuje wybrany okres jako plik CSV.

Niezależnie od tego raport **zapisuje się sam po każdej zmianie** w folderze `raporty`:

| Plik | Zawartość |
|---|---|
| `czas-pracy-sesje.csv` | każda sesja: data, dzień tygodnia, firma, projekt, od–do, czas |
| `czas-pracy-podsumowanie.csv` | suma dla każdego miesiąca, firmy i projektu |

Pliki otwierają się w Excelu z polskimi znakami. Czas jest w dwóch postaciach:
`2:35` i `2,58` (godziny dziesiętne — wygodne do mnożenia przez stawkę).
Jeśli plik jest akurat otwarty w Excelu, zaktualizuje się przy następnej zmianie.

## Gdzie są dane

- `dane/czas.json` — wszystkie firmy, projekty i sesje,
- `dane/kopie/` — kopia zapasowa z każdego dnia,
- `raporty/` — pliki CSV.

Dane i raporty nie trafiają do repozytorium.
