import React, { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { AlertTriangle, Lock, LogIn, Mail, ShieldCheck } from 'lucide-react';
import { auth, isFirebaseConfigured } from '../lib/firebase';

export const LoginScreen: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) {
      setError('חיבור Firebase אינו מוגדר בסביבה זו.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('כתובת האימייל או הסיסמה שגויים.');
      } else if (code === 'auth/too-many-requests') {
        setError('בוצעו ניסיונות התחברות רבים מדי. נסה שוב בעוד מספר דקות.');
      } else if (code === 'auth/network-request-failed') {
        setError('שגיאת רשת. בדוק את החיבור לאינטרנט ונסה שוב.');
      } else {
        setError('התחברות נכשלה. ודא שפרטי המשתמש תקינים.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-blue-900 text-white px-6 py-7 text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center mb-3">
            <ShieldCheck className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">התרמה נהריה</h1>
          <p className="text-blue-100 text-sm mt-1">
            מערכת ניהול ושיבוץ קבוצות תלמידים
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {!isFirebaseConfigured && (
            <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">נדרשת הגדרת Firebase</p>
                <p className="mt-1 text-xs leading-relaxed">
                  משתני הסביבה של Firebase (<code>VITE_FIREBASE_*</code>) טרם הוגדרו.
                  עיין בקובץ <code>SETUP.md</code> להשלמת החיבור לענן.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                אימייל מורשה
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="coordinator@school.org.il"
                  className="w-full pr-10 pl-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-left"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                סיסמה
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pr-10 pl-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-left"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !isFirebaseConfigured}
              className="w-full py-3 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'מתחבר למערכת...' : 'כניסה למערכת'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            הגישה מותרת לצוות המארגן ולמנהלי הפעילות בלבד.
          </p>
        </div>
      </div>
    </div>
  );
};
