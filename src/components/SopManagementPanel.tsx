import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Power,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/apiClient';
import { processIntelligenceService } from '../services/processIntelligenceService';
import type { SopPublic } from '../types/processIntelligence';
import { NatureBadge } from './uiBits';

export function parseStepList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseAlternativeRoutes(routes: string[]): string[][] {
  return routes
    .map((line) => parseStepList(line))
    .filter((steps) => steps.length > 0);
}

interface SopManagementPanelProps {
  availableProcesses: string[];
  onSopChanged?: () => void;
}

export function SopManagementPanel({
  availableProcesses,
  onSopChanged,
}: SopManagementPanelProps) {
  const { user, notifySuccess } = useAuth();
  const isAdmin = user?.role === 'org_admin';

  const [sops, setSops] = useState<SopPublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingSop, setEditingSop] = useState<SopPublic | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const [processName, setProcessName] = useState<string>('');
  const [sopName, setSopName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [department, setDepartment] = useState<string>('All');
  const [thresholdMinutes, setThresholdMinutes] = useState<number>(120);
  const [stepsInput, setStepsInput] = useState<string>('');
  const [mandatorySet, setMandatorySet] = useState<Set<string>>(new Set());
  const [altRoutes, setAltRoutes] = useState<string[]>([]);
  const [isActive, setIsActive] = useState<boolean>(true);

  const loadSops = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await processIntelligenceService.listSops();
      setSops(list);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load organization SOPs.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSops();
  }, [loadSops]);

  function resetForm() {
    setEditingSop(null);
    setProcessName(availableProcesses[0] || '');
    setSopName('');
    setDescription('');
    setDepartment('All');
    setThresholdMinutes(120);
    setStepsInput('');
    setMandatorySet(new Set());
    setAltRoutes([]);
    setIsActive(true);
  }

  function startCreate() {
    resetForm();
    setShowForm(true);
  }

  function startEdit(sop: SopPublic) {
    setEditingSop(sop);
    setProcessName(sop.process_name);
    setSopName(sop.sop_name);
    setDescription(sop.description);
    setDepartment(sop.department);
    setThresholdMinutes(sop.queue_delay_threshold_minutes);
    setStepsInput(sop.standard_path.join(', '));
    setMandatorySet(new Set(sop.mandatory_controls));
    setAltRoutes(sop.authorized_alternatives.map((r) => r.join(', ')));
    setIsActive(sop.is_active);
    setShowForm(true);
  }

  const parsedSteps = parseStepList(stepsInput);

  function toggleMandatory(step: string) {
    setMandatorySet((prev) => {
      const next = new Set(prev);
      if (next.has(step)) next.delete(step);
      else next.add(step);
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const steps = parseStepList(stepsInput);
    if (steps.length === 0) {
      setError('Please enter at least one activity in the expected sequence.');
      return;
    }
    const mandatory = steps.filter((s) => mandatorySet.has(s));
    const alts = parseAlternativeRoutes(altRoutes);

    setSaving(true);
    try {
      if (editingSop) {
        await processIntelligenceService.updateSop(editingSop.id, {
          sop_name: sopName.trim(),
          description: description.trim(),
          department,
          queue_delay_threshold_minutes: thresholdMinutes,
          standard_path: steps,
          mandatory_controls: mandatory,
          authorized_alternatives: alts,
          is_active: isActive,
        });
        notifySuccess(`SOP "${sopName}" updated (new version saved).`);
      } else {
        await processIntelligenceService.createSop({
          process_name: processName.trim(),
          sop_name: sopName.trim(),
          description: description.trim(),
          department,
          queue_delay_threshold_minutes: thresholdMinutes,
          standard_path: steps,
          mandatory_controls: mandatory,
          authorized_alternatives: alts,
          is_active: isActive,
        });
        notifySuccess(`SOP "${sopName}" created.`);
      }
      setShowForm(false);
      resetForm();
      await loadSops();
      onSopChanged?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save SOP.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(sop: SopPublic) {
    setError(null);
    try {
      if (sop.is_active) {
        await processIntelligenceService.deactivateSop(sop.id);
        notifySuccess(`Deactivated SOP "${sop.sop_name}".`);
      } else {
        await processIntelligenceService.activateSop(sop.id);
        notifySuccess(`Activated SOP "${sop.sop_name}".`);
      }
      await loadSops();
      onSopChanged?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update SOP status.');
    }
  }

  async function handleDelete(sop: SopPublic) {
    setError(null);
    try {
      await processIntelligenceService.deleteSop(sop.id);
      notifySuccess(`Deleted SOP "${sop.sop_name}".`);
      await loadSops();
      onSopChanged?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete SOP.');
    }
  }

  return (
    <div
      className="rounded-2xl p-5 space-y-4"
      style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" style={{ color: 'var(--teal-primary)' }} />
          <div>
            <h3 className="font-display text-lg font-semibold">
              Organization SOP Management
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {isAdmin
                ? 'Define and version organization-scoped SOPs used by Live Process Intelligence.'
                : 'Read-only view of organization SOPs applicable to your workspace.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isAdmin && (
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-mono-data"
              style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
            >
              Read-Only
            </span>
          )}
          <NatureBadge nature="Observed" />
          {isAdmin && (
            <button
              type="button"
              onClick={startCreate}
              className="cobalt-pill-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New SOP
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl px-4 py-2.5 text-xs flex items-center gap-2"
          style={{
            background: 'var(--danger-soft)',
            color: 'var(--danger)',
            border: '1px solid var(--danger)',
          }}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Admin Create/Edit Form */}
      {isAdmin && showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl p-4 space-y-4 text-xs"
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-sm">
              {editingSop ? `Edit SOP: ${editingSop.sop_name} (v${editingSop.version} → v${editingSop.version + 1})` : 'Create New Organization SOP'}
            </span>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="underline cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
                Process Name
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingSop)}
                list="sop-process-suggestions"
                value={processName}
                onChange={(e) => setProcessName(e.target.value)}
                placeholder="e.g. IT Support"
                className="w-full rounded-lg px-2.5 py-1.5"
                style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)' }}
              />
              <datalist id="sop-process-suggestions">
                {availableProcesses.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
                SOP Name
              </label>
              <input
                type="text"
                required
                value={sopName}
                onChange={(e) => setSopName(e.target.value)}
                placeholder="e.g. Standard IT Triage SOP"
                className="w-full rounded-lg px-2.5 py-1.5"
                style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)' }}
              />
            </div>

            <div>
              <label className="block font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-lg px-2.5 py-1.5"
                style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)' }}
              >
                <option value="All">All Departments</option>
                <option value="Human Resources">Human Resources</option>
                <option value="Information Technology">Information Technology</option>
                <option value="Operations">Operations</option>
                <option value="Finance">Finance</option>
              </select>
            </div>

            <div>
              <label className="block font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
                Max Wait Threshold (min)
              </label>
              <input
                type="number"
                min={0}
                value={thresholdMinutes}
                onChange={(e) => setThresholdMinutes(Number(e.target.value))}
                className="w-full rounded-lg px-2.5 py-1.5 font-mono-data"
                style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)' }}
              />
            </div>
          </div>

          <div>
            <label className="block font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Documented governance scope and SLA expectations"
              className="w-full rounded-lg px-2.5 py-1.5"
              style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)' }}
            />
          </div>

          <div>
            <label className="block font-mono-data mb-1" style={{ color: 'var(--text-muted)' }}>
              Expected Activity Sequence (comma-separated, in order)
            </label>
            <input
              type="text"
              required
              value={stepsInput}
              onChange={(e) => setStepsInput(e.target.value)}
              placeholder="IT_TICKET_CREATED, IT_TICKET_ASSIGNED, IT_TICKET_RESOLVED"
              className="w-full rounded-lg px-2.5 py-1.5 font-mono-data"
              style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)' }}
            />
            {parsedSteps.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                  Mark mandatory controls:
                </span>
                {parsedSteps.map((step) => (
                  <label key={step} className="inline-flex items-center gap-1 cursor-pointer font-mono-data">
                    <input
                      type="checkbox"
                      checked={mandatorySet.has(step)}
                      onChange={() => toggleMandatory(step)}
                    />
                    <span>{step}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                Authorized Alternative Routes (optional, comma-separated steps per route)
              </span>
              <button
                type="button"
                onClick={() => setAltRoutes((prev) => [...prev, ''])}
                className="underline cursor-pointer"
                style={{ color: 'var(--teal-primary)' }}
              >
                + Add Alternative Route
              </button>
            </div>
            {altRoutes.map((routeStr, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={routeStr}
                  onChange={(e) =>
                    setAltRoutes((prev) =>
                      prev.map((item, i) => (i === idx ? e.target.value : item))
                    )
                  }
                  placeholder={`Alternative Route ${idx + 1}: Step A, Step B`}
                  className="flex-1 rounded-lg px-2.5 py-1.5 font-mono-data"
                  style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)' }}
                />
                <button
                  type="button"
                  onClick={() => setAltRoutes((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-xs underline cursor-pointer"
                  style={{ color: 'var(--danger)' }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Active SOP for Live Process Intelligence</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="cobalt-pill-btn inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editingSop ? 'Save New Version' : 'Create SOP'}
            </button>
          </div>
        </form>
      )}

      {/* SOP List */}
      {loading ? (
        <div className="flex items-center gap-2 text-xs py-4" style={{ color: 'var(--text-muted)' }}>
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading organization SOPs...
        </div>
      ) : sops.length === 0 ? (
        <div
          className="rounded-xl p-4 text-xs"
          style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
        >
          No persisted SOPs defined for your organization yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sops.map((sop) => (
            <div
              key={sop.id}
              className="rounded-xl p-3.5 space-y-2 text-xs"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm">{sop.sop_name}</span>
                  <span
                    className="rounded-full px-2 py-0.5 font-mono-data"
                    style={{ background: 'var(--bg-canvas)', color: 'var(--teal-primary)' }}
                  >
                    {sop.process_name}
                  </span>
                  <span className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                    v{sop.version} &bull; {sop.department} &bull; {sop.queue_delay_threshold_minutes}m SLA
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-data"
                    style={{
                      background: sop.is_active ? 'var(--emerald-soft)' : 'var(--bg-canvas)',
                      color: sop.is_active ? 'var(--emerald)' : 'var(--text-muted)',
                    }}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {sop.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(sop)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 cursor-pointer"
                      style={{ background: 'var(--bg-canvas)' }}
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(sop)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 cursor-pointer"
                      style={{ background: 'var(--bg-canvas)' }}
                    >
                      <Power className="h-3 w-3" /> {sop.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(sop)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 cursor-pointer"
                      style={{ background: 'var(--bg-canvas)', color: 'var(--danger)' }}
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                )}
              </div>

              <div className="font-mono-data" style={{ color: 'var(--text-secondary)' }}>
                Expected: {sop.standard_path.join(' → ')}
              </div>
              {sop.mandatory_controls.length > 0 && (
                <div className="font-mono-data" style={{ color: 'var(--text-muted)' }}>
                  Mandatory: {sop.mandatory_controls.join(', ')}
                </div>
              )}
              {sop.authorized_alternatives.length > 0 && (
                <div className="font-mono-data" style={{ color: 'var(--teal-primary)' }}>
                  Authorized Alternatives: {sop.authorized_alternatives.map((r) => r.join(' → ')).join(' | ')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
