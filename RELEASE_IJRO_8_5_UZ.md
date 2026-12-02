# Ijro nazorati 8.5: sinov va chiqarish tartibi

## Xodimning ish jarayoni

- **Bugungi ishlar** bo‘limida kechikkan, yetti kun ichida muddati keladigan va qaytarilgan topshiriqlar yig‘iladi. Direktor Soliq monitoringiga shu yerdan o‘tadi.
- Topshiriqlarni belgilang, yangi holatni tanlang va **Holatni qo‘llash** tugmasini bosing. Bitta amal ko‘pi bilan 100 ta topshiriqni oladi. Muvaffaqiyatli, avvaldan shu holatda bo‘lgan va o‘zgarmagan qatorlar natijada ajratiladi. Saqlanmagan qatorlar qayta ishlash uchun belgilangan holda qoladi.
- Direktorning ommaviy tasdiqi faqat oldin **Bajarildi** deb belgilangan topshiriqlarga qo‘llanadi. Ommaviy amal mijozga xabar yuborishni yoqmaydi; mavjud ichki xabarlar qoidasi saqlanadi.
- Nazorat jadvali va Hisobotlar haqiqiy Excel **.xlsx** faylini ochadi. STIR matn sifatida saqlanadi; eksport joriy filtrni oladi. Eski CSV va PDF/Print yo‘llari saqlangan.

## Ishga chiqarishdan oldin

1. Render’dagi ishlayotgan commitni va mavjud sozlamalarni qayd eting. Ishlayotgan baza hamda biriktirilgan fayllarning zaxira nusxasi mavjudligini tekshiring. HTML arxivni tiklanadigan to‘liq zaxira deb hisoblamang. Sinov uchun ishlab turgan baza yoki Telegram botidan foydalanmang.
2. Node 22–24 bilan sinov muhitida `npm ci`, `npm test`, `node --check server.js`ni bajaring. Alohida vaqtinchalik yozuvlarda ommaviy holat, saqlanmagan qatordan qayta urinish, Excel, arxiv va PDF ni tekshiring.
3. `/health` jarayonning ishlashini, yangi `/ready` esa bazaga ulanishni ko‘rsatadi. Baza javob bermasa `/ready` 503 qaytaradi. Render’ni `/ready`ga o‘tkazishdan oldin uni sinov bazasida tekshiring; bu endpoint Soliq manbasi yoki desktop yig‘uvchi ishlayotganini isbotlamaydi.
4. Login, parollar va rollar bo‘yicha amaldagi kirish qoidasi o‘zgartirilmagan. Ommaviy holat uchun yangi yozuv API’si ochilmagan.
5. `REMINDER_PERSISTENT_DEDUPE=true` xabarni bir qabul qiluvchi va muddat bo‘yicha qayta yubormaslik uchun mavjud Storage’da identifikator saqlaydi. Sinovda Storage imkoniyati va kalitlarning hayot siklini tekshirmasdan uni yoqmang. Mavjud jadval o‘zgarmaydi. Natijasi noma’lum yuborish avtomatik qaytarilmaydi. Bu opsiya Soliq uchun alohida Telegram jamlanmasini yaratmaydi.
6. Qo‘lda deploy qiling. Sog‘liq tekshiruvi va foydalanuvchi ko‘radigan sahifani tekshiring. Muammo chiqsa avvalgi commitga qayting; sinov yozuvlarini ishchi bazaga ko‘chirmang. Bu reliz Supabase sxemasini o‘zgartirishni talab qilmaydi.

## Sinovdan keyin alohida tasdiqlanadigan ishlar

- «Manbada yangilik yo‘q» va «yig‘uvchi ishlamadi» holatlarini ishonchli farqlash uchun Soliq Monitor yig‘uvchisidan oxirgi muvaffaqiyatli so‘rov vaqti yoki heartbeat kerak. Serverga oxirgi kelgan yozuvning vaqti buning o‘rnini bosmaydi. Manba qo‘llasa, qamrov uzilganda oxirgi muvaffaqiyatli nuqtadan qayta o‘qish kerak.
- Telegram’dagi 15 va 20-sana Soliq jamlanmasi alohida yig‘uvchi jadvali bilan tekshiriladi. Bevosita sinxron bu sanalar bilan cheklanmaydi. Takror jamlanma hisobga olinmasligi uchun yig‘uvchining amaldagi jadvali aniqlanmaguncha backendga ikkinchi yuboruvchi qo‘shilmaydi.
- Bank ijrosi va soliq hisobvarag‘ida qarzning yopilishi alohida hodisa. To‘liq qoplanganlik uchun majburiyat, to‘lovning aynan shu davrga bog‘langani va tasdiqlangan taqsimot dalili kerak. Aks holda bank to‘lovi ko‘rinadi, lekin qarz bo‘yicha avtomatik xulosa chiqarilmaydi.
