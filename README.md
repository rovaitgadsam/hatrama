# התרמה נהריה — מערכת ניהול ושיבוץ קבוצות תלמידים

מערכת ענן בזמן אמת לניהול מבצע ההתרמה העירוני של תלמידי בתי הספר בנהריה: חלוקת העיר ל-280 אזורי פעילות ב-16 שכונות, יצירת קבוצות תלמידים תוך כדי השיבוץ (מודל A), מניעת שיבוץ כפול או דריסת נתונים, ומעקב מרכזי בזמן אמת מכל מכשיר (מחשב, טאבלט וטלפון).

## טכנולוגיות

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons
- **Backend & Cloud:** Firebase Authentication (Email/Password), Cloud Firestore (Real-time `onSnapshot` + Transactions), Firestore Security Rules
- **ייבוא / ייצוא:** SheetJS (`xlsx`) לייצוא/ייבוא Excel ו-CSV (כולל UTF-8 BOM לעברית)
- **פריסה:** Vercel

## מבנה הפרויקט

```text
hatrama/
├── data/
│   ├── רחובות_נהריה.xlsx        # קובץ הנתונים המקורי (280 אזורי פעילות, 21,603 בתי אב)
│   └── nahariya_zones.json      # נתונים מנותחים ומאומתים לטעינה לענן
├── src/
│   ├── components/
│   │   ├── LoginScreen.tsx          # מסך התחברות מאובטח
│   │   ├── HomeScreen.tsx           # מסך ראשי, מדדים, התקדמות שכונתית וטעינת נתונים
│   │   ├── AssignScreen.tsx         # מסך שיבוץ מהיר לפי שכונות ורחובות
│   │   ├── DashboardScreen.tsx      # לוח בקרה מרכזי, סינון, ייצוא והדפסה
│   │   ├── GroupsAndAuditScreen.tsx # ניהול קבוצות והיסטוריית שינויים
│   │   ├── GroupFormModal.tsx       # טופס יצירה/עריכה של קבוצת תלמידים
│   │   ├── ConfirmModal.tsx         # אישור מפורש להחלפה או ביטול שיבוץ
│   │   └── ToastContainer.tsx       # הודעות הצלחה ושגיאה
│   ├── data/
│   │   └── nahariya_zones.json
│   ├── lib/
│   │   └── firebase.ts              # אתחול Firebase Client SDK ממשתני סביבה
│   ├── services/
│   │   └── firestoreService.ts      # שאילתות בזמן אמת וטרנזקציות אטומיות
│   ├── types/
│   │   └── index.ts                 # טיפוסי TypeScript
│   └── utils/
│       └── exportUtils.ts           # ייצוא Excel/CSV וייבוא קבצים
├── firestore.rules                  # כללי אבטחה ל-Firestore
├── firestore.indexes.json           # אינדקסים נדרשים
├── firebase.json                    # תצורת Firebase
├── .env.example                     # תבנית משתני סביבה
├── SETUP.md                         # מדריך הקמה שלב אחר שלב
└── README.md
```

## התקנה מקומית

```bash
git clone https://github.com/rovaitgadsam/hatrama.git
cd hatrama
npm install
cp .env.example .env
# מלא את משתני VITE_FIREBASE_* בקובץ .env
npm run dev
```

## משתני סביבה

| משתנה | תיאור |
|---|---|
| `VITE_FIREBASE_API_KEY` | מפתח Web API של פרויקט Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | דומיין האימות (`<project-id>.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | מזהה פרויקט Firebase |
| `VITE_FIREBASE_STORAGE_BUCKET` | דלי האחסון (`<project-id>.firebasestorage.app`) |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | מזהה שולח הודעות |
| `VITE_FIREBASE_APP_ID` | מזהה אפליקציית ה-Web |

> **אבטחה:** אין לשמור קובץ `.env` במאגר Git (מוגדר ב-`.gitignore`). אין להשתמש ב-Firebase Admin SDK בדפדפן.

## ניהול, גיבוי וייצוא נתונים

- **טעינה ראשונית לענן:** לאחר התחברות ראשונה, אם טרם נטענו אזורים, מופיע במסך הראשי כפתור **"טען את 280 אזורי נהריה לענן"**.
- **ייבוא קבצים:** ניתן לייבא קובץ Excel (`.xlsx`) או CSV מתוך המסך הראשי או לוח הבקרה.
- **ייצוא וגיבוי:** בלוח הבקרה המרכזי ניתן לייצא בכל רגע את מצב השיבוץ המלא לקובץ **Excel (.xlsx)** או **CSV**, וכן להדפיס דוח מסודר (`הדפס דוח`).
- **גיבוי בענן:** מומלץ להפעיל גיבוי תקופתי ב-Firestore דרך Google Cloud Console או `gcloud firestore export`.

## פתרון תקלות נפוצות

1. **המערכת מציגה "נדרשת הגדרת Firebase" במסך ההתחברות:**
   ודא שכל 6 משתני `VITE_FIREBASE_*` מוגדרים בקובץ `.env` (בפיתוח מקומי) או בהגדרות Environment Variables ב-Vercel (בפרודקשן), ולאחר מכן בצע Redeploy.
2. **שגיאת הרשאות (`Missing or insufficient permissions`):**
   ודא שהמשתמש מחובר דרך Firebase Authentication ושכללי האבטחה מתוך `firestore.rules` נפרסו ל-Firestore.
3. **התראה על עדכון מקבילי:**
   המערכת משתמשת בנעילה אופטימית (`version`) ובטרנזקציות. אם שני רכזים ערכו את אותו אזור בו-זמנית, המערכת תחסום דריסה ותעדכן את המסך בנתונים העדכניים.
