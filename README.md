# Serviso knygelė

Automobilio serviso istorija, priminimai, techniniai duomenys ir pastabos. Veikia telefone kaip programėlė be interneto.

## Įsidiegimas klientui
- **iPhone:** atidarykite svetainės adresą Safari → Bendrinti → „Į pradžios ekraną“.
- **Android:** atidarykite adresą Chrome → ⋮ → „Įdiegti programėlę“.

## Privatumas
Visi įrašai saugomi tik kliento telefone (naršyklės saugykloje). Serveris duomenų negauna.
Naršyklės duomenų išvalymas ištrina įrašus, todėl programoje yra „Atsarginė kopija“ ir „Atkurti iš kopijos“.

## Ribos
- Dokumentų nuotraukas skaito pats telefonas (atvira biblioteka Tesseract, kalbos duomenys ir kodas yra aplanke `ocr/`). Tai nemokama ir nesiunčia nuotraukų niekur, bet mažiau tikslu nei skaitymas Claude: visada patikrinkite laukus.
- Duomenų pildymas pagal modelį be rakto atidaro paiešką internete.

## Išmanusis režimas (nebūtinas)
Programos apačioje „Išmanusis režimas (AI raktas)“ galima įvesti savo raktą:
- **Google Gemini** (nemokamas raktas iš aistudio.google.com): tiksliau skaito dokumentus ir pats užpildo skysčių duomenis iš modelio žinių. Nemokamame plane Google gali naudoti siunčiamus duomenis, o internete Gemini neieško, todėl duomenis reikia patikrinti.
- **Claude** (mokamas raktas iš console.anthropic.com): skaito dokumentus ir ieško duomenų internete su šaltiniais.
Raktas saugomas tik tame įrenginyje.
- Techniniai duomenys iš interneto gali būti netikslūs. Prieš keičiant alyvą ar skysčius reikia patikrinti savininko vadove.
