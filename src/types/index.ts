import type { Timestamp } from 'firebase/firestore';

export type ZoneStatus = 'available' | 'assigned';

export interface Zone {
  id: string;
  code: string;
  sourceRow: number | null;
  page: number | null;
  city: string;
  neighborhood: string;
  neighborhoodZoneNumber: number;
  streetsText: string;
  streetNames: string[];
  households: number;
  status: ZoneStatus;
  groupId: string | null;
  groupName: string | null;
  assignedAt: Timestamp | null;
  assignedBy: string | null;
  updatedAt: Timestamp | null;
  version: number;
}

export interface StudentGroup {
  id: string;
  name: string;
  leaderName: string;
  students: string[];
  studentCount: number;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  createdBy: string;
}

export interface AuditLog {
  id: string;
  action:
    | 'assign'
    | 'reassign'
    | 'unassign'
    | 'create_group'
    | 'update_group'
    | 'delete_group'
    | 'seed_zones'
    | 'import_zones';
  zoneId?: string;
  zoneCode?: string;
  neighborhood?: string;
  groupId?: string;
  groupName?: string;
  details: string;
  actorEmail: string;
  createdAt: Timestamp | null;
}

export interface SeedZoneItem {
  id: string;
  code: string;
  sourceRow: number | null;
  page: number | null;
  city: string;
  neighborhood: string;
  neighborhoodZoneNumber: number;
  streetsText: string;
  streetNames: string[];
  households: number;
}

export interface SeedDataset {
  meta: {
    sourceFile: string;
    totalZones: number;
    totalHouseholds: number;
    totalNeighborhoods: number;
    uniqueStreetNamesCount: number;
    anomaliesCount: number;
    anomalies: string[];
  };
  neighborhoods: {
    name: string;
    zonesCount: number;
    totalHouseholds: number;
  }[];
  zones: SeedZoneItem[];
}

export type AppTab = 'home' | 'assign' | 'dashboard' | 'groups';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
