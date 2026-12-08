export interface PendingPerson {
  firstName: string;
  lastName: string;
  displayName: string;
}

export interface ItemNote {
  text: string;
  userId: number | null;
  userName: string;
  createdAt: string | null;
}

export interface DueGroup {
  key: string;
  dueDate: string | null;
  steps: any[];
}

export function personFromDisplayName(displayName?: string | null): PendingPerson {
  const raw = (displayName || '').trim();
  if (!raw) {
    return { firstName: '', lastName: '', displayName: '' };
  }
  const comma = raw.indexOf(',');
  if (comma >= 0) {
    return {
      firstName: raw.slice(comma + 1).trim(),
      lastName: raw.slice(0, comma).trim(),
      displayName: raw
    };
  }
  const parts = raw.split(/\s+/);
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' '),
    displayName: raw
  };
}

export function localDateKey(value?: string | Date | null): string | null {
  if (value == null || value === '') {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function groupStepsByDueDate(steps: any[]): DueGroup[] {
  const groups = new Map<string, DueGroup>();
  for (const step of steps || []) {
    const key = localDateKey(step?.dueDate) ?? 'none';
    const existing = groups.get(key);
    if (existing) {
      existing.steps.push(step);
    } else {
      groups.set(key, {
        key,
        dueDate: key === 'none' ? null : `${key}T12:00:00`,
        steps: [step]
      });
    }
  }
  return Array.from(groups.values()).sort((left, right) => {
    if (left.key === 'none') {
      return 1;
    }
    if (right.key === 'none') {
      return -1;
    }
    return left.key.localeCompare(right.key);
  });
}

export function comiteSessionId(step: any): number | null {
  const references = step?.references;
  if (references == null || typeof references !== 'string' || references.trim() === '') {
    return null;
  }
  try {
    const root = JSON.parse(references) as Record<string, unknown>;
    const sesion = root?.m_sesiones_comite as Record<string, unknown> | undefined;
    const id = sesion?.id;
    if (typeof id === 'number' && Number.isFinite(id) && id > 0) {
      return id;
    }
    if (typeof id === 'string') {
      const parsed = parseInt(id, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function notesForStep(step: any): ItemNote[] {
  const notes: ItemNote[] = [];
  const legacy = typeof step?.note === 'string' ? step.note.trim() : '';
  if (legacy) {
    notes.push({
      text: legacy,
      userId: step?.creatorId ?? null,
      userName: step?.creatorName || '',
      createdAt: step?.creationDate ?? null
    });
  }
  const references = step?.references;
  if (typeof references !== 'string' || references.trim() === '') {
    return notes;
  }
  try {
    const root = JSON.parse(references) as Record<string, unknown>;
    const extra = Array.isArray(root?.item_notes) ? root.item_notes : [];
    for (const entry of extra) {
      if (entry == null || typeof entry !== 'object') {
        continue;
      }
      const record = entry as Record<string, unknown>;
      const text = typeof record.text === 'string' ? record.text.trim() : '';
      if (!text) {
        continue;
      }
      const userId = typeof record.userId === 'number' ? record.userId : null;
      notes.push({
        text,
        userId,
        userName: typeof record.userName === 'string' ? record.userName : '',
        createdAt: typeof record.createdAt === 'string' ? record.createdAt : null
      });
    }
  } catch {
    return notes;
  }
  return notes;
}
