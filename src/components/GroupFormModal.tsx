import React, { useEffect, useState } from 'react';
import { Plus, Trash2, UserPlus, Users, X } from 'lucide-react';
import type { GroupInput } from '../services/firestoreService';
import type { StudentGroup } from '../types';

interface GroupFormModalProps {
  isOpen: boolean;
  initialGroup?: StudentGroup | null;
  title?: string;
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (data: GroupInput) => Promise<void>;
}

export const GroupFormModal: React.FC<GroupFormModalProps> = ({
  isOpen,
  initialGroup,
  title,
  submitLabel,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [leaderName, setLeaderName] = useState('');
  const [students, setStudents] = useState<string[]>([]);
  const [newStudent, setNewStudent] = useState('');
  const [studentCount, setStudentCount] = useState<number>(0);
  const [countManuallyEdited, setCountManuallyEdited] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialGroup) {
      setName(initialGroup.name);
      setLeaderName(initialGroup.leaderName);
      setStudents(initialGroup.students || []);
      setStudentCount(initialGroup.studentCount || initialGroup.students.length);
      setCountManuallyEdited(
        initialGroup.studentCount !== initialGroup.students.length
      );
      setNotes(initialGroup.notes || '');
    } else {
      setName('');
      setLeaderName('');
      setStudents([]);
      setStudentCount(0);
      setCountManuallyEdited(false);
      setNotes('');
    }
    setNewStudent('');
    setError(null);
  }, [isOpen, initialGroup]);

  if (!isOpen) return null;

  const syncCount = (nextList: string[]) => {
    if (!countManuallyEdited) {
      setStudentCount(nextList.length);
    }
  };

  const handleAddStudent = () => {
    const raw = newStudent.trim();
    if (!raw) return;
    // Allow pasting comma or newline separated names
    const parts = raw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const next = [...students, ...parts];
    setStudents(next);
    syncCount(next);
    setNewStudent('');
  };

  const handleRemoveStudent = (idx: number) => {
    const next = students.filter((_, i) => i !== idx);
    setStudents(next);
    syncCount(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('יש להזין שם קבוצה.');
      return;
    }
    if (!leaderName.trim()) {
      setError('יש להזין שם ראש קבוצה.');
      return;
    }
    // Include pending student input if user forgot to click +
    let finalStudents = [...students];
    if (newStudent.trim()) {
      finalStudents = [
        ...finalStudents,
        ...newStudent
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean),
      ];
    }

    const finalCount =
      studentCount > 0 ? studentCount : finalStudents.length;

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        leaderName: leaderName.trim(),
        students: finalStudents,
        studentCount: finalCount,
        notes: notes.trim(),
      });
      onClose();
    } catch (err: unknown) {
      setError((err as Error)?.message || 'שגיאה בשמירת הקבוצה.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {title || (initialGroup ? 'עריכת פרטי קבוצה' : 'יצירת קבוצת תלמידים חדשה')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                שם הקבוצה *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="למשל: י'2 צוות אלון"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                ראש הקבוצה *
              </label>
              <input
                type="text"
                required
                value={leaderName}
                onChange={(e) => setLeaderName(e.target.value)}
                placeholder="שם מלא"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              הוספת שמות תלמידים
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newStudent}
                onChange={(e) => setNewStudent(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddStudent();
                  }
                }}
                placeholder="הקלד שם תלמיד (או הדבק שמות מופרדים בפסיק)"
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={handleAddStudent}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                הוסף
              </button>
            </div>

            {students.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 max-h-40 overflow-y-auto">
                {students.map((student, idx) => (
                  <span
                    key={`${student}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800 shadow-2xs"
                  >
                    <span>{student}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveStudent(idx)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      title="הסר תלמיד"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                מספר תלמידים
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={studentCount}
                onChange={(e) => {
                  setCountManuallyEdited(true);
                  setStudentCount(Math.max(0, Number(e.target.value) || 0));
                }}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                הערות (אופציונלי)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="טלפון / כיתה / דגשים"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm font-semibold cursor-pointer"
            >
              ביטול
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {saving
                ? 'שומר בענן...'
                : submitLabel || (initialGroup ? 'שמור שינויים' : 'צור קבוצה')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
