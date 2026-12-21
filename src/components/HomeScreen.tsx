import React, { useMemo, useRef } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Database,
  LayoutDashboard,
  MapPin,
  Upload,
  Users,
} from 'lucide-react';
import type { StudentGroup, Zone } from '../types';

interface HomeScreenProps {
  zones: Zone[];
  groups: StudentGroup[];
  seeding: boolean;
  onSeedZones: () => Promise<void>;
  onImportFile: (file: File) => Promise<void>;
  onNavigateAssign: (neighborhood?: string) => void;
  onNavigateDashboard: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  zones,
  groups,
  seeding,
  onSeedZones,
  onImportFile,
  onNavigateAssign,
  onNavigateDashboard,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    const totalZones = zones.length;
    const assignedZones = zones.filter((z) => z.status === 'assigned').length;
    const availableZones = totalZones - assignedZones;
    const completionPct =
      totalZones > 0 ? Math.round((assignedZones / totalZones) * 100) : 0;

    const groupsById = Object.fromEntries(groups.map((g) => [g.id, g]));
    const assignedGroupIds = new Set(
      zones.filter((z) => z.groupId).map((z) => z.groupId as string)
    );
    let assignedStudents = 0;
    for (const gid of assignedGroupIds) {
      const g = groupsById[gid];
      if (g) assignedStudents += g.studentCount || g.students.length;
    }

    const totalHouseholds = zones.reduce((acc, z) => acc + (z.households || 0), 0);
    const assignedHouseholds = zones
      .filter((z) => z.status === 'assigned')
      .reduce((acc, z) => acc + (z.households || 0), 0);

    const byNeighborhood: Record<
      string,
      { total: number; assigned: number; households: number }
    > = {};
    for (const z of zones) {
      if (!byNeighborhood[z.neighborhood]) {
        byNeighborhood[z.neighborhood] = { total: 0, assigned: 0, households: 0 };
      }
      byNeighborhood[z.neighborhood].total += 1;
      byNeighborhood[z.neighborhood].households += z.households || 0;
      if (z.status === 'assigned') {
        byNeighborhood[z.neighborhood].assigned += 1;
      }
    }

    return {
      totalZones,
      assignedZones,
      availableZones,
      completionPct,
      totalGroups: groups.length,
      assignedStudents,
      totalHouseholds,
      assignedHouseholds,
      neighborhoods: Object.entries(byNeighborhood).sort((a, b) =>
        a[0].localeCompare(b[0], 'he')
      ),
    };
  }, [zones, groups]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="bg-gradient-to-l from-blue-900 via-blue-800 to-indigo-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-blue-100 text-xs font-semibold mb-3">
              מבצע התרמה עירוני — נהריה
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              התרמה נהריה
            </h1>
            <p className="text-blue-100 mt-1 text-base">
              מערכת ניהול ושיבוץ קבוצות תלמידים לאזורי פעילות
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigateAssign()}
              className="px-5 py-3 rounded-xl bg-white text-blue-900 hover:bg-blue-50 font-bold text-sm flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <ClipboardList className="w-4 h-4" />
              כניסה לניהול השיבוץ
            </button>
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="px-5 py-3 rounded-xl bg-blue-700/70 hover:bg-blue-700 text-white border border-white/20 font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              כניסה ללוח הבקרה
            </button>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-6 pt-5 border-t border-white/15">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-medium text-blue-100">התקדמות שיבוץ עירונית</span>
            <span className="font-bold text-white">
              {stats.assignedZones} מתוך {stats.totalZones} אזורים ({stats.completionPct}%)
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full bg-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${stats.completionPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Empty State / Initial Seed */}
      {zones.length === 0 && (
        <div className="bg-white rounded-2xl border-2 border-dashed border-blue-300 p-6 sm:p-8 text-center">
          <Database className="w-10 h-10 text-blue-600 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">
            מסד הנתונים בענן ריק מאזורי פעילות
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-xl mx-auto">
            ניתן לטעון ישירות את 280 אזורי הפעילות של נהריה מתוך קובץ הנתונים המנותח
            (<code>רחובות_נהריה.xlsx</code>), או לייבא קובץ Excel/CSV חדש.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedZones}
              className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'טוען אזורים לענן...' : 'טען את 280 אזורי נהריה לענן'}
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              ייבוא קובץ Excel / CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportFile(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard
          label="מספר אזורים כולל"
          value={stats.totalZones}
          icon={<MapPin className="w-5 h-5 text-slate-600" />}
          tone="slate"
        />
        <KpiCard
          label="אזורים ששובצו"
          value={stats.assignedZones}
          icon={<CheckCircle2 className="w-5 h-5 text-blue-600" />}
          tone="blue"
        />
        <KpiCard
          label="אזורים פנויים"
          value={stats.availableZones}
          icon={<MapPin className="w-5 h-5 text-emerald-600" />}
          tone="emerald"
        />
        <KpiCard
          label="אחוז השלמה"
          value={`${stats.completionPct}%`}
          icon={<LayoutDashboard className="w-5 h-5 text-indigo-600" />}
          tone="indigo"
        />
        <KpiCard
          label="מספר קבוצות"
          value={stats.totalGroups}
          icon={<Users className="w-5 h-5 text-violet-600" />}
          tone="violet"
        />
        <KpiCard
          label="תלמידים ששובצו"
          value={stats.assignedStudents}
          icon={<Users className="w-5 h-5 text-amber-600" />}
          tone="amber"
        />
      </div>

      {/* Neighborhoods Overview */}
      {stats.neighborhoods.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                מצב שיבוץ לפי שכונות ({stats.neighborhoods.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                לחץ על שכונה כדי לעבור ישירות לשיבוץ האזורים הפנויים בה
              </p>
            </div>
            <div className="text-xs text-slate-500 font-medium">
              סה"כ בתי אב: {stats.totalHouseholds.toLocaleString('he-IL')}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {stats.neighborhoods.map(([nb, info]) => {
              const pct =
                info.total > 0 ? Math.round((info.assigned / info.total) * 100) : 0;
              const isDone = info.assigned === info.total && info.total > 0;
              return (
                <button
                  key={nb}
                  type="button"
                  onClick={() => onNavigateAssign(nb)}
                  className="text-right p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-all group cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm leading-snug">
                      {nb}
                    </span>
                    <ArrowLeft className="w-4 h-4 text-slate-300 group-hover:text-blue-600 shrink-0 mt-0.5" />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                    <span>
                      {info.assigned}/{info.total} שובצו
                    </span>
                    <span
                      className={`font-bold ${
                        isDone ? 'text-blue-700' : 'text-emerald-700'
                      }`}
                    >
                      {info.total - info.assigned} פנויים
                    </span>
                  </div>

                  <div className="mt-2 w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isDone ? 'bg-blue-600' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface KpiCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  tone: 'slate' | 'blue' | 'emerald' | 'indigo' | 'violet' | 'amber';
}

const toneMap: Record<KpiCardProps['tone'], string> = {
  slate: 'bg-slate-100',
  blue: 'bg-blue-50',
  emerald: 'bg-emerald-50',
  indigo: 'bg-indigo-50',
  violet: 'bg-violet-50',
  amber: 'bg-amber-50',
};

const KpiCard: React.FC<KpiCardProps> = ({ label, value, icon, tone }) => (
  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
    <div className="flex items-center justify-between mb-2">
      <div
        className={`w-9 h-9 rounded-xl flex items-center justify-center ${toneMap[tone]}`}
      >
        {icon}
      </div>
    </div>
    <div className="text-2xl font-extrabold text-slate-900">{value}</div>
    <div className="text-xs font-medium text-slate-500 mt-0.5">{label}</div>
  </div>
);
