import React, { useEffect, useState } from 'react';
import { Sparkles, X, Loader2 } from 'lucide-react';
import { applicationsApi, documentsApi } from '../services/api';
import type { Application, ApplicationStatus, DocumentItem } from '../types';
import { KANBAN_COLUMNS } from '../utils/constants';

interface ApplicationFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (app: Application) => void;
  initialData?: Application | null;
}

export function ApplicationForm({
  isOpen,
  onClose,
  onSaved,
  initialData,
}: ApplicationFormProps) {
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [location, setLocation] = useState('');
  const [salaryRange, setSalaryRange] = useState('');
  const [source, setSource] = useState('');
  const [status, setStatus] = useState<ApplicationStatus>('APPLIED');
  const [dateApplied, setDateApplied] = useState('');
  const [notes, setNotes] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [resumeVersionId, setResumeVersionId] = useState('');
  const [resumes, setResumes] = useState<DocumentItem[]>([]);
  const [autofilling, setAutofilling] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    documentsApi
      .list()
      .then((docs) => setResumes(docs.filter((d) => d.type === 'resume')))
      .catch(() => {});

    if (initialData) {
      setCompany(initialData.company);
      setRoleTitle(initialData.roleTitle);
      setJobUrl(initialData.jobUrl || '');
      setLocation(initialData.location || '');
      setSalaryRange(initialData.salaryRange || '');
      setSource(initialData.source || '');
      setStatus(initialData.status);
      setDateApplied(
        initialData.dateApplied ? initialData.dateApplied.slice(0, 10) : ''
      );
      setNotes(initialData.notes || '');
      setTagsInput((initialData.tags || []).join(', '));
      setResumeVersionId(initialData.resumeVersionId || '');
    } else {
      setCompany('');
      setRoleTitle('');
      setJobUrl('');
      setLocation('');
      setSalaryRange('');
      setSource('');
      setStatus('APPLIED');
      setDateApplied(new Date().toISOString().slice(0, 10));
      setNotes('');
      setTagsInput('');
      setResumeVersionId('');
    }
    setError('');
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleAutofill = async () => {
    if (!jobUrl.trim()) {
      setError('Paste a job URL first to autofill details.');
      return;
    }
    setError('');
    setAutofilling(true);
    try {
      const result = await applicationsApi.autofill(jobUrl.trim());
      if (result.company && !company) setCompany(result.company);
      if (result.roleTitle && !roleTitle) setRoleTitle(result.roleTitle);
      if (result.location && !location) setLocation(result.location);
      if (result.source && !source) setSource(result.source);
    } catch {
      setError('Could not fetch metadata from that URL. Please fill manually.');
    } finally {
      setAutofilling(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !roleTitle.trim()) {
      setError('Company and Role Title are required.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        company: company.trim(),
        roleTitle: roleTitle.trim(),
        jobUrl: jobUrl.trim(),
        location: location.trim(),
        salaryRange: salaryRange.trim(),
        source: source.trim(),
        status,
        dateApplied: dateApplied ? new Date(dateApplied).toISOString() : null,
        notes,
        tags,
        resumeVersionId: resumeVersionId || null,
      };

      const saved = initialData
        ? await applicationsApi.update(initialData.id, payload)
        : await applicationsApi.create(payload);

      onSaved(saved);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to save application');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-semibold">
            {initialData ? 'Edit Application' : 'Add Job Application'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Job Posting URL (optional — paste to autofill)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
                placeholder="https://boards.greenhouse.io/company/jobs/123"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={handleAutofill}
                disabled={autofilling}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-sm font-medium hover:bg-indigo-100 disabled:opacity-50"
              >
                {autofilling ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Autofill
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Company *
              </label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Stripe"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Role Title *
              </label>
              <input
                type="text"
                required
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="e.g. Software Engineer Intern"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {KANBAN_COLUMNS.map((c) => (
                  <option key={c.status} value={c.status}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Date Applied
              </label>
              <input
                type="date"
                value={dateApplied}
                onChange={(e) => setDateApplied(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="San Francisco, CA / Remote"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Salary / Compensation
              </label>
              <input
                type="text"
                value={salaryRange}
                onChange={(e) => setSalaryRange(e.target.value)}
                placeholder="$55/hr or $140k - $170k"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Source
              </label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="LinkedIn, Referral, Careers Page"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Resume Version
              </label>
              <select
                value={resumeVersionId}
                onChange={(e) => setResumeVersionId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">None linked</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.versionLabel || r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="backend, typescript, summer-2026"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Notes & Interview Prep
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Recruiter name, referral notes, prep topics..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : initialData
                  ? 'Save Changes'
                  : 'Create Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
