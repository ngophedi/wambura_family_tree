import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import type { User } from '@supabase/supabase-js';
import { Loader2, LogIn } from 'lucide-react';
import TreeCanvas, { type TreeCanvasHandle } from './components/TreeCanvas';
import Header from './components/Header';
import InspectorPanel from './components/InspectorPanel';
import PersonModal from './components/PersonModal';
import ConfirmModal from './components/ConfirmModal';
import AuthModal from './components/AuthModal';
import Toast, { type ToastData, type ToastType } from './components/Toast';
import Toolbar from './components/Toolbar';
import {
  calculateLayout,
  computeLinkUpdates,
  computeUnlinkUpdates,
  type LinkRelation,
} from './treeUtils';
import { supabase } from './lib/supabase';
import {
  fetchPeople,
  fetchUserProfile,
  upsertPeople,
  deletePersonAndUpdateRelatives,
  replaceAllPeople,
} from './lib/peopleService';
import { deleteAvatarFromStorage } from './lib/storageService';
import type { Person, Theme, UserProfile } from './types';

const NODE_WIDTH = 180;
const NODE_HEIGHT = 90;
const THEME_STORAGE_KEY = 'kintree-theme';

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [people, setPeople] = useState<Person[]>([]);
  const [loadingTree, setLoadingTree] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hideSpouses, setHideSpouses] = useState(false);
  const [layoutSpacingMode, setLayoutSpacingMode] = useState<'normal' | 'compact'>('normal');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalState, setModalState] = useState<{
    mode: 'add' | 'edit';
    person: Person | null;
    relationType: string;
    relationTargetId: string | null;
  } | null>(null);
  const [confirmState, setConfirmState] = useState<{ personId: string; personName: string } | null>(null);
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const canvasRef = useRef<TreeCanvasHandle>(null);

  const canEdit = profile?.role === 'admin' || profile?.role === 'editor';

  const positions = useMemo(
    () =>
      calculateLayout(people, hideSpouses, {
        nodeWidth: NODE_WIDTH,
        nodeHeight: NODE_HEIGHT,
        levelHeight: 180,
        layoutSpacingMode,
      }),
    [people, hideSpouses, layoutSpacingMode]
  );

  const selectedPerson = useMemo(
    () => people.find((p) => p.id === selectedId) ?? null,
    [people, selectedId]
  );

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return people.filter(
      (p) =>
        `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) ||
        (p.birthPlace?.toLowerCase().includes(q) ?? false)
    );
  }, [searchQuery, people]);

  const showToast = useCallback((type: ToastType, message: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, message }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync Tailwind dark class and persist theme preference
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Load family tree from Supabase on mount
  const loadPeople = useCallback(async () => {
    setLoadingTree(true);
    try {
      const data = await fetchPeople();
      setPeople(data);
      setTimeout(() => {
        canvasRef.current?.fitToScreen();
      }, 100);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load family tree';
      showToast('error', msg);
    } finally {
      setLoadingTree(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadPeople();
  }, [loadPeople]);

  // Sync Supabase Auth session and user profile/role
  useEffect(() => {
    let active = true;

    const loadProfileForUser = async (currentUser: User | null) => {
      if (!currentUser) {
        if (active) setProfile(null);
        return;
      }
      try {
        const p = await fetchUserProfile(currentUser.id);
        if (active) setProfile(p);
      } catch {
        if (active) setProfile(null);
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      void loadProfileForUser(currentUser);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      void loadProfileForUser(currentUser);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Refit when spouse visibility changes
  useEffect(() => {
    canvasRef.current?.fitToScreen();
  }, [hideSpouses]);

  const handleSelect = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) {
      canvasRef.current?.centerOnNode(id);
    }
  }, []);

  const handleSearchResultClick = useCallback((id: string) => {
    setSelectedId(id);
    canvasRef.current?.centerOnNode(id);
    setSearchQuery('');
  }, []);

  const generateId = () => `p${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  const requireEditor = useCallback(() => {
    if (canEdit) return true;
    if (!user) {
      setAuthModalOpen(true);
      showToast('info', 'Please sign in with an editor account to make changes');
    } else {
      showToast('error', 'Your account has view-only access. Ask an admin for editor permissions.');
    }
    return false;
  }, [canEdit, user, showToast]);

  const handleAddPerson = useCallback(() => {
    if (!requireEditor()) return;
    setModalState({ mode: 'add', person: null, relationType: '', relationTargetId: null });
  }, [requireEditor]);

  const handleAddChild = useCallback(
    (parentId: string) => {
      if (!requireEditor()) return;
      setModalState({ mode: 'add', person: null, relationType: 'child', relationTargetId: parentId });
    },
    [requireEditor]
  );

  const handleAddSpouse = useCallback(
    (personId: string) => {
      if (!requireEditor()) return;
      setModalState({ mode: 'add', person: null, relationType: 'spouse', relationTargetId: personId });
    },
    [requireEditor]
  );

  const handleAddParent = useCallback(
    (childId: string) => {
      if (!requireEditor()) return;
      setModalState({ mode: 'add', person: null, relationType: 'parent', relationTargetId: childId });
    },
    [requireEditor]
  );

  const handleEditPerson = useCallback(
    (id: string) => {
      if (!requireEditor()) return;
      const person = people.find((p) => p.id === id);
      if (person) {
        setModalState({ mode: 'edit', person, relationType: '', relationTargetId: null });
      }
    },
    [people, requireEditor]
  );

  const handleDeletePerson = useCallback(
    (id: string) => {
      if (!requireEditor()) return;
      const person = people.find((p) => p.id === id);
      if (person) {
        setConfirmState({ personId: id, personName: `${person.firstName} ${person.lastName}` });
      }
    },
    [people, requireEditor]
  );

  const handleSavePerson = useCallback(
    async (person: Person) => {
      if (!requireEditor()) return;

      const currentModal = modalState;
      setModalState(null);

      try {
        if (currentModal?.mode === 'edit') {
          const previousAvatar = people.find((p) => p.id === person.id)?.avatarUrl ?? '';
          await upsertPeople([person], user?.id);
          setPeople((prev) => prev.map((p) => (p.id === person.id ? person : p)));
          if (previousAvatar && previousAvatar !== (person.avatarUrl ?? '')) {
            void deleteAvatarFromStorage(previousAvatar);
          }
          showToast('success', `${person.firstName} ${person.lastName} updated`);
          return;
        }

        const newId = generateId();
        const newPerson: Person = { ...person, id: newId };
        const modifiedRelatives: Person[] = [];

        if (currentModal?.relationType && currentModal.relationTargetId) {
          const targetId = currentModal.relationTargetId;
          const relType = currentModal.relationType;
          const target = people.find((p) => p.id === targetId);

          if (relType === 'child') {
            newPerson.parents = [targetId];
            if (target?.spouses && target.spouses.length > 0) {
              newPerson.parents = [targetId, target.spouses[0]];
            }
          } else if (relType === 'spouse') {
            newPerson.spouses = [targetId];
            const targetChildren = target?.children ?? [];
            newPerson.children = [...targetChildren];
          } else if (relType === 'parent') {
            newPerson.children = [targetId];
          }

          people.forEach((p) => {
            if (relType === 'child' && p.id === targetId) {
              modifiedRelatives.push({ ...p, children: [...new Set([...p.children, newId])] });
            } else if (relType === 'child' && target?.spouses.includes(p.id)) {
              modifiedRelatives.push({ ...p, children: [...new Set([...p.children, newId])] });
            } else if (relType === 'spouse' && p.id === targetId) {
              modifiedRelatives.push({ ...p, spouses: [...new Set([...p.spouses, newId])] });
            } else if (relType === 'parent' && p.id === targetId) {
              modifiedRelatives.push({ ...p, parents: [...new Set([...p.parents, newId])] });
            }
          });
        }

        await upsertPeople([newPerson, ...modifiedRelatives], user?.id);

        const modifiedMap = new Map(modifiedRelatives.map((r) => [r.id, r]));
        setPeople((prev) => [...prev.map((p) => modifiedMap.get(p.id) ?? p), newPerson]);
        showToast('success', `${person.firstName} ${person.lastName} added`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save changes';
        showToast('error', `Save failed: ${msg}`);
      }
    },
    [modalState, people, requireEditor, showToast, user?.id]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!confirmState) return;
    if (!requireEditor()) return;

    const { personId, personName } = confirmState;
    setConfirmState(null);

    const updatedRelatives: Person[] = [];
    const remaining: Person[] = [];

    people.forEach((p) => {
      if (p.id === personId) return;
      const hadRef =
        p.parents.includes(personId) ||
        p.spouses.includes(personId) ||
        p.children.includes(personId);
      if (hadRef) {
        const cleaned: Person = {
          ...p,
          parents: p.parents.filter((id) => id !== personId),
          spouses: p.spouses.filter((id) => id !== personId),
          children: p.children.filter((id) => id !== personId),
        };
        updatedRelatives.push(cleaned);
        remaining.push(cleaned);
      } else {
        remaining.push(p);
      }
    });

    const deletedPerson = people.find((p) => p.id === personId);

    try {
      await deletePersonAndUpdateRelatives(personId, updatedRelatives, user?.id);
      if (deletedPerson?.avatarUrl) {
        void deleteAvatarFromStorage(deletedPerson.avatarUrl);
      }
      setPeople(remaining);
      setSelectedId(null);
      showToast('info', `${personName} removed from tree`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete person';
      showToast('error', `Delete failed: ${msg}`);
    }
  }, [confirmState, people, requireEditor, showToast, user?.id]);

  const handleLinkRelation = useCallback(
    async (sourceId: string, targetId: string, relation: LinkRelation) => {
      if (!requireEditor()) return;

      const { updated, error } = computeLinkUpdates(people, sourceId, targetId, relation);
      if (error || updated.length === 0) {
        showToast('error', error ?? 'Unable to link relationship');
        return;
      }

      try {
        await upsertPeople(updated, user?.id);
        const updatedMap = new Map(updated.map((p) => [p.id, p]));
        setPeople((prev) => prev.map((p) => updatedMap.get(p.id) ?? p));
        const target = people.find((p) => p.id === targetId);
        showToast(
          'success',
          `Linked ${target ? `${target.firstName} ${target.lastName}` : 'member'} as ${relation}`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to link relationship';
        showToast('error', `Link failed: ${msg}`);
      }
    },
    [people, requireEditor, showToast, user?.id]
  );

  const handleUnlinkRelation = useCallback(
    async (sourceId: string, targetId: string, relation: LinkRelation) => {
      if (!requireEditor()) return;

      const updated = computeUnlinkUpdates(people, sourceId, targetId, relation);
      if (updated.length === 0) return;

      try {
        await upsertPeople(updated, user?.id);
        const updatedMap = new Map(updated.map((p) => [p.id, p]));
        setPeople((prev) => prev.map((p) => updatedMap.get(p.id) ?? p));
        const target = people.find((p) => p.id === targetId);
        showToast(
          'info',
          `Unlinked ${target ? `${target.firstName} ${target.lastName}` : 'member'}`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to unlink relationship';
        showToast('error', `Unlink failed: ${msg}`);
      }
    },
    [people, requireEditor, showToast, user?.id]
  );

  const handleExport = useCallback(() => {
    const data = JSON.stringify(people, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kintree-export.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Tree exported as JSON');
  }, [people, showToast]);

  const handleImport = useCallback(
    (file: File) => {
      if (!requireEditor()) return;

      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = JSON.parse(e.target?.result as string);
          if (!Array.isArray(data)) throw new Error('Invalid format');
          const imported = data as Person[];
          await replaceAllPeople(
            imported,
            people.map((p) => p.id),
            user?.id
          );
          setPeople(imported);
          setSelectedId(null);
          showToast('success', `Imported ${imported.length} people into Supabase`);
          setTimeout(() => canvasRef.current?.fitToScreen(), 200);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'invalid JSON file';
          showToast('error', `Failed to import: ${msg}`);
        }
      };
      reader.readAsText(file);
    },
    [people, requireEditor, showToast, user?.id]
  );

  const handleSignOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    showToast('info', 'Signed out');
  }, [showToast]);

  const handleZoomIn = useCallback(() => {
    const canvas = document.querySelector('canvas');
    if (canvas) {
      const wheelEvent = new WheelEvent('wheel', { deltaY: -100, bubbles: true });
      canvas.dispatchEvent(wheelEvent);
    }
  }, []);

  const handleZoomOut = useCallback(() => {
    const canvas = document.querySelector('canvas');
    if (canvas) {
      const wheelEvent = new WheelEvent('wheel', { deltaY: 100, bubbles: true });
      canvas.dispatchEvent(wheelEvent);
    }
  }, []);

  return (
    <div className="fixed inset-0 bg-slate-50 dark:bg-slate-950 grid-bg overflow-hidden transition-colors duration-200">
      <TreeCanvas
        ref={canvasRef}
        theme={theme}
        canEdit={canEdit}
        people={people}
        positions={positions}
        selectedId={selectedId}
        hoveredId={hoveredId}
        hideSpouses={hideSpouses}
        highlightSet={null}
        onSelect={handleSelect}
        onHover={setHoveredId}
        onAddChild={handleAddChild}
        onAddSpouse={handleAddSpouse}
        onAddParent={handleAddParent}
        onEditPerson={handleEditPerson}
        onDeletePerson={handleDeletePerson}
        nodeWidth={NODE_WIDTH}
        nodeHeight={NODE_HEIGHT}
      />

      <Header
        people={people}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchResults={searchResults}
        onSearchResultClick={handleSearchResultClick}
        onAddPerson={handleAddPerson}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        userEmail={user?.email ?? null}
        userRole={profile?.role ?? null}
        canEdit={canEdit}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <Toolbar
        canEdit={canEdit}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitToScreen={() => canvasRef.current?.fitToScreen()}
        hideSpouses={hideSpouses}
        onToggleHideSpouses={() => setHideSpouses((v) => !v)}
        layoutSpacingMode={layoutSpacingMode}
        onToggleLayoutSpacing={() =>
          setLayoutSpacingMode((m) => (m === 'normal' ? 'compact' : 'normal'))
        }
        onExport={handleExport}
        onImport={handleImport}
      />

      {selectedPerson && (
        <InspectorPanel
          person={selectedPerson}
          people={people}
          canEdit={canEdit}
          onClose={() => setSelectedId(null)}
          onSelect={handleSelect}
          onEdit={handleEditPerson}
          onDelete={handleDeletePerson}
          onAddChild={handleAddChild}
          onAddSpouse={handleAddSpouse}
          onAddParent={handleAddParent}
          onLinkRelation={handleLinkRelation}
          onUnlinkRelation={handleUnlinkRelation}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      )}

      {modalState && (
        <PersonModal
          initialPerson={modalState.person}
          mode={modalState.mode}
          onClose={() => setModalState(null)}
          onSave={handleSavePerson}
        />
      )}

      {confirmState && (
        <ConfirmModal
          title="Delete Person"
          message={`Are you sure you want to remove ${confirmState.personName} from the tree? This will also remove all their connections.`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmState(null)}
        />
      )}

      {authModalOpen && (
        <AuthModal
          onClose={() => setAuthModalOpen(false)}
          onSuccess={() => {
            setAuthModalOpen(false);
            showToast('success', 'Signed in successfully');
          }}
        />
      )}

      {/* Toasts */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[70] flex flex-col gap-2 items-center">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </div>

      {/* Loading state */}
      {loadingTree && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="glass-panel-light px-5 py-3 rounded-xl flex items-center gap-3 shadow-xl">
            <Loader2 className="w-5 h-5 text-sky-500 animate-spin" />
            <span className="text-sm text-slate-700 dark:text-slate-200 font-medium">
              Loading family tree...
            </span>
          </div>
        </div>
      )}

      {/* Empty state hint */}
      {!loadingTree && people.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center pointer-events-auto">
            <p className="text-slate-700 dark:text-slate-300 text-lg font-medium">
              Your family tree is empty
            </p>
            {canEdit ? (
              <p className="text-slate-500 text-sm mt-1">Click &quot;Add Person&quot; to get started</p>
            ) : user ? (
              <p className="text-slate-500 text-sm mt-1">
                Signed in as viewer — ask an admin to grant your account editor access
              </p>
            ) : (
              <div className="mt-3 flex flex-col items-center gap-2">
                <p className="text-slate-500 text-sm">
                  Sign in with an editor account to start adding family members
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-400 text-white text-sm font-semibold hover:shadow-lg hover:shadow-sky-500/30 transition-all"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In to Edit
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
