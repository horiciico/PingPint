# PingPint — project requirements

> The project description as the user provided it on 2026-12-04, in Romanian, unchanged below the line.
> Change it only when the user changes the requirements.

---

Pe scurt: platformă de quiz în timp real (gen Kahoot, dar al tău) pentru un eveniment real: gazda controlează rundele de pe un laptop, jucătorii răspund de pe telefoane, punctajul ține cont de viteză, clasamentul e live, iar totul merge cu 80 de telefoane pe Wi-Fi-ul prost al pub-ului.

## 🧑 Input uman obligatoriu

Organizezi un quiz real (pub quiz, seară de cămin, eveniment al unei organizații studențești, teambuilding la o firmă) cu minim 20 de jucători reali pe live, pe telefoanele lor. Interviu înainte cu gazda / organizatorul (cum face azi: hârtie, PowerPoint) și după cu 5 jucători (ce a mers prost). EVENT.md cu datele evenimentului, numărul de jucători, problemele apărute și cum le-ai rezolvat.

## Context real

Quiz-ul de la pub se face cu foi și un prezentator care numără punctele în pauză. Platformele existente costă pe lună, au limită de jucători și pică exact când sala e plină. Un quiz live e o problemă de inginerie deghizată în distracție.

## Cerințe funcționale (must)

- Editor de quiz: runde, întrebări (alegere multiplă, adevărat / fals, răspuns numeric cu toleranță, ordonare, imagine), timp per întrebare, puncte, import din CSV.
- Gazda: lobby cu cod și QR, pornește întrebările, vede câți au răspuns în timp real, poate sări / repeta / anula o întrebare, afișează răspunsul corect și clasamentul.
- Jucători: intră cu cod și nume (sau echipe), văd întrebarea și butoanele pe telefon, răspund o singură dată, văd dacă au nimerit și poziția lor.
- Punctaj: puncte de bază + bonus de viteză (formulă configurabilă), serii de răspunsuri corecte, întrebări cu valoare dublă; recalculare corectă dacă gazda anulează o întrebare.
- Clasament live (individual și pe echipe), ecran de proiecție cu animații sobre, rezultate finale exportabile.
- Reconectare: un jucător care pierde conexiunea își recuperează starea (întrebarea curenta, timpul rămas, punctele) fără să răstoarne nimic.
- Anti-abuz: un singur răspuns per dispozitiv per întrebare, răspunsurile după expirare respinse, limitare la nume ofensatoare (listă configurabilă).
- Istoric de evenimente și statistici per întrebare (cât de grea a fost); roluri: gazda, jucător, admin.

## Cerințe tehnice specifice

- Transport WebSocket cu fallback; test de încărcare documentat cu 100 de clienți simulați care răspund în aceeași secundă.
- Timpul e autoritar pe server: fiecare răspuns e marcat cu ora serverului la primire și comparat cu ora de pornire a întrebării; clientul afișează timpul rămas din offset-ul măsurat.
- Starea jocului e o mașină de stări pe server (lobby → întrebare → rezultate → clasament → final) cu tranziții validate; test pe fiecare tranziție invalidă.
- Ecranul gazdei și al jucătorilor sunt resilienți la refresh (starea se recuperează din server).

## 🌀 Twist: corectitudinea vitezei pe un Wi-Fi prost

Bonusul de viteză e corect doar dacă măsori corect: un jucător cu 2 secunde de latență nu trebuie să piardă bonusul din cauza rețelei. Implementezi compensarea latenței (măsori RTT per client periodic, ajustezi timpul de răspuns cu o fracțiune justificată, plafonezi compensarea ca să nu fie exploatabilă) și documentezi limitele. În același timp: două răspunsuri de la același jucător sosite la 50 ms distanță (dublu-tap) contează o dată; un răspuns sosit la 200 ms după expirare cu RTT de 300 ms e acceptat sau nu, după o regulă explicită; iar la 100 de răspunsuri în aceeași secundă serverul le procesează în ordinea primirii fără să piardă niciunul și fără să blocheze ecranul gazdei. Totul testat.

## Variabilele tale

- Evenimentul real, numărul de jucători și tipurile de întrebări folosite.
- Formula de punctaj și regula de compensare a latenței.
- Ce ai decis pentru răspunsurile de la limita expirării.

## ✅ Definition of Done

- Evenimentul real a avut loc pe live cu minim 20 de jucători (EVENT.md).
- Testul de încărcare cu 100 de răspunsuri simultane trece fără pierderi.
- Compensarea latenței are teste și limite documentate.
- Reconectarea recuperează starea corect (test); refresh-ul gazdei nu strică jocul.
- Anularea unei întrebări recalculează clasamentul corect (test).
