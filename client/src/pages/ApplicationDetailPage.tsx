import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  Mail,
  Paperclip,
  Save,
  Trash2,
} from 'lucide-react';
import { applicationsApi, documentsApi, gmailApi, remindersApi } from '../services/api';
import type {
  Application,
  ApplicationStatus,
  DocumentItem,
  EmailClassification,
} from '../types';
import { Layout } from '../components/Layout';
import { ApplicationForm } from '../components/ApplicationForm';
import { StatusTimeline } from '../components/StatusTimeline';
import { ReminderForm } from '../components/ReminderForm';
import { ReminderList } from '../components/ReminderList';
import { Skeleton } from '../components/Skeleton';
import { KANBAN_COLUMNS, formatDateTime, formatShortDate } from '../utils/constants';

export function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [application, setApplication] = useState<Application | null>(null);
  const [allDocuments, setAllDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showEdit, setShowEdit] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    try {
      const [app, docs] = await Promise.all([
        applicationsApi.get(id),
        documentsApi.list(),
      ]);
      setApplication(app);
      setNotes(app.notes || '');
      setAllDocuments(docs);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleStatusChange = async (status: ApplicationStatus) => {
    if (!application) return;
    await applicationsApi.updateStatus(application.id, status);
    await loadDetail();
  };

  const handleSaveNotes = async () => {
    if (!application) return;
    setSavingNotes(true);
    try {
      await applicationsApi.update(application.id, { notes });
      await loadDetail();
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDeleteApp = async () => {
    if (!application) return;
    await applicationsApi.remove(application.id);
    navigate('/dashboard');
  };

  const handleDeleteReminder = async (reminderId: string) => {
    await remindersApi.remove(reminderId);
    await loadDetail();
  };

  const handleAttachDoc = async () => {
    if (!application || !selectedDocId) return;
    await applicationsApi.attachDocument(application.id, selectedDocId);
    setSelectedDocId('');
    await loadDetail();
  };

  const handleDetachDoc = async (docId: string) => {
    if (!application) return;
    await applicationsApi.detachDocument(application.id, docId);
    await loadDetail();
  };

  const handleReviewEmail = async (
    eventId: string,
    classification: EmailClassification,
    applyStatusUpdate: boolean
  ) => {
    await gmailApi.reviewEvent(eventId, { classification, applyStatusUpdate });
    await loadDetail();
  };

  return (
    <Layout>
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : !application ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl p-8 text-center">
          <p className="text-slate-500">Application not found.</p>
          <Link to="/dashboard" className="text-indigo-600 text-sm hover:underline mt-2 inline-block">
            Back to board
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <div>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-600 mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to board
              </Link>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold">{application.company}</h1>
                {application.jobUrl && (
                  <a
                    href={application.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Job Posting <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                {application.roleTitle}
                {application.location ? ` • ${application.location}` : ''}
                {application.salaryRange ? ` • ${application.salaryRange}` : ''}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Applied: {formatShortDate(application.dateApplied)}
                {application.source ? ` • Source: ${application.source}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={application.status}
                onChange={(e) => handleStatusChange(e.target.value as ApplicationStatus)}
                aria-label="Application status"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium"
              >
                {KANBAN_COLUMNS.map((c) => (
                  <option key={c.status} value={c.status}>
                    {c.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowEdit(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Edit3 className="w-4 h-4" /> Edit
              </button>

              <button
                type="button"
                onClick={handleDeleteApp}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 text-sm font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">Notes & Interview Prep</h2>
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    disabled={savingNotes}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingNotes ? 'Saving...' : 'Save Notes'}
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Write interview prep notes, recruiter contacts, or follow-up details..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </section>

              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-base font-semibold">Reminders</h2>
                <ReminderForm
                  applicationId={application.id}
                  onCreated={() => loadDetail()}
                />
                <ReminderList
                  reminders={application.reminders || []}
                  onDelete={handleDeleteReminder}
                />
              </section>

              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Mail className="w-4 h-4 text-indigo-500" />
                  Detected Recruiter Emails
                </h2>
                {!application.emailEvents || application.emailEvents.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No recruiter emails matched to this application yet. Connect Gmail in
                    Settings to auto-sync.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {application.emailEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold">{ev.subject}</p>
                          <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                            {ev.classification.replace(/_/g, ' ')} •{' '}
                            {Math.round(ev.confidence * 100)}%
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          From: {ev.sender} • {formatDateTime(ev.receivedAt)}
                        </p>
                        <p className="text-xs text-slate-700 dark:text-slate-300">{ev.snippet}</p>

                        {!ev.isReviewed && ev.suggestedStatus && (
                          <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-slate-200 dark:border-slate-700">
                            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                              Review suggested update to {ev.suggestedStatus.replace(/_/g, ' ')}:
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewEmail(ev.id, ev.classification, true)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Confirm & Move Card
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewEmail(ev.id, 'other', false)}
                              className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium"
                            >
                              Ignore
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="space-y-6">
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-base font-semibold">Status History Timeline</h2>
                <StatusTimeline history={application.statusHistory || []} />
              </section>

              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-indigo-500" />
                  Documents & Resume
                </h2>

                <div className="text-sm">
                  <p className="text-xs text-slate-500 mb-1">Primary Resume Version</p>
                  {application.resumeVersion ? (
                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300">
                      <FileText className="w-4 h-4 shrink-0" />
                      <span className="truncate font-medium">
                        {application.resumeVersion.versionLabel ||
                          application.resumeVersion.name}
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      None linked (click Edit to link a resume version).
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-xs text-slate-500">Additional Attachments</p>
                  <div className="flex gap-2">
                    <select
                      value={selectedDocId}
                      onChange={(e) => setSelectedDocId(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    >
                      <option value="">Select document...</option>
                      {allDocuments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.versionLabel || d.name} ({d.type})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAttachDoc}
                      disabled={!selectedDocId}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium disabled:opacity-40"
                    >
                      Attach
                    </button>
                  </div>

                  {application.attachments && application.attachments.length > 0 && (
                    <ul className="space-y-1.5 pt-1">
                      {application.attachments.map(({ document }) => (
                        <li
                          key={document.id}
                          className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50"
                        >
                          <a
                            href={documentsApi.fileUrl(document)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-indigo-600 dark:text-indigo-400 hover:underline truncate"
                          >
                            {document.name}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDetachDoc(document.id)}
                            className="text-slate-400 hover:text-rose-600 ml-2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      <ApplicationForm
        isOpen={showEdit}
        onClose={() => setShowEdit(false)}
        initialData={application}
        onSaved={() => loadDetail()}
      />
    </Layout>
  );
}
