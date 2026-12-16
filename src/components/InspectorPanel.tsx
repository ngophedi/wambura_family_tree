import { useState, useMemo, useEffect } from 'react';
import {
  X,
  MapPin,
  Calendar,
  Heart,
  Users,
  Pencil,
  Trash2,
  UserPlus,
  UserCircle,
  Lock,
  Link2,
  Unlink,
} from 'lucide-react';
import type { Person } from '../types';
import { getGenderColor, parseYear, isAncestor, type LinkRelation } from '../treeUtils';

interface InspectorPanelProps {
  person: Person | null;
  people: Person[];
  canEdit: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onAddChild: (parentId: string) => void;
  onAddSpouse: (personId: string) => void;
  onAddParent: (childId: string) => void;
  onLinkRelation: (sourceId: string, targetId: string, relation: LinkRelation) => Promise<void> | void;
  onUnlinkRelation: (sourceId: string, targetId: string, relation: LinkRelation) => Promise<void> | void;
  onOpenAuth: () => void;
}

export default function InspectorPanel(props: InspectorPanelProps) {
  const {
    person,
    people,
    canEdit,
    onClose,
    onSelect,
    onEdit,
    onDelete,
    onAddChild,
    onAddSpouse,
    onAddParent,
    onLinkRelation,
    onUnlinkRelation,
    onOpenAuth,
  } = props;

  const [linkPanelOpen, setLinkPanelOpen] = useState(false);
  const [linkRelation, setLinkRelation] = useState<LinkRelation>('parent');
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linking, setLinking] = useState(false);

  // Reset inline link picker when switching selected person
  useEffect(() => {
    setLinkPanelOpen(false);
    setLinkTargetId('');
  }, [person?.id]);

  const linkCandidates = useMemo(() => {
    if (!person) return [];
    return people
      .filter((candidate) => {
        if (candidate.id === person.id) return false;
        if (linkRelation === 'parent') {
          if (person.parents.includes(candidate.id)) return false;
          if (isAncestor(people, person.id, candidate.id)) return false;
          return true;
        }
        if (linkRelation === 'child') {
          if (person.children.includes(candidate.id)) return false;
          if (isAncestor(people, candidate.id, person.id)) return false;
          return true;
        }
        // spouse
        return !person.spouses.includes(candidate.id);
      })
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
  }, [person, people, linkRelation]);

  useEffect(() => {
    if (!linkCandidates.some((c) => c.id === linkTargetId)) {
      setLinkTargetId(linkCandidates[0]?.id ?? '');
    }
  }, [linkCandidates, linkTargetId]);

  if (!person) return null;

  const getP = (id: string) => people.find((p) => p.id === id);

  const parents = person.parents.map((id) => getP(id)).filter(Boolean) as Person[];
  const spouses = person.spouses.map((id) => getP(id)).filter(Boolean) as Person[];
  const children = person.children.map((id) => getP(id)).filter(Boolean) as Person[];

  const siblings = people.filter((p) => {
    if (p.id === person.id) return false;
    return p.parents.some((pid) => person.parents.includes(pid));
  });

  const age = (() => {
    const birthYear = parseYear(person.birthDate);
    if (!birthYear) return null;
    const deathYear = person.deathDate ? parseYear(person.deathDate) : null;
    const endYear = deathYear || new Date().getFullYear();
    return endYear - birthYear;
  })();

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTargetId || linking) return;
    setLinking(true);
    try {
      await onLinkRelation(person.id, linkTargetId, linkRelation);
      setLinkPanelOpen(false);
    } finally {
      setLinking(false);
    }
  };

  return (
    <div className="absolute top-16 right-4 bottom-4 w-80 z-20 glass-panel-light rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-fade-in">
      {/* Header */}
      <div className="relative p-5 pb-4 border-b border-slate-200 dark:border-slate-700/50">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-7 h-7 rounded-lg bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-700/50 dark:hover:bg-slate-600/50 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-4 pr-8">
          {person.avatarUrl ? (
            <img
              src={person.avatarUrl}
              alt={`${person.firstName} ${person.lastName}`}
              className="w-16 h-16 rounded-2xl object-cover shadow-lg flex-shrink-0 border-2"
              style={{ borderColor: getGenderColor(person.gender) }}
            />
          ) : (
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white shadow-lg flex-shrink-0"
              style={{
                background: `linear-gradient(135deg, ${getGenderColor(person.gender)}, ${adjustColor(getGenderColor(person.gender), -40)})`,
              }}
            >
              {person.firstName[0]}
              {person.lastName[0]}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
              {person.firstName} {person.lastName}
            </h2>
            {person.middleName && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{person.middleName}</p>
            )}
            <div className="flex items-center gap-2 mt-1">
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium"
                style={{
                  background: `${getGenderColor(person.gender)}20`,
                  color: getGenderColor(person.gender),
                }}
              >
                {person.gender}
              </span>
              {age !== null && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {person.deathDate ? `Lived ${age} yrs` : `${age} yrs old`}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Details */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Details</h3>

          {person.birthDate && (
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="w-4 h-4 text-sky-500 dark:text-sky-400 flex-shrink-0" />
              <div>
                <span className="text-slate-500 dark:text-slate-400">Born: </span>
                <span className="text-slate-900 dark:text-white">{person.birthDate}</span>
              </div>
            </div>
          )}

          {person.deathDate && (
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="w-4 h-4 text-rose-500 dark:text-rose-400 flex-shrink-0" />
              <div>
                <span className="text-slate-500 dark:text-slate-400">Died: </span>
                <span className="text-slate-900 dark:text-white">{person.deathDate}</span>
              </div>
            </div>
          )}

          {person.birthPlace && (
            <div className="flex items-start gap-3 text-sm">
              <MapPin className="w-4 h-4 text-amber-500 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-500 dark:text-slate-400">Birthplace: </span>
                <span className="text-slate-900 dark:text-white">{person.birthPlace}</span>
              </div>
            </div>
          )}
        </div>

        {person.bio && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Biography</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{person.bio}</p>
          </div>
        )}

        {/* Relations */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Relations</h3>
            {canEdit && people.length > 1 && (
              <button
                type="button"
                onClick={() => setLinkPanelOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 transition-colors"
              >
                <Link2 className="w-3.5 h-3.5" />
                {linkPanelOpen ? 'Close' : 'Link Existing'}
              </button>
            )}
          </div>

          {canEdit && linkPanelOpen && (
            <form
              onSubmit={handleLinkSubmit}
              className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/60 space-y-2.5 animate-fade-in"
            >
              <div className="grid grid-cols-3 gap-1">
                {(['parent', 'spouse', 'child'] as LinkRelation[]).map((rel) => (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => setLinkRelation(rel)}
                    className={`py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                      linkRelation === rel
                        ? 'bg-sky-500 text-white shadow-sm'
                        : 'bg-white/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700/70'
                    }`}
                  >
                    {rel}
                  </button>
                ))}
              </div>

              {linkCandidates.length > 0 ? (
                <>
                  <select
                    aria-label="Select family member to link"
                    value={linkTargetId}
                    onChange={(e) => setLinkTargetId(e.target.value)}
                    className="form-input text-xs !py-1.5"
                  >
                    {linkCandidates.map((c) => (
                      <option key={c.id} value={c.id} className="bg-white dark:bg-slate-900">
                        {c.firstName} {c.lastName}
                        {c.birthDate ? ` (${c.birthDate})` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={!linkTargetId || linking}
                    className="w-full py-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-400 text-white text-xs font-semibold hover:shadow-md disabled:opacity-60 transition-all"
                  >
                    {linking ? 'Linking...' : `Link as ${linkRelation}`}
                  </button>
                </>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                  No eligible people available to link as {linkRelation}.
                </p>
              )}
            </form>
          )}

          {parents.length > 0 && (
            <RelationGroup
              icon={<UserCircle className="w-4 h-4 text-violet-400" />}
              label="Parents"
              people={parents}
              onSelect={onSelect}
              onUnlink={canEdit ? (targetId) => onUnlinkRelation(person.id, targetId, 'parent') : undefined}
            />
          )}

          {spouses.length > 0 && (
            <RelationGroup
              icon={<Heart className="w-4 h-4 text-rose-400" />}
              label="Spouses"
              people={spouses}
              onSelect={onSelect}
              onUnlink={canEdit ? (targetId) => onUnlinkRelation(person.id, targetId, 'spouse') : undefined}
            />
          )}

          {siblings.length > 0 && (
            <RelationGroup
              icon={<Users className="w-4 h-4 text-cyan-400" />}
              label="Siblings"
              people={siblings}
              onSelect={onSelect}
            />
          )}

          {children.length > 0 && (
            <RelationGroup
              icon={<UserPlus className="w-4 h-4 text-emerald-400" />}
              label="Children"
              people={children}
              onSelect={onSelect}
              onUnlink={canEdit ? (targetId) => onUnlinkRelation(person.id, targetId, 'child') : undefined}
            />
          )}

          {parents.length === 0 && spouses.length === 0 && siblings.length === 0 && children.length === 0 && (
            <p className="text-sm text-slate-500 italic">No relations recorded yet.</p>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-700/50 space-y-2">
        {canEdit ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => onAddParent(person.id)}
                className="flex flex-col items-center gap-1 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-300 text-xs transition-colors"
              >
                <UserCircle className="w-4 h-4" />
                Parent
              </button>
              <button
                onClick={() => onAddSpouse(person.id)}
                className="flex flex-col items-center gap-1 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-300 text-xs transition-colors"
              >
                <Heart className="w-4 h-4" />
                Spouse
              </button>
              <button
                onClick={() => onAddChild(person.id)}
                className="flex flex-col items-center gap-1 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-300 text-xs transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                Child
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onEdit(person.id)}
                className="flex items-center justify-center gap-2 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 dark:bg-sky-500/20 dark:hover:bg-sky-500/30 text-sky-700 dark:text-sky-300 text-sm font-medium transition-colors"
              >
                <Pencil className="w-4 h-4" />
                Edit
              </button>
              <button
                onClick={() => onDelete(person.id)}
                className="flex items-center justify-center gap-2 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-medium transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-700/60 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            Sign in as an editor to modify
          </button>
        )}
      </div>
    </div>
  );
}

function RelationGroup({
  icon,
  label,
  people,
  onSelect,
  onUnlink,
}: {
  icon: React.ReactNode;
  label: string;
  people: Person[];
  onSelect: (id: string) => void;
  onUnlink?: (targetId: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
        {icon}
        <span className="font-medium">{label}</span>
        <span className="text-xs text-slate-500">({people.length})</span>
      </div>
      <div className="space-y-1 pl-6">
        {people.map((p) => (
          <div
            key={p.id}
            className="flex items-center gap-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/40 transition-colors group"
          >
            <button
              type="button"
              onClick={() => onSelect(p.id)}
              className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left"
            >
              {p.avatarUrl ? (
                <img
                  src={p.avatarUrl}
                  alt={`${p.firstName} ${p.lastName}`}
                  className="w-6 h-6 rounded-full object-cover flex-shrink-0 border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
                  style={{ background: getGenderColor(p.gender) }}
                >
                  {p.firstName[0]}
                  {p.lastName[0]}
                </div>
              )}
              <span className="text-sm text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white truncate">
                {p.firstName} {p.lastName}
              </span>
            </button>
            {onUnlink && (
              <button
                type="button"
                onClick={() => onUnlink(p.id)}
                title={`Unlink ${p.firstName} ${p.lastName}`}
                aria-label={`Unlink ${p.firstName} ${p.lastName}`}
                className="p-1.5 mr-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 opacity-70 group-hover:opacity-100 transition-all"
              >
                <Unlink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function adjustColor(hex: string, amount: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
