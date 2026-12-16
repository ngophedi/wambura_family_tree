import { useState, useEffect, useRef } from 'react';
import { X, Upload, Trash2, Loader2, AlertCircle } from 'lucide-react';
import type { Person, Gender } from '../types';
import { getGenderColor, getInitials } from '../treeUtils';
import { uploadPersonAvatar } from '../lib/storageService';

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
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setForm(initialPerson ?? emptyPerson);
    setUploadError(null);
  }, [initialPerson]);

  const update = (field: keyof Person, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    try {
      const publicUrl = await uploadPersonAvatar(file, form.id || undefined);
      setForm((prev) => ({ ...prev, avatarUrl: publicUrl }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    if (!form.firstName.trim() || !form.lastName.trim()) return;
    onSave(form);
  };

  const initials = getInitials(form) || '?';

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
          {/* Profile Photo */}
          <Field label="Profile Photo">
            <div className="flex items-center gap-4">
              <div className="relative flex-shrink-0">
                {form.avatarUrl ? (
                  <img
                    src={form.avatarUrl}
                    alt="Avatar preview"
                    className="w-16 h-16 rounded-2xl object-cover border-2 shadow-md"
                    style={{ borderColor: getGenderColor(form.gender) }}
                  />
                ) : (
                  <div
                    className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white shadow-md"
                    style={{ background: getGenderColor(form.gender) }}
                  >
                    {initials}
                  </div>
                )}
                {uploading && (
                  <div className="absolute inset-0 rounded-2xl bg-slate-950/60 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 text-white animate-spin" />
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 dark:bg-sky-500/20 dark:hover:bg-sky-500/30 text-sky-700 dark:text-sky-300 text-xs font-semibold transition-colors disabled:opacity-60"
                  >
                    {uploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {uploading ? 'Uploading...' : form.avatarUrl ? 'Change Photo' : 'Upload Photo'}
                  </button>

                  {form.avatarUrl && !uploading && (
                    <button
                      type="button"
                      onClick={() => update('avatarUrl', '')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  JPG, PNG, WebP or GIF up to 5 MB
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            </div>

            {uploadError && (
              <div className="flex items-center gap-2 mt-2 text-xs text-rose-600 dark:text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <input
              type="text"
              value={form.avatarUrl ?? ''}
              onChange={(e) => update('avatarUrl', e.target.value)}
              className="form-input mt-2 text-xs"
              placeholder="Or paste an image URL (https://...)"
            />
          </Field>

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
                placeholder="Wambura"
              />
            </Field>
          </div>

          <Field label="Middle Name">
            <input
              type="text"
              value={form.middleName ?? ''}
              onChange={(e) => update('middleName', e.target.value)}
              className="form-input"
              placeholder="Optional"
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
              placeholder="Nairobi, Kenya"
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
            disabled={uploading}
            className="px-5 py-2 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-400 text-white text-sm font-semibold hover:shadow-lg hover:shadow-sky-500/30 disabled:opacity-60 transition-all"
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
