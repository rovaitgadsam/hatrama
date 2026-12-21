import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import nahariyaDataset from '../data/nahariya_zones.json';
import type {
  AuditLog,
  SeedDataset,
  SeedZoneItem,
  StudentGroup,
  Zone,
} from '../types';

const ZONES_COL = 'zones';
const GROUPS_COL = 'groups';
const AUDIT_COL = 'audit_logs';

function requireDb() {
  if (!db) {
    throw new Error('חיבור Firebase אינו מוגדר. יש להגדיר משתני סביבה.');
  }
  return db;
}

export function subscribeZones(
  onData: (zones: Zone[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const q = query(collection(firestore, ZONES_COL), orderBy('code', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as Zone);
      onData(items);
    },
    (err) => onError(err)
  );
}

export function subscribeGroups(
  onData: (groups: StudentGroup[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const q = query(collection(firestore, GROUPS_COL), orderBy('name', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as StudentGroup);
      onData(items);
    },
    (err) => onError(err)
  );
}

export function subscribeAuditLogs(
  onData: (logs: AuditLog[]) => void,
  onError: (err: Error) => void,
  maxItems = 100
): Unsubscribe {
  const firestore = requireDb();
  const q = query(
    collection(firestore, AUDIT_COL),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as AuditLog);
      onData(items);
    },
    (err) => onError(err)
  );
}

export async function seedInitialZones(actorEmail: string): Promise<number> {
  const firestore = requireDb();
  const dataset = nahariyaDataset as SeedDataset;
  const existing = await getDocs(query(collection(firestore, ZONES_COL), limit(1)));
  if (!existing.empty) {
    throw new Error('האזורים כבר נטענו לענן. לא ניתן לבצע טעינה ראשונית כפולה.');
  }

  await writeZonesInBatches(dataset.zones);

  const logRef = doc(collection(firestore, AUDIT_COL));
  const batch = writeBatch(firestore);
  batch.set(logRef, {
    id: logRef.id,
    action: 'seed_zones',
    details: `נטענו ${dataset.zones.length} אזורי פעילות מתוך הקובץ ${dataset.meta.sourceFile}`,
    actorEmail,
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  return dataset.zones.length;
}

export async function importZonesFromDataset(
  items: SeedZoneItem[],
  actorEmail: string
): Promise<number> {
  const firestore = requireDb();
  if (items.length === 0) {
    throw new Error('לא נמצאו שורות תקינות לייבוא.');
  }

  await writeZonesInBatches(items);

  const logRef = doc(collection(firestore, AUDIT_COL));
  const batch = writeBatch(firestore);
  batch.set(logRef, {
    id: logRef.id,
    action: 'import_zones',
    details: `יובאו ${items.length} אזורי פעילות מקובץ חיצוני`,
    actorEmail,
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  return items.length;
}

async function writeZonesInBatches(items: SeedZoneItem[]) {
  const firestore = requireDb();
  const CHUNK_SIZE = 400;
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(firestore);
    for (const item of chunk) {
      const ref = doc(firestore, ZONES_COL, item.id);
      batch.set(ref, {
        id: item.id,
        code: item.code,
        sourceRow: item.sourceRow ?? null,
        page: item.page ?? null,
        city: item.city || 'נהריה',
        neighborhood: item.neighborhood,
        neighborhoodZoneNumber: item.neighborhoodZoneNumber,
        streetsText: item.streetsText,
        streetNames: item.streetNames,
        households: item.households,
        status: 'available',
        groupId: null,
        groupName: null,
        assignedAt: null,
        assignedBy: null,
        updatedAt: serverTimestamp(),
        version: 1,
      });
    }
    await batch.commit();
  }
}

export interface GroupInput {
  name: string;
  leaderName: string;
  students: string[];
  studentCount: number;
  notes: string;
}

export async function createGroup(
  input: GroupInput,
  actorEmail: string
): Promise<StudentGroup> {
  const firestore = requireDb();
  const cleanName = input.name.trim();
  const cleanLeader = input.leaderName.trim();
  const cleanStudents = input.students.map((s) => s.trim()).filter(Boolean);
  const count = input.studentCount > 0 ? input.studentCount : cleanStudents.length;

  if (!cleanName) throw new Error('יש להזין שם קבוצה.');
  if (!cleanLeader) throw new Error('יש להזין שם ראש קבוצה.');

  const groupRef = doc(collection(firestore, GROUPS_COL));
  const logRef = doc(collection(firestore, AUDIT_COL));

  const newGroup = {
    id: groupRef.id,
    name: cleanName,
    leaderName: cleanLeader,
    students: cleanStudents,
    studentCount: count,
    notes: input.notes.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: actorEmail,
  };

  const batch = writeBatch(firestore);
  batch.set(groupRef, newGroup);
  batch.set(logRef, {
    id: logRef.id,
    action: 'create_group',
    groupId: groupRef.id,
    groupName: cleanName,
    details: `נוצרה קבוצה "${cleanName}" בראשות ${cleanLeader} (${count} תלמידים)`,
    actorEmail,
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  return {
    ...newGroup,
    createdAt: null,
    updatedAt: null,
  };
}

export async function updateGroup(
  groupId: string,
  input: GroupInput,
  actorEmail: string
): Promise<void> {
  const firestore = requireDb();
  const cleanName = input.name.trim();
  const cleanLeader = input.leaderName.trim();
  const cleanStudents = input.students.map((s) => s.trim()).filter(Boolean);
  const count = input.studentCount > 0 ? input.studentCount : cleanStudents.length;

  if (!cleanName) throw new Error('יש להזין שם קבוצה.');
  if (!cleanLeader) throw new Error('יש להזין שם ראש קבוצה.');

  const groupRef = doc(firestore, GROUPS_COL, groupId);
  const linkedZonesSnap = await getDocs(
    query(collection(firestore, ZONES_COL), where('groupId', '==', groupId))
  );

  const batch = writeBatch(firestore);
  batch.update(groupRef, {
    name: cleanName,
    leaderName: cleanLeader,
    students: cleanStudents,
    studentCount: count,
    notes: input.notes.trim(),
    updatedAt: serverTimestamp(),
  });

  linkedZonesSnap.docs.forEach((zoneDoc) => {
    const z = zoneDoc.data() as Zone;
    batch.update(zoneDoc.ref, {
      groupName: cleanName,
      updatedAt: serverTimestamp(),
      version: (z.version || 1) + 1,
    });
  });

  const logRef = doc(collection(firestore, AUDIT_COL));
  batch.set(logRef, {
    id: logRef.id,
    action: 'update_group',
    groupId,
    groupName: cleanName,
    details: `עודכנו פרטי הקבוצה "${cleanName}" (${count} תלמידים)`,
    actorEmail,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function deleteGroup(
  groupId: string,
  actorEmail: string
): Promise<void> {
  const firestore = requireDb();
  const groupRef = doc(firestore, GROUPS_COL, groupId);
  const linkedZonesSnap = await getDocs(
    query(collection(firestore, ZONES_COL), where('groupId', '==', groupId))
  );

  const batch = writeBatch(firestore);
  linkedZonesSnap.docs.forEach((zoneDoc) => {
    const z = zoneDoc.data() as Zone;
    batch.update(zoneDoc.ref, {
      status: 'available',
      groupId: null,
      groupName: null,
      assignedAt: null,
      assignedBy: null,
      updatedAt: serverTimestamp(),
      version: (z.version || 1) + 1,
    });
  });

  batch.delete(groupRef);

  const logRef = doc(collection(firestore, AUDIT_COL));
  batch.set(logRef, {
    id: logRef.id,
    action: 'delete_group',
    groupId,
    details: `נמחקה קבוצה (בוטל שיוך מ-${linkedZonesSnap.size} אזורים)`,
    actorEmail,
    createdAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function assignZoneToGroup(params: {
  zoneId: string;
  groupId: string;
  expectedVersion: number;
  allowOverwrite: boolean;
  actorEmail: string;
}): Promise<void> {
  const firestore = requireDb();
  const { zoneId, groupId, expectedVersion, allowOverwrite, actorEmail } = params;

  const zoneRef = doc(firestore, ZONES_COL, zoneId);
  const groupRef = doc(firestore, GROUPS_COL, groupId);
  const logRef = doc(collection(firestore, AUDIT_COL));

  await runTransaction(firestore, async (tx) => {
    const zoneSnap = await tx.get(zoneRef);
    const groupSnap = await tx.get(groupRef);

    if (!zoneSnap.exists()) {
      throw new Error('האזור המבוקש לא נמצא במערכת.');
    }
    if (!groupSnap.exists()) {
      throw new Error('הקבוצה שנבחרה לא נמצאה במערכת.');
    }

    const currentZone = zoneSnap.data() as Zone;
    const groupData = groupSnap.data() as StudentGroup;

    if (currentZone.version !== expectedVersion) {
      throw new Error(
        'האזור עודכן במקביל על ידי משתמש אחר. הנתונים רועננו אוטומטית, נא לבדוק ולנסות שוב.'
      );
    }

    const wasAssigned = currentZone.status === 'assigned' && Boolean(currentZone.groupId);
    if (wasAssigned && !allowOverwrite) {
      throw new Error(
        `אזור זה כבר משובץ לקבוצה "${currentZone.groupName || 'קיימת'}". נדרש אישור מפורש להחלפת שיבוץ.`
      );
    }

    tx.update(zoneRef, {
      status: 'assigned',
      groupId: groupData.id,
      groupName: groupData.name,
      assignedAt: serverTimestamp(),
      assignedBy: actorEmail,
      updatedAt: serverTimestamp(),
      version: currentZone.version + 1,
    });

    tx.set(logRef, {
      id: logRef.id,
      action: wasAssigned ? 'reassign' : 'assign',
      zoneId: currentZone.id,
      zoneCode: currentZone.code,
      neighborhood: currentZone.neighborhood,
      groupId: groupData.id,
      groupName: groupData.name,
      details: wasAssigned
        ? `שינוי שיבוץ באזור #${currentZone.code} (${currentZone.neighborhood}) מקבוצה "${currentZone.groupName}" לקבוצה "${groupData.name}"`
        : `שיבוץ אזור #${currentZone.code} (${currentZone.neighborhood}) לקבוצה "${groupData.name}"`,
      actorEmail,
      createdAt: serverTimestamp(),
    });
  });
}

export async function unassignZone(params: {
  zoneId: string;
  expectedVersion: number;
  actorEmail: string;
}): Promise<void> {
  const firestore = requireDb();
  const { zoneId, expectedVersion, actorEmail } = params;

  const zoneRef = doc(firestore, ZONES_COL, zoneId);
  const logRef = doc(collection(firestore, AUDIT_COL));

  await runTransaction(firestore, async (tx) => {
    const zoneSnap = await tx.get(zoneRef);
    if (!zoneSnap.exists()) {
      throw new Error('האזור המבוקש לא נמצא במערכת.');
    }

    const currentZone = zoneSnap.data() as Zone;
    if (currentZone.version !== expectedVersion) {
      throw new Error(
        'האזור עודכן במקביל על ידי משתמש אחר. הנתונים רועננו אוטומטית, נא לנסות שוב.'
      );
    }

    if (currentZone.status === 'available') {
      return;
    }

    const previousGroup = currentZone.groupName || '';
    tx.update(zoneRef, {
      status: 'available',
      groupId: null,
      groupName: null,
      assignedAt: null,
      assignedBy: null,
      updatedAt: serverTimestamp(),
      version: currentZone.version + 1,
    });

    tx.set(logRef, {
      id: logRef.id,
      action: 'unassign',
      zoneId: currentZone.id,
      zoneCode: currentZone.code,
      neighborhood: currentZone.neighborhood,
      groupName: previousGroup,
      details: `בוטל שיבוץ באזור #${currentZone.code} (${currentZone.neighborhood}) מהקבוצה "${previousGroup}"`,
      actorEmail,
      createdAt: serverTimestamp(),
    });
  });
}
