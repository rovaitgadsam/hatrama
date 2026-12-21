import React, { useMemo, useState } from 'react';
import { Edit3, History, Plus, Trash2, Users } from 'lucide-react';
import {
  createGroup,
  deleteGroup,
  updateGroup,
  type GroupInput,
} from '../services/firestoreService';
import { formatTimestampHe } from '../utils/exportUtils';
import type { AuditLog, StudentGroup, Zone } from '../types';
import { ConfirmModal } from './ConfirmModal';
import { GroupFormModal } from './GroupFormModal';

interface GroupsAndAuditScreenProps {
  groups: StudentGroup[];
  zones: Zone[];
  auditLogs: AuditLog[];
  userEmail: string;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const GroupsAndAuditScreen: React.FC<GroupsAndAuditScreenProps> = ({
  groups,
  zones,
  auditLogs,
  userEmail,
  onNotify,
}) => {
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<StudentGroup | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<StudentGroup | null>(null);
  const [busy, setBusy] = useState(false);

  const zonesByGroupId = useMemo(() => {
    const map: Record<string, Zone[]> = {};
    for (const z of zones) {
      if (z.groupId) {
        if (!map[z.groupId]) map[z.groupId] = [];
        map[z.groupId].push(z);
      }
    }
    return map;
  }, [zones]);

  const handleSaveGroup = async (data: GroupInput) => {
    if (editingGroup) {
      await updateGroup(editingGroup.id, data, userEmail);
      onNotify('success', `פרטי הקבוצה "${data.name}" עודכנו.`);
    } else {
      await createGroup(data, userEmail);
      onNotify('success', `הקבוצה "${data.name}" נוצרה.`);
    }
  };

  const handleDeleteGroup = async () => {
    if (!deletingGroup) return;
    setBusy(true);
    try {
      await deleteGroup(deletingGroup.id, userEmail);
      onNotify('info', `הקבוצה "${deletingGroup.name}" נמחקה והאזורים המשויכים שוחררו.`);
      setDeletingGroup(null);
    } catch (err: unknown) {
      onNotify('error', (err as Error)?.message || 'שגיאה במחיקת הקבוצה.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Groups List */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-700" />
            <h2 className="text-lg font-extrabold text-slate-900">
              קבוצות תלמידים ({groups.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingGroup(null);
              setIsGroupModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            קבוצה חדשה
          </button>
        </div>

        {groups.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            עדיין לא נוצרו קבוצות תלמידים. לחץ על "קבוצה חדשה" כדי להתחיל.
          </div>
        ) : (
          <div className="space-y-3">
            {groups.map((g) => {
              const assignedZones = zonesByGroupId[g.id] || [];
              return (
                <div
                  key={g.id}
                  className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">{g.name}</h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        <strong>ראש קבוצה:</strong> {g.leaderName} •{' '}
                        <strong>תלמידים:</strong> {g.studentCount}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGroup(g);
                          setIsGroupModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        title="ערוך"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingGroup(g)}
                        className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                        title="מחק קבוצה"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {g.students.length > 0 && (
                    <p className="mt-2 text-xs text-slate-600">
                      {g.students.join(', ')}
                    </p>
                  )}

                  {g.notes && (
                    <p className="mt-1 text-xs text-slate-500 italic">
                      הערה: {g.notes}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {assignedZones.length === 0 ? (
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-500">
                        טרם שובצה לאזור
                      </span>
                    ) : (
                      assignedZones.map((z) => (
                        <span
                          key={z.id}
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200"
                        >
                          אזור #{z.code} ({z.neighborhood})
                        </span>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Audit Log */}
      <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-indigo-700" />
          <h2 className="text-lg font-extrabold text-slate-900">
            היסטוריית שינויים בזמן אמת
          </h2>
        </div>

        {auditLogs.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            טרם נרשמו פעולות במערכת.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pl-1">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1"
              >
                <div className="font-semibold text-slate-900 leading-snug">
                  {log.details}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>{log.actorEmail}</span>
                  <span>{formatTimestampHe(log.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <GroupFormModal
        isOpen={isGroupModalOpen}
        initialGroup={editingGroup}
        onClose={() => setIsGroupModalOpen(false)}
        onSubmit={handleSaveGroup}
      />

      <ConfirmModal
        isOpen={Boolean(deletingGroup)}
        title="מחיקת קבוצה"
        message={`האם למחוק את הקבוצה "${deletingGroup?.name}"? כל האזורים המשויכים אליה יחזרו לסטטוס "פנוי".`}
        confirmLabel="מחק קבוצה"
        confirmVariant="danger"
        loading={busy}
        onConfirm={handleDeleteGroup}
        onCancel={() => setDeletingGroup(null)}
      />
    </div>
  );
};
