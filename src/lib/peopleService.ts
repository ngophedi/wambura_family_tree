import { supabase } from './supabase';
import type { Gender, Person, UserProfile, UserRole } from '../types';

interface PersonRow {
  id: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  gender: string;
  birth_date: string | null;
  death_date: string | null;
  birth_place: string | null;
  avatar_url: string | null;
  bio: string | null;
  parents: string[] | null;
  spouses: string[] | null;
  children: string[] | null;
  updated_by?: string | null;
}

function rowToPerson(row: PersonRow): Person {
  const gender: Gender =
    row.gender === 'male' || row.gender === 'female' || row.gender === 'other'
      ? row.gender
      : 'other';

  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    middleName: row.middle_name ?? '',
    gender,
    birthDate: row.birth_date ?? '',
    deathDate: row.death_date ?? '',
    birthPlace: row.birth_place ?? '',
    avatarUrl: row.avatar_url ?? '',
    bio: row.bio ?? '',
    parents: row.parents ?? [],
    spouses: row.spouses ?? [],
    children: row.children ?? [],
  };
}

function personToRow(person: Person, userId?: string): PersonRow {
  return {
    id: person.id,
    first_name: person.firstName.trim(),
    last_name: person.lastName.trim(),
    middle_name: person.middleName?.trim() ?? '',
    gender: person.gender,
    birth_date: person.birthDate?.trim() ?? '',
    death_date: person.deathDate?.trim() ?? '',
    birth_place: person.birthPlace?.trim() ?? '',
    avatar_url: person.avatarUrl?.trim() ?? '',
    bio: person.bio?.trim() ?? '',
    parents: person.parents ?? [],
    spouses: person.spouses ?? [],
    children: person.children ?? [],
    ...(userId ? { updated_by: userId } : {}),
  };
}

export async function fetchPeople(): Promise<Person[]> {
  const { data, error } = await supabase
    .from('people')
    .select(
      'id, first_name, last_name, middle_name, gender, birth_date, death_date, birth_place, avatar_url, bio, parents, spouses, children'
    )
    .order('created_at', { ascending: true });

  if (error) throw error;
  return ((data ?? []) as PersonRow[]).map(rowToPerson);
}

export async function upsertPeople(people: Person[], userId?: string): Promise<void> {
  if (people.length === 0) return;
  const rows = people.map((p) => personToRow(p, userId));
  const { error } = await supabase.from('people').upsert(rows, { onConflict: 'id' });
  if (error) throw error;
}

export async function deletePersonAndUpdateRelatives(
  personId: string,
  updatedRelatives: Person[],
  userId?: string
): Promise<void> {
  if (updatedRelatives.length > 0) {
    await upsertPeople(updatedRelatives, userId);
  }
  const { error } = await supabase.from('people').delete().eq('id', personId);
  if (error) throw error;
}

export async function replaceAllPeople(
  incomingPeople: Person[],
  existingIds: string[],
  userId?: string
): Promise<void> {
  if (incomingPeople.length > 0) {
    await upsertPeople(incomingPeople, userId);
  }

  const incomingSet = new Set(incomingPeople.map((p) => p.id));
  const idsToDelete = existingIds.filter((id) => !incomingSet.has(id));
  if (idsToDelete.length > 0) {
    const { error } = await supabase.from('people').delete().in('id', idsToDelete);
    if (error) throw error;
  }
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const role: UserRole =
    data.role === 'admin' || data.role === 'editor' || data.role === 'viewer'
      ? data.role
      : 'viewer';

  return {
    id: data.id,
    email: data.email ?? '',
    fullName: data.full_name ?? '',
    role,
  };
}
