import * as XLSX from 'xlsx';
import type { SeedZoneItem, StudentGroup, Zone } from '../types';

export function formatTimestampHe(ts: Zone['assignedAt'] | null | undefined): string {
  if (!ts) return '—';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date();
    return new Intl.DateTimeFormat('he-IL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '—';
  }
}

export function buildExportRows(
  zones: Zone[],
  groupsById: Record<string, StudentGroup>
) {
  return zones.map((z) => {
    const group = z.groupId ? groupsById[z.groupId] : undefined;
    return {
      'קוד אזור': z.code,
      'שכונה': z.neighborhood,
      'מספר אזור בשכונה': z.neighborhoodZoneNumber,
      'רחובות וטווח כתובות': z.streetsText,
      "מס' בתי אב": z.households,
      'סטטוס': z.status === 'assigned' ? 'משובץ' : 'פנוי',
      'שם הקבוצה': group?.name || z.groupName || '',
      'ראש הקבוצה': group?.leaderName || '',
      'מספר תלמידים': group ? group.studentCount : '',
      'שמות התלמידים': group ? group.students.join(', ') : '',
      'מועד השיבוץ': formatTimestampHe(z.assignedAt),
      'שובץ על ידי': z.assignedBy || '',
    };
  });
}

export function exportToCsv(
  zones: Zone[],
  groupsById: Record<string, StudentGroup>,
  filename = 'hatrama-nahariya-report.csv'
) {
  const rows = buildExportRows(zones, groupsById);
  if (rows.length === 0) return;

  const headers = Object.keys(rows[0]);
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((row) =>
      headers.map((h) => escapeCsv(row[h as keyof typeof row])).join(',')
    ),
  ];

  // UTF-8 BOM so Hebrew opens cleanly in Microsoft Excel
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToExcel(
  zones: Zone[],
  groupsById: Record<string, StudentGroup>,
  filename = 'hatrama-nahariya-report.xlsx'
) {
  const rows = buildExportRows(zones, groupsById);
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  if (!wb.Workbook) wb.Workbook = {};
  wb.Workbook.Views = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws, 'שיבוץ אזורים');
  XLSX.writeFile(wb, filename);
}

export async function parseExcelOrCsvFile(file: File): Promise<SeedZoneItem[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('הקובץ אינו מכיל גיליונות נתונים.');
  }
  const sheet = wb.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  const nbCounters: Record<string, number> = {};
  const parsed: SeedZoneItem[] = [];

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    const neighborhood = String(
      row['שכונה'] ?? row['neighborhood'] ?? ''
    ).trim();
    const streetsText = String(
      row['רחובות ומספרי בתים'] ??
        row['רחובות'] ??
        row['streetsText'] ??
        row['streets'] ??
        ''
    ).trim();
    const city = String(row['עיר'] ?? row['city'] ?? 'נהריה').trim();
    const householdsRaw = row["מס' בתי אב"] ?? row['בתי אב'] ?? row['households'] ?? 0;
    const households = Math.max(0, Number.parseInt(String(householdsRaw), 10) || 0);
    const pageRaw = row['עמוד'] ?? row['page'] ?? null;
    const page = pageRaw !== null && pageRaw !== '' ? Number(pageRaw) || null : null;

    if (!neighborhood && !streetsText) continue;
    if (streetsText.includes('סה"כ')) continue;

    nbCounters[neighborhood] = (nbCounters[neighborhood] || 0) + 1;
    const num = parsed.length + 1;
    const code = String(num).padStart(3, '0');
    const streetNames = Array.from(
      new Set(
        streetsText
          .split(';')
          .map((s) =>
            s
              .replace(/\(.*?\)/g, '')
              .replace(/\d.*$/, '')
              .trim()
          )
          .filter(Boolean)
      )
    );

    parsed.push({
      id: `zone-${code}`,
      code,
      sourceRow: i + 2,
      page,
      city: city || 'נהריה',
      neighborhood: neighborhood || 'ללא שכונה',
      neighborhoodZoneNumber: nbCounters[neighborhood] || 1,
      streetsText,
      streetNames,
      households,
    });
  }

  return parsed;
}
