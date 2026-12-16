export type Theme = 'dark' | 'light';

export type Gender = 'male' | 'female' | 'other';

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  gender: Gender;
  birthDate: string;
  deathDate?: string;
  birthPlace?: string;
  avatarUrl?: string;
  bio?: string;
  parents: string[];
  spouses: string[];
  children: string[];
}

export interface NodePosition {
  x: number;
  y: number;
  level: number;
}

export interface UnionHitArea {
  x: number;
  y: number;
  r: number;
  parentIds: string[];
}

export type RelationType = 'parent' | 'spouse' | 'sibling' | 'child' | 'union' | '';
