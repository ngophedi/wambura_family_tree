import type { Person, NodePosition } from './types';

export function parseYear(value: string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;

  const yearMatch = text.match(/^(\d{4})$/);
  if (yearMatch) {
    const year = Number(yearMatch[1]);
    return year >= 1 && year <= 3000 ? year : null;
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    return year >= 1 && year <= 3000 ? year : null;
  }

  const embeddedYear = text.match(/\b(1\d{3}|2\d{3})\b/);
  return embeddedYear ? Number(embeddedYear[1]) : null;
}

export function getInitials(person: Person): string {
  return `${person.firstName ? person.firstName[0] : ''}${person.lastName ? person.lastName[0] : ''}`;
}

export function getGenderColor(gender: string): string {
  return gender === 'female' ? '#ec4899' : gender === 'male' ? '#0ea5e9' : '#a855f7';
}

export function getLineageMap(people: Person[]): { bloodline: Set<string>; marriedInSpouses: Set<string> } {
  const bloodline = new Set<string>();
  const marriedInSpouses = new Set<string>();

  const getPerson = (id: string) => people.find((p) => p.id === id);

  const roots = people.filter((p) => !p.parents || p.parents.length === 0);
  const queue: string[] = [];
  roots.forEach((r) => {
    bloodline.add(r.id);
    queue.push(r.id);
  });

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const person = getPerson(currentId);
    if (person && person.children) {
      person.children.forEach((childId) => {
        if (!bloodline.has(childId)) {
          bloodline.add(childId);
          queue.push(childId);
        }
      });
    }
  }

  people.forEach((p) => {
    if (!bloodline.has(p.id)) {
      const isSpouseToBloodline = p.spouses && p.spouses.some((sid) => bloodline.has(sid));
      const hasParentsInTree = p.parents && p.parents.some((pid) => getPerson(pid));
      if (isSpouseToBloodline && !hasParentsInTree) {
        marriedInSpouses.add(p.id);
      } else {
        bloodline.add(p.id);
      }
    }
  });

  return { bloodline, marriedInSpouses };
}

export function getVisiblePeople(people: Person[], hideSpouses: boolean): Person[] {
  if (!hideSpouses) return people;
  const { marriedInSpouses } = getLineageMap(people);
  // Only hide married-in spouses that are NOT first generation (i.e. they have no parents in tree)
  // marriedInSpouses already only includes people with no parents in tree, so all are eligible to hide
  return people.filter((p) => !marriedInSpouses.has(p.id));
}

export interface LayoutOptions {
  nodeWidth: number;
  nodeHeight: number;
  levelHeight: number;
  layoutSpacingMode: 'normal' | 'compact';
}

export function calculateLayout(
  people: Person[],
  hideSpouses: boolean,
  options: LayoutOptions
): Map<string, NodePosition> {
  const nodePositions = new Map<string, NodePosition>();
  const activePeople = getVisiblePeople(people, hideSpouses);
  if (activePeople.length === 0) return nodePositions;

  const activeIds = new Set(activePeople.map((p) => p.id));
  const getP = (id: string) => activePeople.find((p) => p.id === id);

  const levels = new Map<string, number>();
  activePeople.forEach((p) => levels.set(p.id, 0));

  let changed = true;
  let maxPasses = activePeople.length + 10;
  while (changed && maxPasses > 0) {
    changed = false;
    maxPasses--;

    activePeople.forEach((p) => {
      const currentLvl = levels.get(p.id) || 0;

      if (p.spouses && p.spouses.length > 0) {
        p.spouses.forEach((sid) => {
          if (activeIds.has(sid)) {
            const spouseLvl = levels.get(sid) || 0;
            if (spouseLvl !== currentLvl) {
              const maxLvl = Math.max(currentLvl, spouseLvl);
              if (levels.get(p.id) !== maxLvl) {
                levels.set(p.id, maxLvl);
                changed = true;
              }
              if (levels.get(sid) !== maxLvl) {
                levels.set(sid, maxLvl);
                changed = true;
              }
            }
          }
        });
      }

      if (p.children && p.children.length > 0) {
        const parentLvl = levels.get(p.id) || 0;
        const requiredChildLvl = parentLvl + 1;
        p.children.forEach((cid) => {
          if (activeIds.has(cid)) {
            const childLvl = levels.get(cid) || 0;
            if (childLvl < requiredChildLvl) {
              levels.set(cid, requiredChildLvl);
              changed = true;
            }
          }
        });
      }
    });
  }

  const roots = activePeople.filter((p) => !p.parents || !p.parents.some((pid) => activeIds.has(pid)));

  const isCompact = options.layoutSpacingMode === 'compact';
  const nodeW = options.nodeWidth;
  const spouseGap = isCompact ? 30 : 45;
  const siblingGap = isCompact ? 210 : 250;
  const vertGap = isCompact ? 150 : 180;

  const positioned = new Set<string>();
  const coords = new Map<string, number>();

  const positionBranch = (personId: string, preferredCenterX: number) => {
    const person = getP(personId);
    if (!person || positioned.has(personId)) return;

    const spouseId = person.spouses && person.spouses.length > 0 ? person.spouses.find((sid) => activeIds.has(sid)) ?? null : null;
    const spouse = spouseId ? getP(spouseId) : null;

    let coupleCenterX = preferredCenterX;

    if (spouse && !positioned.has(spouseId!)) {
      const leftX = preferredCenterX - (nodeW + spouseGap) / 2;
      const rightX = preferredCenterX + (nodeW + spouseGap) / 2;
      coords.set(personId, leftX);
      coords.set(spouseId!, rightX);
      positioned.add(personId);
      positioned.add(spouseId!);
      coupleCenterX = preferredCenterX;
    } else {
      coords.set(personId, preferredCenterX);
      positioned.add(personId);
    }

    let children = person.children ? person.children.filter((cid) => activeIds.has(cid)) : [];
    if (spouse && spouse.children) {
      spouse.children.forEach((cid) => {
        if (activeIds.has(cid) && !children.includes(cid)) children.push(cid);
      });
    }

    children.sort((a, b) => {
      const pa = getP(a);
      const pb = getP(b);
      const ya = parseYear(pa?.birthDate) || 0;
      const yb = parseYear(pb?.birthDate) || 0;
      return ya - yb;
    });

    if (children.length > 0) {
      const numChildren = children.length;
      const totalSiblingWidth = (numChildren - 1) * siblingGap;
      const startChildX = coupleCenterX - totalSiblingWidth / 2;

      children.forEach((childId, idx) => {
        const childX = startChildX + idx * siblingGap;
        positionBranch(childId, childX);
      });
    }
  };

  let currentRootX = 0;
  roots.forEach((root) => {
    if (!positioned.has(root.id)) {
      positionBranch(root.id, currentRootX);
      currentRootX += 500;
    }
  });

  activePeople.forEach((p) => {
    if (!positioned.has(p.id)) {
      positionBranch(p.id, currentRootX);
      currentRootX += siblingGap;
    }
  });

  const levelGroups = new Map<number, string[]>();
  levels.forEach((lvl, id) => {
    if (!levelGroups.has(lvl)) levelGroups.set(lvl, []);
    levelGroups.get(lvl)!.push(id);
  });

  const minDistance = isCompact ? 200 : 230;

  levelGroups.forEach((members) => {
    members.sort((a, b) => (coords.get(a) || 0) - (coords.get(b) || 0));

    for (let i = 1; i < members.length; i++) {
      const prevId = members[i - 1];
      const currId = members[i];
      const prevX = coords.get(prevId) || 0;
      const currX = coords.get(currId) || 0;

      if (currX - prevX < minDistance) {
        const shift = minDistance - (currX - prevX);
        for (let j = i; j < members.length; j++) {
          coords.set(members[j], (coords.get(members[j]) || 0) + shift);
        }
      }
    }
  });

  activePeople.forEach((p) => {
    const lvl = levels.get(p.id) || 0;
    const x = coords.get(p.id) || 0;
    const y = lvl * vertGap;
    nodePositions.set(p.id, { x, y, level: lvl });
  });

  return nodePositions;
}

export type LinkRelation = 'parent' | 'spouse' | 'child';

/** Returns true if `candidateAncestorId` is an ancestor of `personId`. */
export function isAncestor(people: Person[], candidateAncestorId: string, personId: string): boolean {
  const byId = new Map(people.map((p) => [p.id, p]));
  const visited = new Set<string>();
  const stack = [...(byId.get(personId)?.parents ?? [])];

  while (stack.length > 0) {
    const currentId = stack.pop()!;
    if (currentId === candidateAncestorId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const parent = byId.get(currentId);
    if (parent?.parents) {
      stack.push(...parent.parents);
    }
  }
  return false;
}

/**
 * Computes bidirectional updates to link `targetId` as a `relation` of `sourceId`.
 * Example: relation === 'parent' means `targetId` becomes a parent of `sourceId`.
 */
export function computeLinkUpdates(
  people: Person[],
  sourceId: string,
  targetId: string,
  relation: LinkRelation
): { updated: Person[]; error?: string } {
  if (sourceId === targetId) {
    return { updated: [], error: 'Cannot link a person to themselves' };
  }

  const source = people.find((p) => p.id === sourceId);
  const target = people.find((p) => p.id === targetId);
  if (!source || !target) {
    return { updated: [], error: 'Person not found' };
  }

  if (relation === 'parent') {
    if (source.parents.includes(targetId)) {
      return { updated: [], error: 'Already linked as parent' };
    }
    if (isAncestor(people, sourceId, targetId)) {
      return { updated: [], error: 'Cannot link a descendant as a parent' };
    }
    return {
      updated: [
        { ...source, parents: [...new Set([...source.parents, targetId])] },
        { ...target, children: [...new Set([...target.children, sourceId])] },
      ],
    };
  }

  if (relation === 'child') {
    if (source.children.includes(targetId)) {
      return { updated: [], error: 'Already linked as child' };
    }
    if (isAncestor(people, targetId, sourceId)) {
      return { updated: [], error: 'Cannot link an ancestor as a child' };
    }
    return {
      updated: [
        { ...source, children: [...new Set([...source.children, targetId])] },
        { ...target, parents: [...new Set([...target.parents, sourceId])] },
      ],
    };
  }

  // spouse
  if (source.spouses.includes(targetId)) {
    return { updated: [], error: 'Already linked as spouse' };
  }
  return {
    updated: [
      { ...source, spouses: [...new Set([...source.spouses, targetId])] },
      { ...target, spouses: [...new Set([...target.spouses, sourceId])] },
    ],
  };
}

/**
 * Computes bidirectional updates to remove `targetId` as a `relation` of `sourceId`.
 */
export function computeUnlinkUpdates(
  people: Person[],
  sourceId: string,
  targetId: string,
  relation: LinkRelation
): Person[] {
  const source = people.find((p) => p.id === sourceId);
  const target = people.find((p) => p.id === targetId);
  if (!source || !target) return [];

  if (relation === 'parent') {
    return [
      { ...source, parents: source.parents.filter((id) => id !== targetId) },
      { ...target, children: target.children.filter((id) => id !== sourceId) },
    ];
  }

  if (relation === 'child') {
    return [
      { ...source, children: source.children.filter((id) => id !== targetId) },
      { ...target, parents: target.parents.filter((id) => id !== sourceId) },
    ];
  }

  // spouse
  return [
    { ...source, spouses: source.spouses.filter((id) => id !== targetId) },
    { ...target, spouses: target.spouses.filter((id) => id !== sourceId) },
  ];
}
