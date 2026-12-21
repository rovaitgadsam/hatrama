import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  ClipboardList,
  Home,
  LayoutDashboard,
  LogOut,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AssignScreen } from './components/AssignScreen';
import { DashboardScreen } from './components/DashboardScreen';
import { GroupsAndAuditScreen } from './components/GroupsAndAuditScreen';
import { HomeScreen } from './components/HomeScreen';
import { LoginScreen } from './components/LoginScreen';
import { ToastContainer } from './components/ToastContainer';
import { auth, isFirebaseConfigured } from './lib/firebase';
import {
  importZonesFromDataset,
  seedInitialZones,
  subscribeAuditLogs,
  subscribeGroups,
  subscribeZones,
} from './services/firestoreService';
import type {
  AppTab,
  AuditLog,
  StudentGroup,
  ToastMessage,
  Zone,
} from './types';
import { parseExcelOrCsvFile } from './utils/exportUtils';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [initialNeighborhood, setInitialNeighborhood] = useState<string | undefined>(
    undefined
  );

  const [zones, setZones] = useState<Zone[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, text }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const onOn = () => setIsOnline(true);
    const onOff = () => setIsOnline(false);
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);
    return () => {
      window.removeEventListener('online', onOn);
      window.removeEventListener('offline', onOff);
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) {
      setZones([]);
      setGroups([]);
      setAuditLogs([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    const unsubZones = subscribeZones(
      (items) => {
        setZones(items);
        setDataLoading(false);
      },
      (err) => {
        setDataLoading(false);
        notify('error', `שגיאה בטעינת אזורים: ${err.message}`);
      }
    );

    const unsubGroups = subscribeGroups(
      (items) => setGroups(items),
      (err) => notify('error', `שגיאה בטעינת קבוצות: ${err.message}`)
    );

    const unsubAudit = subscribeAuditLogs(
      (items) => setAuditLogs(items),
      (err) => notify('error', `שגיאה בטעינת היסטוריה: ${err.message}`)
    );

    return () => {
      unsubZones();
      unsubGroups();
      unsubAudit();
    };
  }, [user, notify]);

  const handleSeedZones = async () => {
    if (!user?.email) return;
    setSeeding(true);
    try {
      const count = await seedInitialZones(user.email);
      notify('success', `נטענו בהצלחה ${count} אזורי פעילות לענן!`);
    } catch (err: unknown) {
      notify('error', (err as Error)?.message || 'שגיאה בטעינת האזורים.');
    } finally {
      setSeeding(false);
    }
  };

  const handleImportFile = async (file: File) => {
    if (!user?.email) return;
    setSeeding(true);
    try {
      const rows = await parseExcelOrCsvFile(file);
      const count = await importZonesFromDataset(rows, user.email);
      notify('success', `יובאו בהצלחה ${count} אזורים מתוך "${file.name}".`);
    } catch (err: unknown) {
      notify('error', (err as Error)?.message || 'שגיאה בייבוא הקובץ.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-4 border-blue-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600">טוען מערכת...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const userEmail = user.email || 'משתמש מורשה';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-2xs no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-900 text-white flex items-center justify-center font-extrabold text-sm">
                הנ
              </div>
              <div>
                <div className="font-extrabold text-slate-900 leading-none">
                  התרמה נהריה
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 hidden sm:block">
                  מערכת ניהול ושיבוץ קבוצות
                </div>
              </div>
            </div>

            {/* Desktop Nav */}
            <nav className="hidden md:flex items-center gap-1">
              <NavButton
                active={activeTab === 'home'}
                onClick={() => setActiveTab('home')}
                icon={<Home className="w-4 h-4" />}
                label="מסך ראשי"
              />
              <NavButton
                active={activeTab === 'assign'}
                onClick={() => setActiveTab('assign')}
                icon={<ClipboardList className="w-4 h-4" />}
                label="ניהול שיבוץ"
              />
              <NavButton
                active={activeTab === 'dashboard'}
                onClick={() => setActiveTab('dashboard')}
                icon={<LayoutDashboard className="w-4 h-4" />}
                label="לוח בקרה"
              />
              <NavButton
                active={activeTab === 'groups'}
                onClick={() => setActiveTab('groups')}
                icon={<Users className="w-4 h-4" />}
                label="קבוצות והיסטוריה"
              />
            </nav>

            <div className="flex items-center gap-2.5">
              <span
                className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  isOnline
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {isOnline ? (
                  <>
                    <Wifi className="w-3.5 h-3.5" />
                    מסונכרן לענן
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5" />
                    לא מקוון
                  </>
                )}
              </span>

              <span className="hidden lg:inline text-xs text-slate-600 font-medium">
                {userEmail}
              </span>

              <button
                type="button"
                onClick={handleSignOut}
                className="px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                יציאה
              </button>
            </div>
          </div>

          {/* Mobile Nav */}
          <div className="flex md:hidden items-center gap-1 pb-2 overflow-x-auto">
            <NavButton
              active={activeTab === 'home'}
              onClick={() => setActiveTab('home')}
              icon={<Home className="w-4 h-4" />}
              label="ראשי"
            />
            <NavButton
              active={activeTab === 'assign'}
              onClick={() => setActiveTab('assign')}
              icon={<ClipboardList className="w-4 h-4" />}
              label="שיבוץ"
            />
            <NavButton
              active={activeTab === 'dashboard'}
              onClick={() => setActiveTab('dashboard')}
              icon={<LayoutDashboard className="w-4 h-4" />}
              label="לוח בקרה"
            />
            <NavButton
              active={activeTab === 'groups'}
              onClick={() => setActiveTab('groups')}
              icon={<Users className="w-4 h-4" />}
              label="קבוצות"
            />
          </div>
        </div>
      </header>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-amber-600 text-white text-center py-2 px-4 text-xs font-bold no-print">
          אין חיבור לאינטרנט כרגע. שינויים שתבצע יישמרו עם חידוש החיבור.
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 print-full-width">
        {dataLoading ? (
          <div className="py-20 text-center space-y-2">
            <div className="w-8 h-8 border-4 border-blue-700 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600">
              טוען נתונים בזמן אמת מהענן...
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeScreen
                zones={zones}
                groups={groups}
                seeding={seeding}
                onSeedZones={handleSeedZones}
                onImportFile={handleImportFile}
                onNavigateAssign={(nb) => {
                  setInitialNeighborhood(nb);
                  setActiveTab('assign');
                }}
                onNavigateDashboard={() => setActiveTab('dashboard')}
              />
            )}

            {activeTab === 'assign' && (
              <AssignScreen
                zones={zones}
                groups={groups}
                userEmail={userEmail}
                initialNeighborhood={initialNeighborhood}
                onNotify={notify}
              />
            )}

            {activeTab === 'dashboard' && (
              <DashboardScreen
                zones={zones}
                groups={groups}
                userEmail={userEmail}
                onImportFile={handleImportFile}
                onNotify={notify}
              />
            )}

            {activeTab === 'groups' && (
              <GroupsAndAuditScreen
                groups={groups}
                zones={zones}
                auditLogs={auditLogs}
                userEmail={userEmail}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

interface NavButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}

const NavButton: React.FC<NavButtonProps> = ({
  active,
  onClick,
  icon,
  label,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
      active
        ? 'bg-blue-50 text-blue-800'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    {icon}
    {label}
  </button>
);

export default App;
