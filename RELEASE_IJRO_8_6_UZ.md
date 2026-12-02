# Ijro nazorati 8.6 — ALL FINANCE · KPI

Ishchi foydalanuvchilar, parol, rol, kompaniyalar, topshiriqlar, fayllar, Soliq sinxroni va Excel amallari saqlanadi. Sun’iy demo nusxasi produktsiyaga ko‘chirilmaydi. Savat qo‘shilmaydi.

- Och moviy-lavanda panel, rasmiy logotip va KPI yozuvi. Birinchi bo‘lim «Bugungi ishlar»; korxonalar va qolgan menyular saqlangan.
- Haftalik muddatlar Toshkent sanasi bilan hisoblanadi. Kechikkan ishlar oldinda. Kun, korxona, mas’ul, qaytarilgan yoki tasdiq kutayotgan holatlar bo‘yicha tanlash mumkin. Ish ro‘yxati bir sahifada 10 yozuv.
- Korxonalar ro‘yxatidan aynan o‘sha korxona topshiriqlari va tasdiq kutayotganlar ochiladi. Guruhli holat, nusxalash va bir necha korxonaga tayinlash saqlanadi.
- Grafiklar hisobotda kerak bo‘lganda yuklanadi; Soliq qisqa ma’lumoti alohida tugma bilan olinadi. Boshlang‘ich so‘rovlar parallel va bir paytdagi bir xil yuklashlar birlashtiriladi. Bu reliz barcha topshiriqlarni beruvchi eski, mos bootstrap javobini saqlaydi; to‘liq server sahifalashi bu relizda yo‘q.
- Soat ixtiyoriy. Yangi/tahrirlanayotgan topshiriqda «Har oy takrorlansin» tanlansa, «Bajarildi»ga o‘tganda bir xil korxona/xodimga keyingi oy uchun bittadan nusxa yaratiladi. Masalan, yanvarning 31-kuni fevralning oxirgi kuniga, keyin martning 31-kuniga moslanadi. Yangi nusxada eski xodim va direktor izohlari (soat belgisidan tashqari), fayllar va tasdiq ko‘chmaydi. Yangi nusxa avtomatik Telegram xabarini chiqarmaydi. «Har oy» eski yozuvlarda yoqilmaydi.
- Ko‘chirish tartibi: avval migrations/20261202-kpi-monthly.sql tranzaksiyasi, keyin aynan sinovdan o‘tgan Render versiyasi. Retsept: avvalgi commit qaytarilsa, zaruratda ijrodagi takrorlashni ham to‘xtatish uchun `ALTER TABLE public.tasks DISABLE TRIGGER ijro_kpi_spawn_repeat;` ni egasi nazoratida bajarish; ma’lumot va ustunlar o‘chirilmaydi.
