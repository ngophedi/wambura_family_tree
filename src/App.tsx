import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import TreeCanvas, { type TreeCanvasHandle } from './components/TreeCanvas';
import Header from './components/Header';
import InspectorPanel from './components/InspectorPanel';
import PersonModal from './components/PersonModal';
import ConfirmModal from './components/ConfirmModal';
import Toast, { type ToastData, type ToastType } from './components/Toast';
import Toolbar from './components/Toolbar';
import { SAMPLE_TREE } from './sampleData';
import { calculateLayout } from './treeUtils';
import type { Person, Theme } from './types';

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
  const [people, setPeople] = useState<Person[]>(SAMPLE_TREE);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hideSpouses, setHideSpouses] = useState(false);
  const [layoutSpacingMode, setLayoutSpacingMode] = useState<'normal' | 'compact'>('normal');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalState, setModalState] = useState<{ mode: 'add' | 'edit'; person: Person | null; relationType: string; relationTargetId: string | null } | null>(null);
  const [confirmState, setConfirmState] = useState<{ personId: string; personName: string } | null>(null);
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const canvasRef = useRef<TreeCanvasHandle>(null);

  const positions = useMemo(
    () => calculateLayout(people, hideSpouses, { nodeWidth: NODE_WIDTH, nodeHeight: NODE_HEIGHT, levelHeight: 180, layoutSpacingMode }),
    [people, hideSpouses, layoutSpacingMode]
  );

  const selectedPerson = useMemo(
    () => people.find((p) => p.id === selectedId) ?? null,
    [people, selectedId]
  );

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return people.filter((p) =>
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

  // Fit to screen on initial load
  useEffect(() => {
    const timer = setTimeout(() => {
      canvasRef.current?.fitToScreen();
    }, 100);
    return () => clearTimeout(timer);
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

  const handleAddPerson = useCallback(() => {
    setModalState({ mode: 'add', person: null, relationType: '', relationTargetId: null });
  }, []);

  const handleAddChild = useCallback((parentId: string) => {
    setModalState({ mode: 'add', person: null, relationType: 'child', relationTargetId: parentId });
  }, []);

  const handleAddSpouse = useCallback((personId: string) => {
    setModalState({ mode: 'add', person: null, relationType: 'spouse', relationTargetId: personId });
  }, []);

  const handleAddParent = useCallback((childId: string) => {
    setModalState({ mode: 'add', person: null, relationType: 'parent', relationTargetId: childId });
  }, []);

  const handleEditPerson = useCallback((id: string) => {
    const person = people.find((p) => p.id === id);
    if (person) {
      setModalState({ mode: 'edit', person, relationType: '', relationTargetId: null });
    }
  }, [people]);

  const handleDeletePerson = useCallback((id: string) => {
    const person = people.find((p) => p.id === id);
    if (person) {
      setConfirmState({ personId: id, personName: `${person.firstName} ${person.lastName}` });
    }
  }, [people]);

  const handleSavePerson = useCallback((person: Person) => {
    if (modalState?.mode === 'edit') {
      setPeople((prev) => prev.map((p) => (p.id === person.id ? person : p)));
      showToast('success', `${person.firstName} ${person.lastName} updated`);
    } else {
      const newId = generateId();
      const newPerson: Person = { ...person, id: newId };

      if (modalState?.relationType && modalState.relationTargetId) {
        const targetId = modalState.relationTargetId;
        const relType = modalState.relationType;

        if (relType === 'child') {
          // New person is a child of target
          newPerson.parents = [targetId];
          const target = people.find((p) => p.id === targetId);
          if (target?.spouses && target.spouses.length > 0) {
            newPerson.parents = [targetId, target.spouses[0]];
          }
        } else if (relType === 'spouse') {
          // New person is a spouse of target
          newPerson.spouses = [targetId];
          const targetChildren = people.find((p) => p.id === targetId)?.children ?? [];
          newPerson.children = [...targetChildren];
        } else if (relType === 'parent') {
          // New person is a parent of target
          newPerson.children = [targetId];
        }
      }

      setPeople((prev) => {
        let updated = [...prev, newPerson];

        if (modalState?.relationType && modalState.relationTargetId) {
          const targetId = modalState.relationTargetId;
          const relType = modalState.relationType;

          updated = updated.map((p) => {
            if (relType === 'child' && p.id === targetId) {
              return { ...p, children: [...new Set([...p.children, newId])] };
            }
            if (relType === 'child') {
              // Also add to spouse's children
              const target = prev.find((pp) => pp.id === targetId);
              if (target?.spouses.includes(p.id)) {
                return { ...p, children: [...new Set([...p.children, newId])] };
              }
            }
            if (relType === 'spouse' && p.id === targetId) {
              return { ...p, spouses: [...new Set([...p.spouses, newId])] };
            }
            if (relType === 'parent' && p.id === targetId) {
              return { ...p, parents: [...new Set([...p.parents, newId])] };
            }
            return p;
          });
        }

        return updated;
      });

      showToast('success', `${person.firstName} ${person.lastName} added`);
    }

    setModalState(null);
  }, [modalState, people, showToast]);

  const handleConfirmDelete = useCallback(() => {
    if (!confirmState) return;
    const { personId } = confirmState;

    setPeople((prev) => {
      const person = prev.find((p) => p.id === personId);
      if (!person) return prev;

      return prev
        .filter((p) => p.id !== personId)
        .map((p) => ({
          ...p,
          parents: p.parents.filter((id) => id !== personId),
          spouses: p.spouses.filter((id) => id !== personId),
          children: p.children.filter((id) => id !== personId),
        }));
    });

    setSelectedId(null);
    setConfirmState(null);
    showToast('info', `${confirmState.personName} removed from tree`);
  }, [confirmState, showToast]);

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

  const handleImport = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (!Array.isArray(data)) throw new Error('Invalid format');
        setPeople(data);
        setSelectedId(null);
        showToast('success', `Imported ${data.length} people`);
        setTimeout(() => canvasRef.current?.fitToScreen(), 200);
      } catch {
        showToast('error', 'Failed to import: invalid JSON file');
      }
    };
    reader.readAsText(file);
  }, [showToast]);

  const handleZoomIn = useCallback(() => {
    // Simulated zoom via canvas - we need to expose this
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
      />

      <Toolbar
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFitToScreen={() => canvasRef.current?.fitToScreen()}
        hideSpouses={hideSpouses}
        onToggleHideSpouses={() => setHideSpouses((v) => !v)}
        layoutSpacingMode={layoutSpacingMode}
        onToggleLayoutSpacing={() => setLayoutSpacingMode((m) => (m === 'normal' ? 'compact' : 'normal'))}
        onExport={handleExport}
        onImport={handleImport}
      />

      {selectedPerson && (
        <InspectorPanel
          person={selectedPerson}
          people={people}
          onClose={() => setSelectedId(null)}
          onSelect={handleSelect}
          onEdit={handleEditPerson}
          onDelete={handleDeletePerson}
          onAddChild={handleAddChild}
          onAddSpouse={handleAddSpouse}
          onAddParent={handleAddParent}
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

      {/* Toasts */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[70] flex flex-col gap-2 items-center">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </div>

      {/* Empty state hint */}
      {people.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <p className="text-slate-600 dark:text-slate-400 text-lg">Your family tree is empty</p>
            <p className="text-slate-500 text-sm mt-1">Click "Add Person" to get started</p>
          </div>
        </div>
      )}
    </div>
  );
}
