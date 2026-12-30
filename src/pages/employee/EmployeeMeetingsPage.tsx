import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Calendar, Check, Edit2, HelpCircle, Plus, Users, Video, X } from 'lucide-react';
import { Button, Card, EmptyState, FormInput, FormSelect, SlideOverDrawer, StatusBadge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import { essMeetingsApi, squadsApi } from '@/lib/employeePartnerApi';
import type { MeetingRow, WorkGroupRow } from '@/types';
import type { MeetingColleague, MeetingDetailResponse } from '@/types/employee-partner';
import { formatDateTime } from '@/utils/format';

export function EmployeeMeetingsPage() {
  const { user } = useAuth();
  const [meetings, setMeetings] = useState<MeetingRow[]>([]);
  const [groups, setGroups] = useState<WorkGroupRow[]>([]);
  const [colleagues, setColleagues] = useState<MeetingColleague[]>([]);
  const [detail, setDetail] = useState<MeetingDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictWarn, setConflictWarn] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<MeetingRow | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [meetingType, setMeetingType] = useState<'ONE_ON_ONE' | 'GROUP'>('GROUP');
  const [groupId, setGroupId] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
  const [provider, setProvider] = useState<'MEET' | 'ZOOM' | 'TEAMS' | 'OTHER'>('MEET');
  const [meetingLink, setMeetingLink] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mList, gList, cList] = await Promise.all([
        essMeetingsApi.mine(),
        squadsApi.groups().catch(() => []),
        essMeetingsApi.colleagues().catch(() => []),
      ]);
      setMeetings(mList);
      setGroups(gList);
      setColleagues(cList);
      if (!groupId && gList[0]) setGroupId(String(gList[0].id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load meetings.');
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreateModal = () => {
    setEditingMeeting(null);
    setConflictWarn(null);
    setTitle('');
    setDescription('');
    setMeetingType('GROUP');
    setSelectedUserIds([]);
    setStartLocal('');
    setEndLocal('');
    setMeetingLink('');
    setOpen(true);
  };

  const openEditModal = (m: MeetingRow) => {
    setEditingMeeting(m);
    setConflictWarn(null);
    setTitle(m.title);
    setDescription(m.description ?? '');
    setStartLocal(m.start_at ? new Date(m.start_at).toISOString().slice(0, 16) : '');
    setEndLocal(m.end_at ? new Date(m.end_at).toISOString().slice(0, 16) : '');
    setMeetingLink(m.meeting_link ?? '');
    setOpen(true);
  };

  const submitMeeting = async (allowConflicts: boolean) => {
    setBusy(true);
    setError(null);
    setConflictWarn(null);
    try {
      if (editingMeeting) {
        await essMeetingsApi.update(editingMeeting.id, {
          title: title.trim(),
          description: description.trim() || undefined,
          start_at: startLocal ? new Date(startLocal).toISOString() : undefined,
          end_at: endLocal ? new Date(endLocal).toISOString() : undefined,
          meeting_link: meetingLink.trim() || undefined,
          allow_conflicts: allowConflicts,
        });
      } else {
        await essMeetingsApi.create({
          title: title.trim(),
          description: description.trim() || undefined,
          meeting_type: meetingType,
          start_at: new Date(startLocal).toISOString(),
          end_at: new Date(endLocal).toISOString(),
          provider,
          meeting_link: meetingLink.trim() || undefined,
          participant_user_ids: selectedUserIds,
          group_id: meetingType === 'GROUP' && groupId ? Number(groupId) : undefined,
          reminder_minutes_before: 15,
          allow_conflicts: allowConflicts,
        });
      }
      setOpen(false);
      setEditingMeeting(null);
      setTitle('');
      setMeetingLink('');
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MEETING_CONFLICT') {
        setConflictWarn(err.message);
      } else {
        setError(err instanceof ApiError ? err.message : 'Unable to save meeting.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitMeeting(false);
  };

  const rsvp = async (id: number, choice: 'ACCEPTED' | 'DECLINED' | 'TENTATIVE') => {
    await essMeetingsApi.rsvp(id, choice);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Meeting Scheduler</h1>
          <p className="text-sm text-muted mt-0.5">Schedule 1-on-1 or squad meetings with conflict detection and `.ics` calendar invites.</p>
        </div>
        <Button leftIcon={<Plus size={16} />} onClick={openCreateModal}>
          Schedule Meeting
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      <Card padded={false} title="My Meetings" subtitle={`${meetings.length} total`}>
        {!loading && meetings.length === 0 ? (
          <EmptyState icon={<Calendar size={20} />} title="No meetings scheduled" />
        ) : (
          <div className="divide-y divide-border dark:divide-gray-800">
            {meetings.map((m) => (
              <div key={m.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3 cursor-pointer" onClick={async () => setDetail(await essMeetingsApi.detail(m.id))}>
                  <div className="h-9 w-9 rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200 flex items-center justify-center shrink-0">
                    <Video size={16} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold hover:underline">{m.title}</p>
                      <StatusBadge tone={m.status === 'CANCELLED' ? 'error' : 'brand'}>{m.meeting_type}</StatusBadge>
                      {m.my_rsvp && <StatusBadge tone={m.my_rsvp === 'ACCEPTED' ? 'success' : m.my_rsvp === 'DECLINED' ? 'error' : 'warning'}>{m.my_rsvp}</StatusBadge>}
                    </div>
                    <p className="text-xs text-muted font-mono mt-0.5">{formatDateTime(m.start_at)} → {formatDateTime(m.end_at)} · {m.provider}</p>
                    <p className="text-xs text-muted mt-0.5" onClick={(ev) => ev.stopPropagation()}>
                      Organizer: {m.organizer_name}
                      {m.meeting_link && (
                        <> · <a href={m.meeting_link} target="_blank" rel="noreferrer" className="text-brand-600 dark:text-brand-200 hover:underline">Join link</a></>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="ghost" onClick={async () => setDetail(await essMeetingsApi.detail(m.id))} title="Participants & Details">
                    <Users size={13} />
                  </Button>
                  {m.status === 'SCHEDULED' && (
                    <>
                      {m.my_rsvp !== null && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => rsvp(m.id, 'ACCEPTED')} leftIcon={<Check size={13} className="text-success" />}>Accept</Button>
                          <Button size="sm" variant="outline" onClick={() => rsvp(m.id, 'TENTATIVE')} leftIcon={<HelpCircle size={13} />}>Maybe</Button>
                          <Button size="sm" variant="outline" onClick={() => rsvp(m.id, 'DECLINED')} leftIcon={<X size={13} className="text-error" />}>Decline</Button>
                        </>
                      )}
                      {m.organizer_user_id === user?.id && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => openEditModal(m)} leftIcon={<Edit2 size={12} />}>Edit</Button>
                          <Button size="sm" variant="ghost" onClick={() => essMeetingsApi.cancel(m.id).then(load)}><span className="text-error">Cancel</span></Button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <form onSubmit={handleSubmit} className="relative w-full max-w-lg bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold">{editingMeeting ? 'Edit / Reschedule Meeting' : 'Schedule Meeting (.ics Invites)'}</h3>
              <button type="button" onClick={() => setOpen(false)}><X size={18} /></button>
            </div>
            {conflictWarn && (
              <div className="rounded-lg border border-warning-100 bg-warning-50 dark:bg-warning-700/20 p-3 text-xs text-warning-700 dark:text-warning-100 space-y-2">
                <p>{conflictWarn}</p>
                <Button type="button" size="sm" variant="outline" isLoading={busy} onClick={() => submitMeeting(true)}>
                  Override & Schedule Anyway
                </Button>
              </div>
            )}
            <FormInput label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sprint Sync / 1:1 Check-in" />
            <FormInput label="Agenda / Description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional agenda notes" />
            <div className="grid grid-cols-2 gap-3">
              {!editingMeeting && (
                <>
                  <FormSelect label="Type" value={meetingType} onChange={(e) => setMeetingType(e.target.value as 'ONE_ON_ONE' | 'GROUP')} options={[{ label: 'Group / Squad', value: 'GROUP' }, { label: '1-on-1', value: 'ONE_ON_ONE' }]} />
                  <FormSelect label="Provider" value={provider} onChange={(e) => setProvider(e.target.value as typeof provider)} options={[{ label: 'Google Meet', value: 'MEET' }, { label: 'Zoom', value: 'ZOOM' }, { label: 'MS Teams', value: 'TEAMS' }, { label: 'Other', value: 'OTHER' }]} />
                </>
              )}
              <FormInput label="Start" type="datetime-local" required value={startLocal} onChange={(e) => setStartLocal(e.target.value)} />
              <FormInput label="End" type="datetime-local" required value={endLocal} onChange={(e) => setEndLocal(e.target.value)} />
            </div>
            {!editingMeeting && meetingType === 'GROUP' && groups.length > 0 && (
              <FormSelect label="Auto-populate Squad Members" placeholder="Select squad (optional)" value={groupId} onChange={(e) => setGroupId(e.target.value)} options={groups.map((g) => ({ label: g.name, value: String(g.id) }))} />
            )}
            {!editingMeeting && (
              <div>
                <p className="text-xs font-medium mb-1">Select Colleagues</p>
                <div className="max-h-32 overflow-y-auto border border-border dark:border-gray-800 rounded-lg p-2 space-y-1 text-xs">
                  {colleagues.filter((c) => c.user_id !== user?.id).map((c) => (
                    <label key={c.user_id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(c.user_id)}
                        onChange={() =>
                          setSelectedUserIds((prev) =>
                            prev.includes(c.user_id) ? prev.filter((x) => x !== c.user_id) : [...prev, c.user_id],
                          )
                        }
                      />
                      <span>{c.full_name} ({c.employee_code ?? c.email})</span>
                    </label>
                  ))}
                  {colleagues.filter((c) => c.user_id !== user?.id).length === 0 && (
                    <p className="text-muted">No other colleagues with active logins yet.</p>
                  )}
                </div>
              </div>
            )}
            <FormInput label="External Meeting Link" type="url" value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} placeholder="https://meet.google.com/..." />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busy}>{editingMeeting ? 'Save & Re-send .ics' : 'Send .ics Invites'}</Button>
            </div>
          </form>
        </div>
      )}

      <SlideOverDrawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.meeting.title ?? 'Meeting Details'}
        subtitle={detail ? `${formatDateTime(detail.meeting.start_at)} → ${formatDateTime(detail.meeting.end_at)}` : ''}
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-border dark:border-gray-800 p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-muted">Provider: <strong>{detail.meeting.provider}</strong></span>
                <StatusBadge tone={detail.meeting.status === 'CANCELLED' ? 'error' : 'brand'}>{detail.meeting.status}</StatusBadge>
              </div>
              {detail.meeting.meeting_link && (
                <p>Link: <a href={detail.meeting.meeting_link} target="_blank" rel="noreferrer" className="text-brand-600 dark:text-brand-200 underline">{detail.meeting.meeting_link}</a></p>
              )}
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-muted mb-2">Participants & RSVP Status ({detail.participants.length})</h4>
              <div className="divide-y divide-border dark:divide-gray-800 border border-border dark:border-gray-800 rounded-xl">
                {detail.participants.map((p) => (
                  <div key={p.user_id} className="px-4 py-2.5 flex items-center justify-between">
                    <div>
                      <p className="font-medium">{p.full_name}</p>
                      <p className="text-muted font-mono">{p.email}</p>
                    </div>
                    <StatusBadge tone={p.rsvp === 'ACCEPTED' ? 'success' : p.rsvp === 'DECLINED' ? 'error' : 'warning'}>{p.rsvp}</StatusBadge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
