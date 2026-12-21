import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  MapPin,
  Plus,
  Search,
  Unlink,
  Users,
} from 'lucide-react';
import {
  assignZoneToGroup,
  createGroup,
  unassignZone,
  updateGroup,
  type GroupInput,
} from '../services/firestoreService';
import { formatTimestampHe } from '../utils/exportUtils';
import type { StudentGroup, Zone } from '../types';
import { ConfirmModal } from './ConfirmModal';
import { GroupFormModal } from './GroupFormModal';

interface AssignScreenProps {
  zones: Zone[];
  groups: StudentGroup[];
  userEmail: string;
  initialNeighborhood?: string;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AssignScreen: React.FC<AssignScreenProps> = ({
  zones,
  groups,
  userEmail,
  initialNeighborhood,
  onNotify,
}) => {
  const neighborhoods = useMemo(() => {
    const map: Record<string, { total: number; available: number }> = {};
    for (const z of zones) {
      if (!map[z.neighborhood]) map[z.neighborhood] = { total: 0, available: 0 };
      map[z.neighborhood].total += 1;
      if (z.status === 'available') map[z.neighborhood].available += 1;
    }
    return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0], 'he'));
  }, [zones]);

  const [selectedNeighborhood, setSelectedNeighborhood] = useState<string>(
    initialNeighborhood || 'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  // Modals
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<StudentGroup | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState<{
    open: boolean;
    groupId: string;
  }>({ open: false, groupId: '' });
  const [confirmUnassign, setConfirmUnassign] = useState(false);

  useEffect(() => {
    if (initialNeighborhood) {
      setSelectedNeighborhood(initialNeighborhood);
    }
  }, [initialNeighborhood]);

  const groupsById = useMemo(
    () => Object.fromEntries(groups.map((g) => [g.id, g])),
    [groups]
  );

  const filteredZones = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return zones.filter((z) => {
      if (
        selectedNeighborhood !== 'ALL' &&
        z.neighborhood !== selectedNeighborhood
      ) {
        return false;
      }
      if (onlyAvailable && z.status !== 'available') {
        return false;
      }
      if (q) {
        const groupName = z.groupName?.toLowerCase() || '';
        const match =
          z.code.toLowerCase().includes(q) ||
          z.neighborhood.toLowerCase().includes(q) ||
          z.streetsText.toLowerCase().includes(q) ||
          groupName.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [zones, selectedNeighborhood, onlyAvailable, searchQuery]);

  const selectedZone = useMemo(
    () => zones.find((z) => z.id === selectedZoneId) || null,
    [zones, selectedZoneId]
  );

  // Keep selectedGroupId synced with selected zone when switching
  useEffect(() => {
    if (selectedZone?.groupId) {
      setSelectedGroupId(selectedZone.groupId);
    } else if (groups.length > 0 && !selectedGroupId) {
      setSelectedGroupId(groups[0].id);
    }
  }, [selectedZone?.id]);

  const handleAssign = async (allowOverwrite = false, explicitGroupId?: string) => {
    if (!selectedZone) return;
    const gid = explicitGroupId || selectedGroupId;
    if (!gid) {
      onNotify('error', 'יש לבחור קבוצה או ליצור קבוצה חדשה.');
      return;
    }

    if (
      selectedZone.status === 'assigned' &&
      selectedZone.groupId &&
      !allowOverwrite
    ) {
      setConfirmOverwrite({ open: true, groupId: gid });
      return;
    }

    setBusy(true);
    try {
      await assignZoneToGroup({
        zoneId: selectedZone.id,
        groupId: gid,
        expectedVersion: selectedZone.version,
        allowOverwrite,
        actorEmail: userEmail,
      });
      onNotify('success', `אזור #${selectedZone.code} שובץ ונשמר בענן בהצלחה.`);
      setConfirmOverwrite({ open: false, groupId: '' });
    } catch (err: unknown) {
      onNotify('error', (err as Error)?.message || 'שגיאה בשיבוץ האזור.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnassign = async () => {
    if (!selectedZone) return;
    setBusy(true);
    try {
      await unassignZone({
        zoneId: selectedZone.id,
        expectedVersion: selectedZone.version,
        actorEmail: userEmail,
      });
      onNotify('info', `בוטל השיבוץ באזור #${selectedZone.code}. האזור כעת פנוי.`);
      setConfirmUnassign(false);
    } catch (err: unknown) {
      onNotify('error', (err as Error)?.message || 'שגיאה בביטול השיבוץ.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateOrEditGroup = async (data: GroupInput) => {
    if (editingGroup) {
      await updateGroup(editingGroup.id, data, userEmail);
      onNotify('success', `פרטי הקבוצה "${data.name}" עודכנו בהצלחה.`);
    } else {
      const created = await createGroup(data, userEmail);
      setSelectedGroupId(created.id);
      onNotify('success', `הקבוצה "${created.name}" נוצרה בהצלחה.`);
      // If a zone is selected and available, assign immediately for Model A smooth flow!
      if (selectedZone && selectedZone.status === 'available') {
        await assignZoneToGroup({
          zoneId: selectedZone.id,
          groupId: created.id,
          expectedVersion: selectedZone.version,
          allowOverwrite: false,
          actorEmail: userEmail,
        });
        onNotify(
          'success',
          `הקבוצה "${created.name}" שויכה אוטומטית לאזור #${selectedZone.code}!`
        );
      }
    }
  };

  const handleNextAvailable = () => {
    const idx = filteredZones.findIndex((z) => z.id === selectedZoneId);
    const after = filteredZones
      .slice(idx + 1)
      .find((z) => z.status === 'available');
    const first = after || filteredZones.find((z) => z.status === 'available');
    if (first) {
      setSelectedZoneId(first.id);
    } else {
      onNotify('info', 'אין אזורים פנויים נוספים בסינון הנוכחי.');
    }
  };

  const assignedGroup = selectedZone?.groupId
    ? groupsById[selectedZone.groupId]
    : undefined;

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-500 mb-1">
              בחירת שכונה
            </label>
            <select
              value={selectedNeighborhood}
              onChange={(e) => setSelectedNeighborhood(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="ALL">כל השכונות ({zones.length})</option>
              {neighborhoods.map(([nb, info]) => (
                <option key={nb} value={nb}>
                  {nb} ({info.available} פנויים מתוך {info.total})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-slate-500 mb-1">
              חיפוש רחוב, קוד אזור או קבוצה
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="הקלד שם רחוב (למשל: הגעתון, הרצל, הזמיר)..."
                className="w-full pr-10 pl-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex items-end justify-between md:justify-end gap-3 pt-2 md:pt-5">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
              />
              פנויים בלבד
            </label>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
              {filteredZones.length} אזורים
            </span>
          </div>
        </div>
      </div>

      {/* Main Split View: Zones List + Assignment Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Zones List */}
        <div className="lg:col-span-7 space-y-2.5 max-h-[72vh] overflow-y-auto pl-1">
          {filteredZones.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
              לא נמצאו אזורים התואמים לחיפוש או לסינון שנבחר.
            </div>
          ) : (
            filteredZones.map((zone) => {
              const isSelected = zone.id === selectedZoneId;
              const isAssigned = zone.status === 'assigned';
              const grp = zone.groupId ? groupsById[zone.groupId] : undefined;

              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setSelectedZoneId(zone.id)}
                  className={`w-full text-right p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                      : isAssigned
                        ? 'border-blue-200 bg-white hover:border-blue-300'
                        : 'border-emerald-200 bg-white hover:border-emerald-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-xs font-bold">
                        אזור #{zone.code}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {zone.neighborhood} (חלק {zone.neighborhoodZoneNumber})
                      </span>
                    </div>

                    <span
                      className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        isAssigned
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {isAssigned ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          משובץ
                        </>
                      ) : (
                        <>
                          <MapPin className="w-3.5 h-3.5" />
                          פנוי
                        </>
                      )}
                    </span>
                  </div>

                  <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                    {zone.streetsText}
                  </p>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>בתי אב: {zone.households}</span>
                    {isAssigned && (
                      <span className="font-semibold text-blue-800 bg-blue-50 px-2.5 py-1 rounded-lg">
                        קבוצה: {grp?.name || zone.groupName}
                        {grp ? ` (${grp.studentCount} תלמידים)` : ''}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Assignment Inspector Panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-20">
          {!selectedZone ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
              <MapPin className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="font-bold text-slate-800">בחר אזור מהרשימה</h3>
              <p className="text-sm text-slate-500 mt-1">
                לחץ על אחד מאזורי הפעילות מימין כדי לצפות בפרטים, ליצור קבוצה או
                לשבץ קבוצה קיימת.
              </p>
              <button
                type="button"
                onClick={handleNextAvailable}
                className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                עבור לאזור פנוי ראשון
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div
                className={`px-5 py-4 border-b flex items-center justify-between ${
                  selectedZone.status === 'assigned'
                    ? 'bg-blue-50 border-blue-200'
                    : 'bg-emerald-50 border-emerald-200'
                }`}
              >
                <div>
                  <span className="text-xs font-bold text-slate-600">
                    אזור #{selectedZone.code} • {selectedZone.neighborhood}
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {selectedZone.status === 'assigned' ? 'אזור משובץ' : 'אזור פנוי לשיבוץ'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleNextAvailable}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                >
                  לאזור הפנוי הבא
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1">
                    רחובות ומספרי בתים
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed">
                    {selectedZone.streetsText}
                  </div>
                  <div className="mt-2 flex items-center gap-4 text-xs text-slate-600">
                    <span>
                      <strong>בתי אב:</strong> {selectedZone.households}
                    </span>
                    {selectedZone.page && (
                      <span>
                        <strong>עמוד במקור:</strong> {selectedZone.page}
                      </span>
                    )}
                  </div>
                </div>

                {/* Current Assignment Info */}
                {selectedZone.status === 'assigned' && (
                  <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-900">
                        משובץ כעת לקבוצה:
                      </span>
                      {assignedGroup && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGroup(assignedGroup);
                            setIsGroupModalOpen(true);
                          }}
                          className="text-xs font-bold text-blue-700 hover:text-blue-900 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          ערוך קבוצה
                        </button>
                      )}
                    </div>
                    <div className="text-base font-extrabold text-slate-900">
                      {assignedGroup?.name || selectedZone.groupName}
                    </div>
                    {assignedGroup && (
                      <>
                        <div className="text-xs text-slate-700">
                          <strong>ראש קבוצה:</strong> {assignedGroup.leaderName} •{' '}
                          <strong>מספר תלמידים:</strong> {assignedGroup.studentCount}
                        </div>
                        {assignedGroup.students.length > 0 && (
                          <div className="text-xs text-slate-600">
                            <strong>תלמידים:</strong>{' '}
                            {assignedGroup.students.join(', ')}
                          </div>
                        )}
                      </>
                    )}
                    <div className="text-[11px] text-slate-500">
                      שובץ בתאריך: {formatTimestampHe(selectedZone.assignedAt)}
                    </div>
                  </div>
                )}

                {/* Select or Create Group */}
                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-blue-600" />
                      בחירת קבוצה לשיבוץ
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGroup(null);
                        setIsGroupModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      קבוצה חדשה
                    </button>
                  </div>

                  <select
                    value={selectedGroupId}
                    onChange={(e) => setSelectedGroupId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">-- בחר קבוצה --</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} — ראש קבוצה: {g.leaderName} ({g.studentCount}{' '}
                        תלמידים)
                      </option>
                    ))}
                  </select>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy || !selectedGroupId}
                      onClick={() => handleAssign(false)}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white font-bold text-sm transition-colors cursor-pointer"
                    >
                      {busy
                        ? 'שומר בענן...'
                        : selectedZone.status === 'assigned'
                          ? 'החלף שיבוץ לאזור'
                          : 'שמור שיבוץ בענן'}
                    </button>

                    {selectedZone.status === 'assigned' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmUnassign(true)}
                        className="py-2.5 px-4 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Unlink className="w-4 h-4" />
                        בטל שיבוץ
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Group Create/Edit Modal */}
      <GroupFormModal
        isOpen={isGroupModalOpen}
        initialGroup={editingGroup}
        onClose={() => setIsGroupModalOpen(false)}
        onSubmit={handleCreateOrEditGroup}
      />

      {/* Explicit Confirmation for Overwriting Occupied Zone */}
      <ConfirmModal
        isOpen={confirmOverwrite.open}
        title="אישור החלפת שיבוץ"
        message={`אזור #${selectedZone?.code} (${selectedZone?.neighborhood}) כבר משובץ לקבוצה "${
          selectedZone?.groupName || ''
        }". האם אתה בטוח שברצונך להחליף את השיבוץ לקבוצה החדשה?`}
        confirmLabel="כן, החלף שיבוץ"
        confirmVariant="warning"
        loading={busy}
        onConfirm={() => handleAssign(true, confirmOverwrite.groupId)}
        onCancel={() => setConfirmOverwrite({ open: false, groupId: '' })}
      />

      {/* Explicit Confirmation for Unassigning */}
      <ConfirmModal
        isOpen={confirmUnassign}
        title="ביטול שיבוץ אזור"
        message={`האם לבטל את השיבוץ באזור #${selectedZone?.code} ולהחזיר אותו לסטטוס "פנוי"?`}
        confirmLabel="בטל שיבוץ"
        confirmVariant="danger"
        loading={busy}
        onConfirm={handleUnassign}
        onCancel={() => setConfirmUnassign(false)}
      />
    </div>
  );
};
