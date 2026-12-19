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

## Pagalba programoje
Mygtukas „❓ Pagalba“ paaiškina, kaip įsidiegti programėlę telefone ir kaip gauti AI raktą.

## AI raktas (nebūtinas)
Programos apačioje „Išmanusis režimas (AI raktas)“:
- **Google Gemini** (nemokamas raktas iš aistudio.google.com/apikey): tiksliau skaito dokumentus ir atsiranda mygtukas „Užpildyti pagal modelį“. Nemokamame plane Google gali naudoti siunčiamus duomenis, o internete Gemini neieško, todėl duomenis reikia patikrinti.
- **Claude** (mokamas raktas iš console.anthropic.com): tiksliau skaito dokumentus ir ieško duomenų internete su šaltiniais.
Be rakto viskas veikia kaip anksčiau: dokumentus skaito pats telefonas, mygtuko „Užpildyti pagal modelį“ nėra. Raktas saugomas tik tame įrenginyje.
