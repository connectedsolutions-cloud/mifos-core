import { comiteSessionId, groupStepsByDueDate, notesForStep, personFromDisplayName } from './pending-item.logic';

describe('pending item display', () => {
  it('splits a last-name-first display name for the badge', () => {
    expect(personFromDisplayName('ayala, robert')).toEqual({
      firstName: 'robert',
      lastName: 'ayala',
      displayName: 'ayala, robert'
    });
  });

  it('groups open items by due date and leaves undated items last', () => {
    const noon = (year: number, month: number, day: number) => new Date(year, month - 1, day, 12).toISOString();
    const groups = groupStepsByDueDate([
      { id: 1, dueDate: noon(2026, 12, 5) },
      { id: 2 },
      { id: 3, dueDate: noon(2026, 12, 3) },
      { id: 4, dueDate: noon(2026, 12, 3) }]);
    expect(groups.map((group) => group.key)).toEqual([
      '2026-12-03',
      '2026-12-05',
      'none'
    ]);
    expect(groups[0].steps.map((step) => step.id)).toEqual([
      3,
      4
    ]);
  });

  it('reads the legacy note and notes appended on the item', () => {
    const notes = notesForStep({
      note: 'Cheque recibido',
      creatorId: 4,
      creatorName: 'López, María',
      creationDate: '2026-12-02T15:00:00.000Z',
      references: JSON.stringify({
        item_notes: [
          { text: 'Ingresado a bóveda', userId: 9, userName: 'ayala, robert', createdAt: '2026-12-04T16:00:00.000Z' }]
      })
    });
    expect(notes).toEqual([
      {
        text: 'Cheque recibido',
        userId: 4,
        userName: 'López, María',
        createdAt: '2026-12-02T15:00:00.000Z'
      },
      {
        text: 'Ingresado a bóveda',
        userId: 9,
        userName: 'ayala, robert',
        createdAt: '2026-12-04T16:00:00.000Z'
      }
    ]);
  });

  it('reads a comité session id from step references', () => {
    expect(comiteSessionId({ references: JSON.stringify({ m_sesiones_comite: { id: 12 } }) })).toBe(12);
    expect(comiteSessionId({ references: '{}' })).toBeNull();
  });
});
