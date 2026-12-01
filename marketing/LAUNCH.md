# FlowDay: lista startowa dla stron SEO

Strony statyczne (22 strony w `/pl/` i `/en/`, sitemap, `llms.txt`) są gotowe na gałęzi `seo-marketing`. Poniżej kroki, które musisz wykonać Ty.

1. **Zmerguj PR do `main`.** Push na `main` automatycznie wdraża na flowday.day. Po wdrożeniu sprawdź:
   `curl -s https://flowday.day/pl/ | grep -c "<h1"` (powinno wyjść 1 lub więcej).
2. **Cloudflare Web Analytics.**
   - Dodaj witrynę flowday.day ręcznie, przez fragment JS (manual JS snippet).
   - NIE włączaj automatycznego wstrzykiwania (automatic injection), bo wstrzyknęłoby się też do aplikacji.
   - Skopiuj token do `marketing/site/site.json`, pole `cfBeaconToken`, i zrób commit.
3. **Google Search Console.**
   - Dodaj usługę typu Domena dla flowday.day i zweryfikuj ją rekordem TXT w DNS w Cloudflare.
   - Wyślij mapę witryny: `https://flowday.day/sitemap.xml`.
   - W Kontroli adresu URL użyj "Poproś o zindeksowanie" dla `/pl/` i `/en/`.
4. **Bing Webmaster Tools** (opcjonalnie, za darmo): zaimportuj witrynę z Search Console. To zasila też wyszukiwanie ChatGPT.
5. **Play Console.** Zaktualizuj opis sklepu na podstawie `marketing/play-listing.md`. Instalacje z poszczególnych stron zobaczysz w Statystyki → pozyskiwanie / UTM `referrer`.
6. **Zrzuty ekranu.** Strony nie mają jeszcze obrazków (odłożone). Wyślij zrzuty z Play albo wrzuć pliki WebP do `marketing/site/assets/screens/`.
7. **Kampania.** Zacznij od tygodnia 1 z `marketing/campaign.md`.
8. **Po 4-8 tygodniach** porównaj `marketing/keywords.md` z zapytaniami w Search Console i popraw treści.
9. **Znane zachowania (sprawdzone lokalnie):**
   - `/pl` bez ukośnika daje 307 na `/pl/`, a potem 200. Działa, ale Google lepiej widzi wersję z ukośnikiem (wszystkie linki i sitemap już go mają).
   - Nieznany adres, np. `/pl/does-not-exist/`, daje 307 na `/pl/does-not-exist`, a tam 404 z powłoki aplikacji (SPA), nie ze strony marketingowej. Nie jest to błąd SEO, ale nie ma osobnej strony 404 dla `/pl/`.
10. **Wariant "B"** (strona marketingowa pod `/`, aplikacja pod `/app`) to kolejny krok, gdy strony zaczną mieć ruch. Teraz `/` nadal jest aplikacją.

Uwaga: krok 9 w `sync-android.bat` (`cap sync`) wybiera teraz `node_modules\.bin\cap.cmd` (npm), potem `cap.exe` (bun, który nie tworzy `cap.cmd`), a dopiero na końcu `npx cap`. Skrypt obsługuje więc `cap.exe`. Po każdym ręcznym `cap sync` ponownie uruchom usuwanie (krok 10) albo cały skrypt — after any manual `cap sync`, re-run the deletion (step 10) or the whole script — a manual sync copies the marketing pages back (strony marketingowe wracają do APK).
