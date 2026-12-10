/** Privacy policy text (spec §9). Plain sections, rendered by /[locale]/privacy. */
export interface PrivacySection {
  h: string;
  p: string[];
}

export const PRIVACY_UPDATED = "2026-12-10";

export const PRIVACY: Record<"uz" | "ru" | "en", { intro: string; sections: PrivacySection[] }> = {
  uz: {
    intro:
      "{brand} — 9–11-sinf oʻquvchilari uchun notijorat loyiha. Foydalanuvchilarimizning aksariyati voyaga yetmaganlar, shuning uchun biz faqat imkoniyatlarni tanlash uchun zarur boʻlgan maʼlumotlarni yigʻamiz.",
    sections: [
      {
        h: "Qanday maʼlumotlarni olamiz",
        p: [
          "Telegram orqali kirishda: Telegram ID, ism va username (agar boʻlsa). Telefon raqamingizni Telegram bizga bermaydi.",
          "Profilda oʻzingiz koʻrsatgan maʼlumotlar: sinf, hudud, qiziqishlar, maqsadlar, davlatlar, byudjet, ingliz tili darajasi, interfeys tili va bildirishnoma sozlamalari.",
          "Saqlangan imkoniyatlar, arizalar holati, natijalar va eslatmalar; portfolio yutuqlari va siz yuklagan tasdiqlovchi fayllar.",
          "Siz yuborgan takliflar (nomi, havola, izoh).",
        ],
      },
      {
        h: "Nimalarni soʻramaymiz",
        p: ["Pasport maʼlumotlari, telefon raqami, uy manzili, tugʻilgan sana va boshqa ortiqcha shaxsiy maʼlumotlarni soʻramaymiz va saqlamaymiz."],
      },
      {
        h: "Nima uchun foydalanamiz",
        p: [
          "Sizga mos imkoniyatlarni tanlash, muddatlar haqida eslatish (Telegram-bot orqali, faqat siz yoqqan boʻlsangiz), arizalar trekeri va portfolio ishlashi uchun.",
          "Maʼlumotlaringizni sotmaymiz, reklama uchun ishlatmaymiz va uchinchi shaxslarga bermaymiz.",
        ],
      },
      {
        h: "Qayerda saqlanadi",
        p: [
          "Maʼlumotlar bazasi va fayllar Supabase’da (himoyalangan bulutli maʼlumotlar bazasi), sayt Vercel’da joylashgan. Yuklangan fayllar yopiq omborda saqlanadi va faqat sizga qisqa muddatli havola orqali ochiladi.",
          "Telegram orqali yuboriladigan xabarlar Telegram qoidalariga boʻysunadi.",
        ],
      },
      {
        h: "Maʼlumotlarni oʻchirish",
        p: [
          "Profil sahifasida «Akkauntni oʻchirish» tugmasi bilan profilingiz, arizalaringiz, portfolio va barcha yuklangan fayllar darhol va butunlay oʻchiriladi.",
          "Siz yuborgan takliflar (faqat dastur nomi va havolasi) muallifsiz holda qoladi.",
        ],
      },
      {
        h: "Ota-onalar uchun",
        p: ["Agar farzandingiz haqidagi maʼlumotlar boʻyicha savolingiz boʻlsa yoki ularni oʻchirmoqchi boʻlsangiz, Telegram-bot orqali biz bilan bogʻlaning."],
      },
    ],
  },
  ru: {
    intro:
      "{brand} — некоммерческий проект для учеников 9–11 классов. Большинство наших пользователей несовершеннолетние, поэтому мы собираем только то, что нужно для подбора возможностей.",
    sections: [
      {
        h: "Какие данные мы получаем",
        p: [
          "При входе через Telegram: Telegram ID, имя и username (если есть). Номер телефона Telegram нам не передаёт.",
          "Данные профиля, которые вы указываете сами: класс, регион, интересы, цели, страны, бюджет, уровень английского, язык интерфейса и настройки уведомлений.",
          "Сохранённые возможности, статусы заявок, результаты и заметки; достижения в портфолио и загруженные вами подтверждающие файлы.",
          "Отправленные вами предложения (название, ссылка, комментарий).",
        ],
      },
      {
        h: "Что мы не запрашиваем",
        p: ["Паспортные данные, номер телефона, домашний адрес, дату рождения и другие лишние персональные данные мы не запрашиваем и не храним."],
      },
      {
        h: "Зачем мы их используем",
        p: [
          "Чтобы подбирать подходящие возможности, напоминать о дедлайнах (через Telegram-бота и только если вы это включили), вести трекер заявок и портфолио.",
          "Мы не продаём данные, не используем их для рекламы и не передаём третьим лицам.",
        ],
      },
      {
        h: "Где хранятся данные",
        p: [
          "База данных и файлы — в Supabase (защищённая облачная база данных), сайт размещён на Vercel. Загруженные файлы лежат в закрытом хранилище и открываются только вам по временной ссылке.",
          "Сообщения в Telegram подчиняются правилам Telegram.",
        ],
      },
      {
        h: "Удаление данных",
        p: [
          "Кнопка «Удалить всё» на странице профиля сразу и безвозвратно удаляет профиль, заявки, портфолио и все загруженные файлы.",
          "Отправленные вами предложения (только название программы и ссылка) остаются без указания автора.",
        ],
      },
      {
        h: "Для родителей",
        p: ["Если у вас есть вопросы о данных вашего ребёнка или вы хотите их удалить, напишите нам через Telegram-бота."],
      },
    ],
  },
  en: {
    intro:
      "{brand} is a non-profit project for grade 9–11 students. Most of our users are minors, so we only collect what we need to suggest opportunities.",
    sections: [
      {
        h: "What we receive",
        p: [
          "When you log in with Telegram: your Telegram ID, name and username (if you have one). Telegram does not share your phone number with us.",
          "Profile data you enter yourself: grade, region, interests, goals, countries, budget, English level, interface language and notification settings.",
          "Saved opportunities, application statuses, results and notes; portfolio achievements and the proof files you upload.",
          "Suggestions you send us (name, link, comment).",
        ],
      },
      {
        h: "What we never ask for",
        p: ["We do not ask for or store passport data, phone numbers, home addresses, dates of birth or any other personal data we do not need."],
      },
      {
        h: "Why we use it",
        p: [
          "To suggest suitable opportunities, remind you about deadlines (through the Telegram bot, only if you turn it on), and run the application tracker and portfolio.",
          "We do not sell your data, use it for advertising or share it with third parties.",
        ],
      },
      {
        h: "Where it is stored",
        p: [
          "The database and files are stored with Supabase (a secured cloud database) and the site is hosted on Vercel. Uploaded files live in private storage and open only for you through a short-lived link.",
          "Messages sent through Telegram are subject to Telegram's terms.",
        ],
      },
      {
        h: "Deleting your data",
        p: [
          "The “Delete everything” button on the profile page immediately and permanently deletes your profile, applications, portfolio and all uploaded files.",
          "Suggestions you sent (only the programme name and link) remain without an author.",
        ],
      },
      {
        h: "For parents",
        p: ["If you have questions about your child's data or want it deleted, contact us through the Telegram bot."],
      },
    ],
  },
};
