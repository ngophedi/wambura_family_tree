import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { Person, Gender } from '../types';

interface PersonModalProps {
  initialPerson: Person | null;
  mode: 'add' | 'edit';
  onClose: () => void;
  onSave: (person: Person) => void;
}

const emptyPerson: Person = {
  id: '',
  firstName: '',
  lastName: '',
  middleName: '',
  gender: 'male',
  birthDate: '',
  deathDate: '',
  birthPlace: '',
  avatarUrl: '',
  bio: '',
  parents: [],
  spouses: [],
  children: [],
};

export default function PersonModal({ initialPerson, mode, onClose, onSave }: PersonModalProps) {
  const [form, setForm] = useState<Person>(initialPerson ?? emptyPerson);

  useEffect(() => {
    setForm(initialPerson ?? emptyPerson);
  }, [initialPerson]);

  const update = (field: keyof Person, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) return;
    onSave(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 dark:bg-slate-950/70 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative glass-panel-light rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-fade-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700/50 sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur z-10 rounded-t-2xl">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {mode === 'add' ? 'Add New Person' : 'Edit Person'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/50 dark:hover:bg-slate-600/50 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="First Name" required>
              <input
                type="text"
                value={form.firstName}
                onChange={(e) => update('firstName', e.target.value)}
                required
                className="form-input"
                placeholder="John"
              />
            </Field>
            <Field label="Last Name" required>
              <input
                type="text"
                value={form.lastName}
                onChange={(e) => update('lastName', e.target.value)}
                required
                className="form-input"
                placeholder="Doe"
              />
            </Field>
          </div>

          <Field label="Middle Name">
            <input
              type="text"
              value={form.middleName ?? ''}
              onChange={(e) => update('middleName', e.target.value)}
              className="form-input"
              placeholder="Edward"
            />
          </Field>

          <Field label="Gender">
            <div className="flex gap-2">
              {(['male', 'female', 'other'] as Gender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => update('gender', g)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                    form.gender === g
                      ? g === 'female'
                        ? 'bg-pink-500/20 dark:bg-pink-500/30 text-pink-700 dark:text-pink-300 border border-pink-500/50'
                        : g === 'male'
                        ? 'bg-sky-500/20 dark:bg-sky-500/30 text-sky-700 dark:text-sky-300 border border-sky-500/50'
                        : 'bg-violet-500/20 dark:bg-violet-500/30 text-violet-700 dark:text-violet-300 border border-violet-500/50'
                      : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border border-transparent hover:bg-slate-200 dark:hover:bg-slate-700/60'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Birth Date">
              <input
                type="text"
                value={form.birthDate}
                onChange={(e) => update('birthDate', e.target.value)}
                className="form-input"
                placeholder="1950 or 1950-01-15"
              />
            </Field>
            <Field label="Death Date">
              <input
                type="text"
                value={form.deathDate ?? ''}
                onChange={(e) => update('deathDate', e.target.value)}
                className="form-input"
                placeholder="Optional"
              />
            </Field>
          </div>

          <Field label="Birth Place">
            <input
              type="text"
              value={form.birthPlace ?? ''}
              onChange={(e) => update('birthPlace', e.target.value)}
              className="form-input"
              placeholder="London, UK"
            />
          </Field>

          <Field label="Avatar URL">
            <input
              type="text"
              value={form.avatarUrl ?? ''}
              onChange={(e) => update('avatarUrl', e.target.value)}
              className="form-input"
              placeholder="https://..."
            />
          </Field>

          <Field label="Biography">
            <textarea
              value={form.bio ?? ''}
              onChange={(e) => update('bio', e.target.value)}
              rows={3}
              className="form-input resize-none"
              placeholder="A short bio..."
            />
          </Field>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-700/50 sticky bottom-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50 text-sm font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-400 text-white text-sm font-semibold hover:shadow-lg hover:shadow-sky-500/30 transition-all"
          >
            {mode === 'add' ? 'Add Person' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
        {label}
        {required && <span className="text-rose-400 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}
