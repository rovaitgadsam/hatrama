# מדריך הקמה שלב אחר שלב (SETUP.md)

מדריך זה מפרט את הצעדים להקמת שירותי הענן (Firebase + Vercel) וחיבורם למערכת **התרמה נהריה**.

---

## שלב 1: יצירה והגדרת פרויקט Firebase

1. היכנס ל-[Firebase Console](https://console.firebase.google.com/).
2. לחץ על **Create a project** (או **Add project**), תן לו שם (למשל `hatrama-nahariya`) וצור את הפרויקט.
3. **הגדרת Authentication:**
   - בתפריט הצד בחר **Build -> Authentication -> Get started**.
   - תחת **Sign-in method**, הפעל את **Email/Password** ושמור.
   - עבור ללשונית **Users** והוסף משתמשים מורשים עבור מנהל הפעילות והצוות המארגן (אימייל + סיסמה).
4. **הגדרת Cloud Firestore:**
   - בתפריט הצד בחר **Build -> Firestore Database -> Create database**.
   - בחר מיקום שרת (למשל `europe-west1` או `eur3`), והתחל במצב **Production mode**.
   - עבור ללשונית **Rules**, הדבק את תוכן הקובץ [`firestore.rules`](./firestore.rules) ולחץ **Publish**.
   - (לחלופין, מהטרמינל לאחר התחברות ל-CLI: `firebase deploy --only firestore`).
5. **קבלת מפתחות אפליקציית Web:**
   - עבור ל-**Project Settings** (גלגל השיניים) -> **Your apps** -> לחץ על אייקון ה-Web (`</>`).
   - רשום אפליקציה בשם `hatrama-web` והעתק את ערכי `firebaseConfig`.

---

## שלב 2: הגדרת משתני סביבה מקומיים

1. צור קובץ `.env` בתיקיית הפרויקט על בסיס `.env.example`:
   ```bash
   cp .env.example .env
   ```
2. הזן את הערכים מ-`firebaseConfig`:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
3. הרץ מקומית לבדיקה:
   ```bash
   npm install
   npm run dev
   ```

---

## שלב 3: פריסה ב-Vercel

1. היכנס ל-[Vercel Dashboard](https://vercel.com/) וחבר את חשבון ה-GitHub שלך.
2. בחר **Add New -> Project** וייבא את המאגר `rovaitgadsam/hatrama`.
3. ודא את הגדרות הבנייה (Vite מזוהה אוטומטית):
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. תחת **Environment Variables**, הוסף את כל 6 המשתנים `VITE_FIREBASE_*` (עבור Production ו-Preview).
5. לחץ **Deploy**.
6. **חשוב:** לאחר קבלת כתובת האתר ב-Vercel (למשל `https://hatrama.vercel.app`), חזור ל-**Firebase Console -> Authentication -> Settings -> Authorized domains** והוסף את הדומיין של Vercel כדי שהאימות יעבוד כראוי.

---

## שלב 4: טעינת נתוני נהריה ובדיקה ראשונית

1. פתח את כתובת האתר ב-Vercel.
2. התחבר עם המשתמש שיצרת ב-Firebase Authentication.
3. במסך הראשי, לחץ על **"טען את 280 אזורי נהריה לענן"**.
4. ודא שמוצגים **280 אזורים** ב-**16 שכונות**.
5. פתח את המערכת במקביל במכשיר נוסף (או בדפדפן נוסף), בצע שיבוץ באזור אחד ובדוק שהוא מתעדכן מיידית גם במכשיר השני.
