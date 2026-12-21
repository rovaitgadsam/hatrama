import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  FileSpreadsheet,
  Printer,
  Search,
  Unlink,
  Upload,
} from 'lucide-react';
import {
  assignZoneToGroup,
  createGroup,
  unassignZone,
  updateGroup,
  type GroupInput,
} from '../services/firestoreService';
import {
  exportToCsv,
  exportToExcel,
  formatTimestampHe,
} from '../utils/exportUtils';
import type { StudentGroup, Zone } from '../types';
import { ConfirmModal } from './ConfirmModal';
import { GroupFormModal } from './GroupFormModal';

interface DashboardScreenProps {
  zones: Zone[];
  groups: StudentGroup[];
  userEmail: string;
  onImportFile: (file: File) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  zones,
  groups,
  userEmail,
  onImportFile,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [neighborhoodFilter, setNeighborhoodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'available' | 'assigned'>('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');

  // Inline Quick Assign / Edit State
  const [assignModalZone, setAssignModalZone] = useState<Zone | null>(null);
  const [targetGroupId, setTargetGroupId] = useState('');
  const [editingGroup, setEditingGroup] = useState<StudentGroup | null>(null);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [unassignTarget, setUnassignTarget] = useState<Zone | null>(null);
  const [busy, setBusy] = useState(false);

  const neighborhoods = useMemo(
    () =>
      Array.from(new Set(zones.map((z) => z.neighborhood))).sort((a, b) =>
        a.localeCompare(b, 'he')
      ),
    [zones]
  );

  const groupsById = useMemo(
    () => Object.fromEntries(groups.map((g) => [g.id, g])),
    [groups]
  );

  const filteredZones = useMemo(() => {
    const q = search.trim().toLowerCase();
    return zones.filter((z) => {
      if (neighborhoodFilter !== 'ALL' && z.neighborhood !== neighborhoodFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && z.status !== statusFilter) {
        return false;
      }
      if (groupFilter !== 'ALL' && z.groupId !== groupFilter) {
        return false;
      }
      if (q) {
        const grp = z.groupId ? groupsById[z.groupId] : undefined;
        const haystack = [
          z.code,
          z.neighborhood,
          z.streetsText,
          z.groupName || '',
          grp?.leaderName || '',
          ...(grp?.students || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [zones, neighborhoodFilter, statusFilter, groupFilter, search, groupsById]);

  const summary = useMemo(() => {
    const total = filteredZones.length;
    const assigned = filteredZones.filter((z) => z.status === 'assigned').length;
    const households = filteredZones.reduce((acc, z) => acc + (z.households || 0), 0);
    return { total, assigned, available: total - assigned, households };
  }, [filteredZones]);

  const handleConfirmQuickAssign = async () => {
    if (!assignModalZone || !targetGroupId) return;
    setBusy(true);
    try {
      await assignZoneToGroup({
        zoneId: assignModalZone.id,
        groupId: targetGroupId,
        expectedVersion: assignModalZone.version,
        allowOverwrite: assignModalZone.status === 'assigned',
        actorEmail: userEmail,
      });
      onNotify('success', `אזור #${assignModalZone.code} שובץ בהצלחה.`);
      setAssignModalZone(null);
    } catch (err: unknown) {
      onNotify('error', (err as Error)?.message || 'שגיאה בשיבוץ.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmUnassign = async () => {
    if (!unassignTarget) return;
    setBusy(true);
    try {
      await unassignZone({
        zoneId: unassignTarget.id,
        expectedVersion: unassignTarget.version,
        actorEmail: userEmail,
      });
      onNotify('info', `בוטל השיבוץ באזור #${unassignTarget.code}.`);
      setUnassignTarget(null);
    } catch (err: unknown) {
      onNotify('error', (err as Error)?.message || 'שגיאה בביטול שיבוץ.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGroup = async (data: GroupInput) => {
    if (editingGroup) {
      await updateGroup(editingGroup.id, data, userEmail);
      onNotify('success', `הקבוצה "${data.name}" עודכנה בהצלחה.`);
    } else {
      const created = await createGroup(data, userEmail);
      setTargetGroupId(created.id);
      onNotify('success', `הקבוצה "${created.name}" נוצרה.`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Export Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              לוח בקרה מרכזי — כל אזורי העיר
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              מתעדכן בזמן אמת מכל המכשירים המחוברים למערכת
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportToExcel(filteredZones, groupsById)}
              className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              ייצוא Excel
            </button>
            <button
              type="button"
              onClick={() => exportToCsv(filteredZones, groupsById)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              ייצוא CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              הדפס דוח
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              ייבוא קובץ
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

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="חיפוש רחוב, אזור, קבוצה או תלמיד..."
              className="w-full pr-10 pl-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            value={neighborhoodFilter}
            onChange={(e) => setNeighborhoodFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          >
            <option value="ALL">כל השכונות ({neighborhoods.length})</option>
            {neighborhoods.map((nb) => (
              <option key={nb} value={nb}>
                {nb}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | 'available' | 'assigned')
            }
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          >
            <option value="ALL">כל הסטטוסים</option>
            <option value="available">פנוי בלבד</option>
            <option value="assigned">משובץ בלבד</option>
          </select>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          >
            <option value="ALL">כל הקבוצות ({groups.length})</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-xs font-semibold text-slate-600">
          <span>מציג: {summary.total} אזורים</span>
          <span className="text-blue-700">משובצים: {summary.assigned}</span>
          <span className="text-emerald-700">פנויים: {summary.available}</span>
          <span>סה"כ בתי אב בתצוגה: {summary.households.toLocaleString('he-IL')}</span>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block mb-4">
        <h1 className="text-xl font-bold">דוח שיבוץ מבצע התרמה — נהריה</h1>
        <p className="text-xs text-slate-600">
          אזורים בתצוגה: {summary.total} | משובצים: {summary.assigned} | פנויים:{' '}
          {summary.available}
        </p>
      </div>

      {/* Full Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print-full-width">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-sm">
            <thead>
              <tr className="bg-slate-900 text-white text-xs">
                <th className="py-3 px-3 font-bold whitespace-nowrap">שכונה</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">אזור</th>
                <th className="py-3 px-3 font-bold min-w-[220px]">
                  רחובות / טווח כתובות
                </th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">בתי אב</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">סטטוס</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">שם הקבוצה</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">ראש הקבוצה</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">תלמידים</th>
                <th className="py-3 px-3 font-bold min-w-[160px]">שמות התלמידים</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">מועד השיבוץ</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap no-print">
                  פעולות
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredZones.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="py-10 text-center text-slate-500 text-sm"
                  >
                    אין נתונים להצגה בסינון הנוכחי.
                  </td>
                </tr>
              ) : (
                filteredZones.map((zone) => {
                  const grp = zone.groupId ? groupsById[zone.groupId] : undefined;
                  const isAssigned = zone.status === 'assigned';

                  return (
                    <tr
                      key={zone.id}
                      className={
                        isAssigned
                          ? 'bg-blue-50/25 hover:bg-blue-50/50'
                          : 'hover:bg-slate-50'
                      }
                    >
                      <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {zone.neighborhood}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-bold text-slate-800">#{zone.code}</span>
                        <span className="text-xs text-slate-500 mr-1">
                          ({zone.neighborhoodZoneNumber})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 text-xs leading-relaxed">
                        {zone.streetsText}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-700 whitespace-nowrap">
                        {zone.households}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            isAssigned
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {isAssigned ? 'משובץ' : 'פנוי'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                        {grp?.name || zone.groupName || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {grp?.leaderName || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap text-center">
                        {grp ? grp.studentCount : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">
                        {grp && grp.students.length > 0
                          ? grp.students.join(', ')
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatTimestampHe(zone.assignedAt)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap no-print">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setAssignModalZone(zone);
                              setTargetGroupId(
                                zone.groupId || groups[0]?.id || ''
                              );
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold cursor-pointer"
                          >
                            {isAssigned ? 'החלף' : 'שבץ'}
                          </button>
                          {grp && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGroup(grp);
                                setIsGroupModalOpen(true);
                              }}
                              title="ערוך פרטי קבוצה"
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isAssigned && (
                            <button
                              type="button"
                              onClick={() => setUnassignTarget(zone)}
                              title="בטל שיבוץ"
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                            >
                              <Unlink className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Assign Modal from Dashboard */}
      {assignModalZone && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {assignModalZone.status === 'assigned'
                ? `החלפת שיבוץ לאזור #${assignModalZone.code}`
                : `שיבוץ אזור #${assignModalZone.code}`}
            </h3>
            <p className="text-xs text-slate-600">
              {assignModalZone.neighborhood} — {assignModalZone.streetsText}
            </p>
            {assignModalZone.status === 'assigned' && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                אזור זה משובץ כעת לקבוצה "{assignModalZone.groupName}". שמירה תחליף
                את השיבוץ הקיים.
              </div>
            )}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-semibold text-slate-700">
                  בחר קבוצה
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setEditingGroup(null);
                    setIsGroupModalOpen(true);
                  }}
                  className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                >
                  + צור קבוצה חדשה
                </button>
              </div>
              <select
                value={targetGroupId}
                onChange={(e) => setTargetGroupId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">-- בחר קבוצה --</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.leaderName})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignModalZone(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="button"
                disabled={busy || !targetGroupId}
                onClick={handleConfirmQuickAssign}
                className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-bold cursor-pointer"
              >
                {busy ? 'שומר...' : 'שמור שיבוץ'}
              </button>
            </div>
          </div>
        </div>
      )}

      <GroupFormModal
        isOpen={isGroupModalOpen}
        initialGroup={editingGroup}
        onClose={() => setIsGroupModalOpen(false)}
        onSubmit={handleSaveGroup}
      />

      <ConfirmModal
        isOpen={Boolean(unassignTarget)}
        title="ביטול שיבוץ אזור"
        message={`האם לבטל את השיבוץ באזור #${unassignTarget?.code} (${unassignTarget?.neighborhood})?`}
        confirmLabel="בטל שיבוץ"
        confirmVariant="danger"
        loading={busy}
        onConfirm={handleConfirmUnassign}
        onCancel={() => setUnassignTarget(null)}
      />
    </div>
  );
};
