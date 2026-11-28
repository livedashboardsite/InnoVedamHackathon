import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Download, FileText, Loader2, RefreshCw, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { hrService } from '../../services/hrService';
import { AlertBanner, enterpriseInputClass, FormField } from '../common/FormControls';
import type { EmployeeDocument, EmployeeDocumentCategory } from '../../types/hr';

const CATEGORIES: EmployeeDocumentCategory[] = [
  'Identity Proof',
  'Address Proof',
  'Educational Certificates',
  'Resume',
  'Offer Letter',
  'Other Documents',
];

export function EmployeeDocumentsTab() {
  const { notifySuccess } = useAuth();
  const [docs, setDocs] = useState<EmployeeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState<EmployeeDocumentCategory>('Identity Proof');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await hrService.listMyDocuments();
      setDocs(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      await hrService.uploadMyDocument({
        category,
        title: title.trim(),
        file,
      });
      notifySuccess(`Uploaded "${title.trim()}".`);
      setTitle('');
      setFile(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleReplace(doc: EmployeeDocument, newFile: File | undefined) {
    if (!newFile) return;
    setError(null);
    try {
      await hrService.uploadMyDocument({
        category: doc.category,
        title: doc.title,
        file: newFile,
        replaceDocId: doc.id,
      });
      notifySuccess(`Replaced "${doc.title}".`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not replace document.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">My Documents</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Upload and manage identity, education, and employment records in private authenticated storage.
        </p>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      <form
        onSubmit={handleUpload}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs grid gap-4 sm:grid-cols-4 items-end"
      >
        <FormField id="my-doc-cat" label="Category">
          <select
            id="my-doc-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value as EmployeeDocumentCategory)}
            className={enterpriseInputClass}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="my-doc-title" label="Document Title" required>
          <input
            id="my-doc-title"
            required
            placeholder="e.g. Passport / Degree"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={enterpriseInputClass}
          />
        </FormField>
        <FormField id="my-doc-file" label="File (PDF/Image/DOC, max 5MB)" required>
          <input
            id="my-doc-file"
            type="file"
            required
            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-xs text-slate-600"
          />
        </FormField>
        <button
          type="submit"
          disabled={uploading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60 cursor-pointer"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Upload Document
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
          Uploaded Documents ({docs.length})
        </div>
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
          </div>
        ) : docs.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No personal documents uploaded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {docs.map((doc) => (
              <div key={doc.id} className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <FileText className="h-5 w-5 text-violet-700 mt-0.5 shrink-0" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{doc.title}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {doc.category}
                      </span>
                      <span className="rounded-full bg-violet-50 border border-violet-200 px-2.5 py-0.5 text-[11px] font-medium text-violet-800 capitalize">
                        {doc.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {doc.file_name} ({Math.max(1, Math.round(doc.file_size / 1024))} KB) &bull; Submitted{' '}
                      {new Date(doc.submitted_at).toLocaleDateString()}
                    </div>
                    {doc.hr_comment && (
                      <div className="text-xs text-amber-700 mt-0.5">HR Comment: {doc.hr_comment}</div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void hrService.downloadMyDocument(doc.id, doc.file_name)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                  {doc.status !== 'verified' && (
                    <label className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 cursor-pointer">
                      <RefreshCw className="h-3.5 w-3.5" />
                      Replace
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                        className="hidden"
                        onChange={(e) => void handleReplace(doc, e.target.files?.[0])}
                      />
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
