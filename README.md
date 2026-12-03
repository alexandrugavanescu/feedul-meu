# Feedul Meu

Aplicație iOS personală care deschide Instagram (site-ul instagram.com) fără partea care te ține în scroll:

- **doar oameni pe care îi urmărești**: feedul Following, în ordine cronologică
- **fără Reels**: tab-ul, paginile și clipurile din feed sunt blocate
- **fără Explore**: căutarea merge, grila cu recomandări nu
- **fără reclame și sugestii**
- **fără autoplay** la clipuri
- **Stories** se pot opri din setări
- **mod „doar mesaje”**: se deschid doar DM-urile
- **limită de 30 de minute pe zi**, plus o singură prelungire de 5 minute. Nu se poate opri din aplicație. După limită rămân deschise doar mesajele, iar timpul petrecut în mesaje nu se socotește.
- **20 de secunde de așteptare** ca să oprești o protecție. Ca s-o pornești, merge instant.

Setările se deschid din butonul rotund din dreapta ecranului. Butonul se poate trage în sus sau în jos.

> Aplicația doar afișează instagram.com într-un browser și ascunde unele părți ale paginii. Nu folosește API-uri neoficiale și nu-ți vede parola: te loghezi direct pe pagina Instagram.

---

## Instalare pe iPhone, de pe Windows (o singură dată, cam o oră)

### 1. Pe calculator

1. Instalează **iTunes** și **iCloud** luate direct de pe site-ul Apple. Variantele din Microsoft Store nu merg cu AltServer.
2. Descarcă **AltServer pentru Windows** de pe [altstore.io](https://altstore.io), dezarhivează-l și rulează `Setup.exe`.
3. Pornește AltServer ca administrator (caută-l în Start, clic dreapta → *Run as administrator*). Apare o iconiță în bara de jos, lângă ceas.

### 2. Leagă telefonul

4. Conectează iPhone-ul cu cablul, deblochează-l și apasă *Trust* dacă te întreabă.
5. În iTunes, la telefonul tău, bifează sincronizarea prin Wi-Fi (*Sync with this iPhone over Wi-Fi*). Așa AltStore poate reîmprospăta aplicația fără cablu.
6. Clic pe iconița AltServer → **Install AltStore** → alege iPhone-ul. Scrie Apple ID-ul și parola. AltServer le folosește doar ca să vorbească cu Apple. Dacă vrei, poți folosi un Apple ID separat.

### 3. Pe iPhone

7. **Settings → General → VPN & Device Management**: apasă pe Apple ID-ul tău și alege **Trust**.
8. **Settings → Privacy & Security → Developer Mode**: pornește-l. Telefonul repornește.
9. Deschide în Safari linkul de mai jos și descarcă fișierul:
   **https://github.com/alexandrugavanescu/feedul-meu/releases/latest/download/FeedulMeu.ipa**
10. Deschide **AltStore → My Apps → +** și alege `FeedulMeu.ipa` din Downloads.
11. Deschide **Feedul Meu** și loghează-te în Instagram. Gata.

Dacă vrei să nu mai fii tentat de aplicația originală, poți șterge Instagram de pe telefon.

---

## Cele 7 zile

Cu un Apple ID gratuit, Apple semnează aplicațiile instalate așa doar pentru 7 zile. AltStore le reînnoiește singur, în fundal, cât timp:

- AltServer rulează pe calculator, și
- telefonul e pe același Wi-Fi cu calculatorul.

Dacă a trecut prea mult și aplicația nu se mai deschide: pornește AltServer, intră în **AltStore → My Apps** și apasă **Refresh All**.

## Versiuni noi

La fiecare schimbare urcată pe GitHub, aplicația se construiește automat. Rezultatul apare în pagina **Releases** a repo-ului. Ca să actualizezi, descarci din nou `FeedulMeu.ipa` de la linkul de mai sus și îl instalezi din AltStore, exact ca prima dată. Logarea și setările rămân.

---

## Cum e făcută

| Fișier | Ce face |
|---|---|
| `Resources/filter.js` | Scriptul care rulează pe instagram.com: blochează paginile Reels/Explore/Stories, ascunde reclamele și sugestiile, ține feedul pe Following |
| `Sources/WebController.swift` | Browserul (WKWebView), fără autoplay; linkurile externe se deschid în Safari |
| `Sources/UsageTracker.swift` | Limita de 30 + 5 minute pe zi |
| `Sources/SettingsView.swift` | Setările, cu așteptarea de 20 de secunde |
| `Sources/LimitReachedView.swift` | Ecranul „Gata pe azi” |
| `tests/filter.test.js` | Teste pentru script, pe o pagină imitată |
| `.github/workflows/build.yml` | Construiește `.ipa` pe un Mac de la GitHub și îl publică în Releases |

Testele se rulează local cu `cd tests && npm install && npm test`.

## Limitări cunoscute

- Instagram își schimbă des site-ul. Dacă scapă ceva (o reclamă, un reel), regulile din `filter.js` trebuie ajustate.
- Etichetele de reclame și sugestii sunt căutate în engleză și română. Dacă Instagram e în altă limbă, unele pot scăpa.
- Limita zilnică se bazează pe ceasul telefonului și se resetează și dacă reinstalezi aplicația.
- Cu un Apple ID gratuit poți avea cel mult 3 aplicații instalate prin AltStore, iar AltStore e una dintre ele.
