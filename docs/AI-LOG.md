# Jurnal folosire AI

Aici țin evidența prompturilor date unui asistent AI și a ce am făcut cu rezultatul. Format: o intrare per cerere.

## 2026-12-08 · Stil vizual frontend și ecran de start
Unealta: Claude Code (prompt liber).
Ce am cerut (pe scurt): să extragă stilul de pe linear.app (întunecat, minimalist, modern), valabil și pentru tema luminoasă, cu bara de navigare în stânga, ascunsă și deschisă cu un buton, apoi să propună 3 ecrane de start.
Ce am primit: tokenuri de design pentru tema întunecată și cea luminoasă (accent chihlimbar), meniul lateral ascuns și 3 variante de ecran de start (A: intră direct în joc, B: două uși, C: previzualizarea produsului), ca machete HTML.
Ce am făcut cu ea: am ales varianta B și am păstrat contrastul negru-portocaliu din tema întunecată; tema luminoasă mi s-a părut prea simplă și ștearsă, așa că am cerut mai multă culoare (crem cald, suprafețe cu nuanță de chihlimbar). Apoi am cerut aplicarea stilului în aplicație (meniu lateral, comutator de temă, pagina de start B, testele scrise înainte de cod) și am cerut un issue și un PR pe care să le revizuiesc înainte de merge.

## 2026-12-08 · Autentificare și protejarea paginilor (issue #6)
Unealta: Claude Code (întâi întrebări și plan, apoi implementare).
Ce am cerut (pe scurt): să citească issue-ul #6 și să-mi spună întrebările și problemele înainte de plan, apoi să implementeze conturile pentru gazde, cu email și parolă, jucătorii rămânând fără cont. Am hotărât: token în cookie HttpOnly (aveam o scăpare în issue și am cerut corectarea), sesiune de 48 de ore, parolă de minimum 8 caractere cu o majusculă și o cifră, email fără diferență între litere mari și mici, limită la încercările de login și un mesaj prietenos la eroarea 429.
Ce am primit: tabela de utilizatori și prima migrare, rutele de înregistrare, login, logout și profil, parole stocate ca hash, machete pentru paginile de login și creare cont, apoi formularele, paginile protejate pentru gazdă și admin și un meniu care se schimbă după cine e logat, toate cu teste.
Ce am făcut cu ea: am aprobat machetele și am cerut în plus un câmp de confirmare a parolei, ca să nu poți continua dacă parolele nu sunt identice (a fost pus pe pagina de creare cont). Login-ul special de admin l-am lăsat pentru mai târziu.

## 2026-12-08 · Hot reload în Docker
Unealta: Claude Code (prompt liber).
Ce am cerut (pe scurt): să modifice volumele Docker ca să am hot reload în dezvoltare.
Ce am primit: codul din web și server se reîncărca deja; problema era la pachetul comun (`packages/shared`), unde trebuia să reconstruiesc imaginile după fiecare modificare. Acum web-ul și serverul îi citesc direct sursa în dezvoltare, iar `vite.config.ts` și migrările sunt și ele montate.
Ce am făcut cu ea: am păstrat modificarea. Reconstruiesc imaginile doar când schimb dependențe, alte fișiere de configurare sau schema Prisma.

## 2026-12-09 · Deploy automat pe server cu Caddy (PR #10)
Unealta: Claude Code (întâi întrebări și plan, apoi implementare).
Ce am cerut (pe scurt): un workflow care redeployează la fiecare push pe master și o configurare Caddy, plus ce îi trebuie de la mine. Am răspuns: server Azure cu Ubuntu și IP static, domeniul pingpint.duckdns.org, deploy prin SSH, iar deploy-ul să ruleze doar dacă CI-ul a trecut. Secretele din GitHub le adaug eu.
Ce am primit: un Caddy în fața aplicației, cu HTTPS automat, care trimite `/api` la server și restul la site, un workflow care copiază codul pe server prin SSH și repornește Docker Compose, apoi verifică dacă site-ul răspunde, un ghid de configurare (`deploy/README.md`) și decizia D-026. A testat Caddyfile-ul, workflow-ul și rularea locală, inclusiv limita de login, dar nu deploy-ul real.
Ce am făcut cu ea: am aprobat planul. Urmează să deschid porturile 22, 80 și 443 în Azure, să creez `.env` pe server, cheia SSH și cele patru secrete, înainte de merge.

## 2026-12-10 · Confirmarea emailului la crearea contului (issue #12, PR #14)
Unealta: Claude Code (întâi întrebări și plan, apoi implementare).
Ce am cerut (pe scurt): ca un cont nou să primească un email de confirmare pe adresa folosită la înregistrare, trimis prin Gmail SMTP de pe o adresă @gmail creată de mine. Am hotărât: nu te poți loga până nu confirmi; confirmarea se face cu un link, nu cu un cod; tokenul se folosește o singură dată și expiră după 1 oră sau după ce e folosit; butonul de retrimitere merge o dată la 30 de secunde; emailul e în română și engleză; datele SMTP stau doar în fișierele `.env`; nodemailer pentru trimitere și Mailpit pentru dezvoltare și teste. Am cerut și propuneri pentru modificările din baza de date.
Ce am primit: coloana `emailVerifiedAt` și tabela `EmailToken`, care păstrează doar hash-ul tokenului, rutele de confirmare și de retrimitere, ecranele „Verifică-ți emailul” și „Confirmă emailul” plus alerta de pe login (întâi ca machete), Mailpit în Docker, teste unitare și în browser care citesc emailul real, decizia D-027 și contractul C-002.
Ce am făcut cu ea: am aprobat planul și machetele, apoi am cerut issue-ul și PR-ul. Ulterior am clarificat că un cont există doar după confirmarea emailului: dacă te înregistrezi din nou cu o adresă neconfirmată, înregistrarea veche e înlocuită, iar la login rămâne mesajul „confirmă-ți emailul”.

## 2026-12-10 · Resetarea parolei prin email (issue #13)
Unealta: Claude Code (întâi întrebări, apoi plan și implementare).
Ce am cerut (pe scurt): un issue pentru resetarea parolei, apoi implementarea lui pe o ramură separată, pornită din cea de confirmare a emailului, cu toate întrebările înainte de cod. Am hotărât: linkul e valabil 1 oră; după resetare se închid toate sesiunile deschise; înainte de trimitere se verifică în baza de date dacă există contul, iar dacă nu, primești un mesaj de eroare; o cerere pe minut per adresă; după schimbare primești un email de informare, în ambele limbi; linkul se verifică la deschidere și se consumă abia la salvarea parolei; după salvare apare „Parolă schimbată” cu buton de login; parola nouă nu poate fi identică cu cea veche.
Ce am primit: câmpul `purpose` pe `EmailToken` (ca un link de confirmare să nu poată fi folosit pentru resetare) și `passwordChangedAt` pe `User`, rutele pentru cererea linkului, verificarea lui și salvarea parolei, închiderea sesiunilor vechi, emailurile de resetare și de informare, linkul „Ai uitat parola?” pe login și ecranele „Resetează parola” și „Alege o parolă nouă” (întâi ca machete), teste unitare și în browser, decizia D-028 și contractul C-003.
Ce am făcut cu ea: am aprobat propunerile și machetele.

## 2026-12-14 · Română și engleză în frontend (issue #17, PR #18)
Unealta: Claude Code (întâi întrebări și plan, apoi implementare).
Ce am cerut (pe scurt): ca tot textul afișat în frontend să treacă printr-un format i18n, în română și engleză, cu un comutator de limbă în bara de sus, lângă butonul de temă. Am hotărât: se folosește limba browserului dacă e una dintre cele două, altfel româna; textele de eroare venite de la server trec și ele prin i18n; emailurile în limba aleasă rămân o funcționalitate separată; pe telefon se vede doar logoul, fără nume. La final am cerut o regulă în documentele pentru agenți, ca actualizarea i18n să facă parte din orice lucru pe frontend.
Ce am primit: fișierele de traduceri în `apps/web/src/i18n/`, coduri de eroare trimise de server și traduse în interfață, comutatorul `RO | EN` (întâi ca machetă), teste unitare și în browser, decizia D-029, contractul C-004, întrebarea deschisă Q-022 despre emailuri și regula despre i18n în `AGENTS.md`.
Ce am făcut cu ea: am aprobat planul și macheta comutatorului, apoi am cerut issue-ul și PR-ul.

## 2026-12-14 · Emailurile în limba aleasă în frontend (issue #19, PR #20)
Unealta: Claude Code (întâi plan, apoi implementare).
Ce am cerut (pe scurt): ca frontendul să trimită la backend limba pe care o folosește, ca emailul să fie trimis în acea limbă, pe o ramură separată pornită din master. La plan am corectat un punct: româna nu mai e limba implicită pentru emailuri, ci se folosește limba din frontend, care poate fi doar română sau engleză.
Ce am primit: câmpul `language`, obligatoriu în cele patru cereri care trimit email (înregistrare, retrimiterea confirmării, parolă uitată și salvarea parolei noi), emailuri într-o singură limbă în loc de ambele, teste unitare și în browser, contractul C-005 și deciziile D-027, D-028 și D-029 actualizate.
Ce am făcut cu ea: am corectat limba implicită din plan, apoi am cerut implementarea.

## 2026-12-14 · Editorul de quiz: baza de date și API-ul
Unealta: Claude Code (întâi întrebări și plan, apoi implementare).
Ce am cerut (pe scurt): să începem editorul de quiz în faze separate, prima fiind backend-ul: tabelele pentru quiz, întrebări și variante de răspuns, plus un API protejat în care fiecare gazdă își vede și modifică doar quiz-urile ei, cu validări și teste cu acoperire 100%. Am hotărât: quiz-ul are direct întrebări, fără runde; maximum 4 variante, cu un singur răspuns corect; fără imagini și fără import CSV deocamdată; quiz-ul se poate salva în orice stare, chiar gol, fără noțiunea de ciornă. Ramura `quiz` e pentru toată funcționalitatea.
Ce am primit: tabelele `Quiz`, `Question` și `AnswerOption` cu migrarea lor, cinci rute sub `/api/quizzes` (listare, creare, citire, salvare, ștergere), limite maxime pentru lungimi și valori, coduri de eroare cu text în română și engleză, teste, decizia D-030 și contractul C-006. Poarta de calitate și testele în browser au trecut.
Ce am făcut cu ea: am răspuns la întrebări și am corectat planul (am renunțat la regulile din specificație care blocau salvarea unui quiz incomplet), apoi am aprobat restul.

## 2026-12-15 · Editorul de quiz: panoul gazdei și editorul (frontend)
Unealta: Claude Code (întâi plan și machete, apoi implementare).
Ce am cerut (pe scurt): partea de frontend a editorului de quiz: un panou al gazdei cu lista quiz-urilor (creare, ștergere cu confirmare, buton „Începe live” doar ca loc rezervat) și un editor cu lista întrebărilor în stânga și întrebarea aleasă în dreapta (timp, puncte, 2 până la 4 răspunsuri cu unul corect, mutare sus/jos, avertizare la plecarea cu modificări nesalvate), cu teste Vitest cu acoperire 100%, apoi teste Playwright pentru tot parcursul: creez un quiz, adaug două întrebări, le mut, salvez, reîncarc, verific și șterg. Am hotărât: un quiz se salvează în orice stare, deci avertizările nu blochează salvarea; rămân adresele `/host` și `/host/quizzes/:id`, nu cele din cerere.
Ce am primit: două machete (panou și editor), pe care le-am aprobat, apoi cele două ecrane în română și engleză, teste unitare și un test în browser, cu capturi de ecran în tema luminoasă și întunecată, pe telefon și în română. Mai primesc: dialogul de confirmare, întrebarea la ieșirea din cont cu modificări nesalvate, decizia D-021 confirmată și tiparul candidat PATTERN-004.
Ce am făcut cu ea: am aprobat planul și machetele, apoi am cerut intrarea în jurnal.

## 2026-12-20 · Panoul de administrare: contul de admin și autentificarea (pașii 1 și 2)
Unealta: Claude Code (întâi întrebări și plan, apoi implementare).
Ce am cerut (pe scurt): un panou de administrare în care adminul gestionează utilizatorii și limbajul: vede toți utilizatorii și quiz-urile lor, șterge un quiz cu motiv trimis pe email, suspendă sau șterge conturi și ține o listă de cuvinte interzise, iar quiz-urile care le conțin așteaptă aprobarea lui. Am cerut împărțirea în pași mici, testabili. Pentru primii doi pași am hotărât: adminul inițial vine din `ADMIN_EMAIL` și `ADMIN_PASSWORD` din `.env`, se poate loga cu email sau nume de utilizator, nu își poate reseta parola prin email, ajunge direct pe `/admin`, iar o valoare greșită în `.env` doar se loghează, fără să oprească serverul. Ulterior, alți utilizatori vor putea fi promovați la admin din panou.
Ce am primit: crearea și actualizarea adminului la pornirea serverului, câmpul `username` cu migrarea lui și variabila opțională `ADMIN_USERNAME`, login cu email sau nume de utilizator, resetarea parolei refuzată pentru adminul din `.env`, redirecționarea adminului către `/admin`, teste, macheta și capturile ecranului de login actualizate, deciziile D-031 – D-034 și contractul C-007. Poarta de calitate și testele în browser au trecut.
Ce am făcut cu ea: am ajustat planul (nume de utilizator, fără resetare de parolă pentru adminul din `.env`, mai mulți admini), am aprobat planul și textele noi de pe ecranul de login, apoi am cerut commit după pași și intrarea în jurnal.

## 2026-12-20 · Panoul de administrare: lista utilizatorilor (pasul 3, issue #25)
Unealta: Claude Code (întâi macheta și planul, apoi implementare).
Ce am cerut (pe scurt): următorul pas din panoul de administrare: adminul să vadă toți utilizatorii din baza de date. Am cerut ca lista să fie paginată, cu 10 rezultate pe pagină și butoane „Înapoi” și „Înainte”, nu o listă lungă. Am cerut commit la final, apoi intrarea în jurnal și încă un commit.
Ce am primit: ruta `GET /api/admin/users`, doar pentru admini, cu 10 utilizatori pe pagină, cei mai noi primii, fără date despre parole; pagina `/admin` cu un tabel (nume, email, rol, starea emailului, data înscrierii, numărul de quiz-uri) și, pe telefon, câte un card pentru fiecare utilizator; butoanele de paginare, starea de încărcare și mesajul de eroare cu „Încearcă din nou”; textele în română și engleză; macheta DS-013 cu capturile de ecran; teste unitare și în browser (inclusiv trecerea la pagina următoare și înapoi), contractul C-008 și un tipar candidat pentru listele paginate.
Ce am făcut cu ea: am aprobat macheta și planul, cu schimbarea că lista să fie paginată, apoi am cerut commit-urile și intrarea în jurnal.

## 2026-12-20 · Panoul de administrare: promovare și retrogradare (pasul 4, issue #26)
Unealta: Claude Code (întâi întrebări, plan și macheta, apoi implementare).
Ce am cerut (pe scurt): ca un admin să poată face un utilizator admin și un admin gazdă la loc, direct din lista de utilizatori. Am hotărât: poate fi promovat orice cont cu emailul confirmat, chiar dacă e dezactivat; înainte de fiecare schimbare apare o confirmare, iar butonul de confirmare rămâne roșu, ca să fiu sigur că ridic pe cineva la admin; utilizatorul nu primește email; adminul nu își poate schimba propriul rol, iar adminul din `.env` nu poate fi schimbat. Am cerut commit la final, apoi intrarea în jurnal și încă un commit.
Ce am primit: ruta `PUT /api/admin/users/:id/role`, cu verificările făcute de server (cont neconfirmat, propriul rol, adminul din `.env`, utilizator inexistent, rol greșit), schimbarea aplicată imediat și pentru sesiunile deja deschise; coloana „Acțiune” în lista de utilizatori, cu butonul „Fă admin” sau „Fă gazdă”, dialogul de confirmare și, la rândurile fără buton, motivul („Tu ești”, „Setat în setările serverului”, „Email neconfirmat”); textele în română și engleză, macheta actualizată cu capturile de ecran, teste unitare și în browser, contractul C-009.
Ce am făcut cu ea: am răspuns la întrebările din plan, am aprobat macheta, apoi am cerut implementarea, commit-ul și intrarea în jurnal.

## 2026-12-21 · Panoul de administrare: quiz-urile unui utilizator, doar pentru citire (pasul 5, issue #27)
Unealta: Claude Code (întâi planul și două machete, apoi implementare).
Ce am cerut (pe scurt): ca adminul să poată deschide quiz-urile oricărui utilizator și să vadă întrebările și răspunsurile, fără nicio posibilitate de a le modifica. Am aprobat planul (lista paginată cu câte 10, numărul de quiz-uri din tabelul de utilizatori devine legătură, fără email și fără jurnal de acces), apoi cele două machete, și am cerut implementarea, commit-ul, intrarea în jurnal și încă un commit.
Ce am primit: rutele `GET /api/admin/users/:id/quizzes` și `GET /api/admin/quizzes/:id`, doar pentru admin, fără rute de modificare, iar rutele gazdei rămân limitate la creator; pagina „Quiz-urile unui utilizator” (DS-014) și pagina unui quiz cu întrebările, timpul, punctele și răspunsul corect marcat cu bifă și cuvântul „Corect” (DS-015); texte în română și engleză; teste unitare și în browser; contractul C-010 și capturile de ecran.
Ce am făcut cu ea: am răspuns la plan, am aprobat macheta, apoi am cerut implementarea și jurnalul.

## 2026-12-21 · Panoul de administrare: ștergerea unui quiz cu motiv (pasul 6, issue #28)
Unealta: Claude Code (întâi întrebări și plan, apoi macheta, apoi implementare).
Ce am cerut (pe scurt): ca adminul să poată șterge definitiv un quiz, dând un motiv, iar gazda să primească un email cu motivul. Am hotărât: motivul este text liber, obligatoriu, de cel mult 255 de caractere; emailul este bilingv, întâi în română și apoi în engleză, pentru că nu știm limba gazdei. Am cerut ca regula să rămână cea veche: emailurile se trimit în limba din interfața celui care le cere, iar emailul bilingv este singura excepție, pentru ștergerea făcută de admin. Am aprobat macheta cu schimbarea că mesajul de după ștergere spune doar „Quiz șters.”, fără să afirme că gazda a fost anunțată, dar textul din dialog rămâne: gazda va primi un email cu motivul. Am cerut implementarea, commit-ul, intrarea în jurnal și încă un commit.
Ce am primit: ruta `DELETE /api/admin/quizzes/:id` cu motivul în cerere (quiz-ul, întrebările și răspunsurile dispar, motivul lipsă sau prea lung este refuzat), emailul bilingv către gazdă, trimis fără ca ștergerea să depindă de el, butonul „Șterge quiz-ul” pe pagina unui quiz, dialogul de confirmare cu caseta pentru motiv, contor și buton roșu, mesajul „Quiz șters.” pe lista gazdei, textele în română și engleză, teste unitare și în browser (inclusiv emailul în Mailpit), decizia D-035, contractul C-011 și capturile de ecran. Poarta de calitate (acoperire 100%) și testele în browser au trecut.
Ce am făcut cu ea: am răspuns la întrebările din plan, am confirmat decizia D-035, am aprobat macheta cu modificarea de mai sus, apoi am cerut implementarea și jurnalul.

## 2026-12-21 · Panoul de administrare: ștergerea unui cont cu motiv (pasul 7, issue #29)
Unealta: Claude Code (întâi întrebări și plan, apoi macheta, apoi implementare).
Ce am cerut (pe scurt): ca adminul să poată șterge un cont dintr-o singură acțiune, cu tot ce ține de el: quiz-urile, jetoanele de email și adresa de email, ca aceeași adresă să se poată înregistra din nou. Am hotărât: adminul poate șterge orice utilizator, inclusiv alt admin, dar nu pe sine și nu adminul din `.env`; utilizatorul primește un email bilingv, ca la ștergerea unui quiz; și, în plus față de plan, ștergerea cere un motiv obligatoriu, scris în email. Am aprobat planul, contractul C-012 și macheta, apoi am cerut implementarea, commit-ul, intrarea în jurnal și încă un commit.
Ce am primit: ruta `DELETE /api/admin/users/:id` cu motivul în cerere (contul, quiz-urile, întrebările, răspunsurile și jetoanele dispar; propriul cont și adminul din `.env` sunt refuzate), emailul bilingv către utilizator, trimis fără ca ștergerea să depindă de el, butonul „Șterge contul” lângă butonul de rol din lista de utilizatori, dialogul de confirmare cu motiv obligatoriu, mesajul „Cont șters.” după reîncărcarea listei, textele în română și engleză, teste unitare și în browser (inclusiv emailul în Mailpit), contractul C-012 și capturile de ecran. Poarta de calitate (acoperire 100%) și testele în browser au trecut.
Ce am făcut cu ea: am răspuns la întrebările din plan, am adăugat motivul obligatoriu, am aprobat macheta, apoi am cerut implementarea și jurnalul.
