import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Edit2, MessageSquare, Plus, Send, Settings, Trash2, UserPlus, Users, X } from 'lucide-react';
import { Button, Card, EmptyState, FormInput, FormSelect, SlideOverDrawer, StatusBadge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError, type TaskBoardStatus } from '@/lib/api';
import { essMeetingsApi, squadsApi } from '@/lib/employeePartnerApi';
import type { TaskRow, WorkGroupRow } from '@/types';
import type { GroupMemberRow, MeetingColleague, MyStandupHistoryRow, StandupsDayResponse, TaskCommentRow } from '@/types/employee-partner';
import { formatDate, formatDateTime } from '@/utils/format';

const COLUMNS: Array<{ key: TaskBoardStatus; label: string; tone: 'neutral' | 'warning' | 'info' | 'success' | 'error' }> = [
  { key: 'TODO', label: 'To-Do', tone: 'neutral' },
  { key: 'IN_PROGRESS', label: 'In Progress', tone: 'warning' },
  { key: 'REVIEW', label: 'Review', tone: 'info' },
  { key: 'COMPLETED', label: 'Completed', tone: 'success' },
  { key: 'BLOCKED', label: 'Blocked', tone: 'error' },
];

export function EmployeeSquadsPage() {
  const { role, isManager } = useAuth();
  const isAdmin = role === 'HR' || role === 'COMPANY_ADMIN';
  const canCreateGroup = isAdmin || isManager;

  const [view, setView] = useState<'board' | 'members' | 'myTasks' | 'standups'>('board');
  const [groups, setGroups] = useState<WorkGroupRow[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<number | null>(null);
  const [activeGroup, setActiveGroup] = useState<WorkGroupRow | null>(null);
  const [myRole, setMyRole] = useState<string | null>(null);
  const [members, setMembers] = useState<GroupMemberRow[]>([]);
  const [colleagues, setColleagues] = useState<MeetingColleague[]>([]);
  const [board, setBoard] = useState<Record<TaskBoardStatus, TaskRow[]>>({
    TODO: [],
    IN_PROGRESS: [],
    REVIEW: [],
    COMPLETED: [],
    BLOCKED: [],
  });
  const [myTasks, setMyTasks] = useState<TaskRow[]>([]);
  const [standups, setStandups] = useState<StandupsDayResponse | null>(null);
  const [myStandupHistory, setMyStandupHistory] = useState<MyStandupHistoryRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Create / Edit Group
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState(false);
  const [gName, setGName] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gType, setGType] = useState<'TEAM' | 'PROJECT' | 'DEPARTMENT'>('TEAM');
  const [gLeadId, setGLeadId] = useState('');
  const [gMemberIds, setGMemberIds] = useState<number[]>([]);

  // Add Member
  const [addEmpId, setAddEmpId] = useState('');
  const [addRole, setAddRole] = useState<'MEMBER' | 'LEAD'>('MEMBER');

  // Task create / edit
  const [taskOpen, setTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);
  const [tTitle, setTTitle] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [tPriority, setTPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  const [tAssignee, setTAssignee] = useState('');
  const [tDue, setTDue] = useState('');
  const [tProgress, setTProgress] = useState('0');

  // Task comments drawer
  const [activeTask, setActiveTask] = useState<TaskRow | null>(null);
  const [comments, setComments] = useState<TaskCommentRow[]>([]);
  const [commentBody, setCommentBody] = useState('');

  // Standup form
  const [yesterday, setYesterday] = useState('');
  const [todayPlan, setTodayPlan] = useState('');
  const [blockers, setBlockers] = useState('');

  const loadGroupData = useCallback(async (gid: number) => {
    const [detail, b, st] = await Promise.all([
      squadsApi.groupDetail(gid),
      squadsApi.board(gid),
      squadsApi.standups(gid),
    ]);
    setActiveGroup(detail.group);
    setMyRole(detail.my_role);
    setMembers(detail.members);
    setBoard(b);
    setStandups(st);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const from = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
      const [list, colList, mTasks, mStand] = await Promise.all([
        squadsApi.groups(),
        essMeetingsApi.colleagues().catch(() => []),
        !isAdmin ? squadsApi.myTasks().catch(() => []) : Promise.resolve([]),
        !isAdmin ? squadsApi.myStandups(from, today).catch(() => []) : Promise.resolve([]),
      ]);
      setGroups(list);
      setColleagues(colList);
      setMyTasks(mTasks);
      setMyStandupHistory(mStand);
      const gid = activeGroupId && list.some((g) => g.id === activeGroupId) ? activeGroupId : list[0]?.id ?? null;
      setActiveGroupId(gid);
      if (gid) await loadGroupData(gid);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load squads.');
    } finally {
      setLoading(false);
    }
  }, [activeGroupId, isAdmin, loadGroupData]);

  useEffect(() => {
    load();
  }, [load]);

  const canManageGroup = isAdmin || myRole === 'LEAD';

  const openCreateGroup = () => {
    setEditingGroup(false);
    setGName('');
    setGDesc('');
    setGType('TEAM');
    setGLeadId('');
    setGMemberIds([]);
    setGroupModalOpen(true);
  };

  const openEditGroup = () => {
    if (!activeGroup) return;
    setEditingGroup(true);
    setGName(activeGroup.name);
    setGDesc(activeGroup.description ?? '');
    setGLeadId(activeGroup.lead_employee_id ? String(activeGroup.lead_employee_id) : '');
    setGroupModalOpen(true);
  };

  const saveGroup = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (editingGroup && activeGroupId) {
        await squadsApi.updateGroup(activeGroupId, {
          name: gName.trim(),
          description: gDesc.trim() || undefined,
          ...(isAdmin ? { lead_employee_id: gLeadId ? Number(gLeadId) : null } : {}),
        });
        setInfo('Squad updated.');
      } else {
        const created = await squadsApi.createGroup({
          name: gName.trim(),
          description: gDesc.trim() || undefined,
          group_type: gType,
          lead_employee_id: gLeadId ? Number(gLeadId) : undefined,
          member_employee_ids: gMemberIds,
        });
        setActiveGroupId(created.id);
        setInfo('Squad created.');
      }
      setGroupModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save squad.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroupId || !addEmpId) return;
    setBusy(true);
    try {
      await squadsApi.addMember(activeGroupId, { employee_id: Number(addEmpId), member_role: addRole });
      setAddEmpId('');
      await loadGroupData(activeGroupId);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to add member.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (empId: number) => {
    if (!activeGroupId) return;
    setBusy(true);
    try {
      await squadsApi.removeMember(activeGroupId, empId);
      await loadGroupData(activeGroupId);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to remove member.');
    } finally {
      setBusy(false);
    }
  };

  const openCreateTask = () => {
    setEditingTask(null);
    setTTitle('');
    setTDesc('');
    setTPriority('MEDIUM');
    setTAssignee('');
    setTDue('');
    setTProgress('0');
    setTaskOpen(true);
  };

  const openEditTask = (t: TaskRow) => {
    setEditingTask(t);
    setTTitle(t.title);
    setTDesc(t.description ?? '');
    setTPriority(t.priority);
    setTAssignee(t.assignee_employee_id ? String(t.assignee_employee_id) : '');
    setTDue(t.due_date ? String(t.due_date).slice(0, 10) : '');
    setTProgress(String(t.progress_percent ?? 0));
    setTaskOpen(true);
  };

  const saveTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroupId) return;
    setBusy(true);
    try {
      const progressNum = Math.min(100, Math.max(0, Number(tProgress || 0)));
      if (editingTask) {
        await squadsApi.updateTask(editingTask.id, {
          title: tTitle.trim(),
          description: tDesc.trim() || undefined,
          priority: tPriority,
          assignee_employee_id: tAssignee ? Number(tAssignee) : null,
          due_date: tDue || null,
          progress_percent: progressNum,
        });
      } else {
        await squadsApi.createTask(activeGroupId, {
          title: tTitle.trim(),
          description: tDesc.trim() || undefined,
          priority: tPriority,
          assignee_employee_id: tAssignee ? Number(tAssignee) : undefined,
          due_date: tDue || undefined,
          progress_percent: progressNum,
        });
      }
      setTaskOpen(false);
      setEditingTask(null);
      setTTitle('');
      await loadGroupData(activeGroupId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save task.');
    } finally {
      setBusy(false);
    }
  };

  const moveTask = async (taskId: number, status: TaskBoardStatus) => {
    if (!activeGroupId) return;
    await squadsApi.moveTask(taskId, status);
    await loadGroupData(activeGroupId);
  };

  const openTaskComments = async (task: TaskRow) => {
    setActiveTask(task);
    setComments(await squadsApi.comments(task.id));
  };

  const postComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTask || !commentBody.trim()) return;
    setBusy(true);
    try {
      await squadsApi.addComment(activeTask.id, commentBody.trim());
      setCommentBody('');
      setComments(await squadsApi.comments(activeTask.id));
      if (activeGroupId) await loadGroupData(activeGroupId);
    } finally {
      setBusy(false);
    }
  };

  const submitStandup = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroupId) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await squadsApi.postStandup(activeGroupId, {
        yesterday: yesterday.trim() || undefined,
        today: todayPlan.trim() || undefined,
        blockers: blockers.trim() || undefined,
      });
      setInfo('Daily standup posted.');
      await loadGroupData(activeGroupId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to post standup.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-primary dark:text-gray-100">Teams, Kanban Tasks & Standups</h1>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <p className="text-sm text-muted">Manage TEAM, PROJECT, or DEPARTMENT tasks across 5 workflow statuses.</p>
            {activeGroup && (
              activeGroup.acting_manager_hr || !activeGroup.lead_employee_id ? (
                <StatusBadge tone="info">Acting Operational Manager: HR</StatusBadge>
              ) : (
                <StatusBadge tone="success">Manager: {activeGroup.lead_name ?? 'Assigned Lead'}</StatusBadge>
              )
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {groups.length > 0 && (
            <>
              <div className="w-52">
                <FormSelect
                  value={String(activeGroupId ?? '')}
                  onChange={(e) => setActiveGroupId(Number(e.target.value))}
                  options={groups.map((g) => ({ label: `${g.name} (${g.group_type})`, value: String(g.id) }))}
                />
              </div>
              {canManageGroup && (
                <Button size="sm" variant="outline" onClick={openEditGroup} leftIcon={<Settings size={14} />}>Edit Squad</Button>
              )}
              <Button size="sm" leftIcon={<Plus size={14} />} onClick={openCreateTask}>New Task</Button>
            </>
          )}
          {canCreateGroup && (
            <Button size="sm" variant="secondary" leftIcon={<Plus size={14} />} onClick={openCreateGroup}>New Squad</Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-border dark:border-gray-800 overflow-x-auto">
        <button type="button" onClick={() => setView('board')} className={`h-10 px-4 text-sm font-medium border-b-2 ${view === 'board' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'}`}>
          Kanban Board
        </button>
        <button type="button" onClick={() => setView('members')} className={`h-10 px-4 text-sm font-medium border-b-2 ${view === 'members' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'}`}>
          Squad Members ({members.length})
        </button>
        {!isAdmin && (
          <>
            <button type="button" onClick={() => setView('myTasks')} className={`h-10 px-4 text-sm font-medium border-b-2 ${view === 'myTasks' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'}`}>
              My Tasks ({myTasks.length})
            </button>
            <button type="button" onClick={() => setView('standups')} className={`h-10 px-4 text-sm font-medium border-b-2 ${view === 'standups' ? 'border-brand-500 text-brand-600 dark:text-brand-200' : 'border-transparent text-muted'}`}>
              Standup History ({myStandupHistory.length})
            </button>
          </>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-error-100 bg-error-50 dark:border-error-700/60 dark:bg-error-700/20 px-4 py-3 flex items-center gap-2 text-xs text-error-700 dark:text-error-100">
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}
      {info && (
        <div className="rounded-xl border border-success-100 bg-success-50 dark:border-success-700/60 dark:bg-success-700/20 px-4 py-3 flex items-center gap-2 text-xs text-success-700 dark:text-success-100">
          <CheckCircle2 size={16} /> <span>{info}</span>
        </div>
      )}

      {!loading && groups.length === 0 && (view === 'board' || view === 'members') ? (
        <Card>
          <EmptyState
            icon={<Users size={22} />}
            title={isAdmin ? 'No work squads created yet' : 'Not in any squad yet'}
            description={canCreateGroup ? 'Create the first squad above to organize teams and tasks.' : 'Ask your manager or HR to add you to a work group.'}
          />
        </Card>
      ) : view === 'members' ? (
        <div className="space-y-6">
          {canManageGroup && (
            <Card title="Add Member to Squad" subtitle={activeGroup?.name}>
              <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <FormSelect
                  label="Colleague"
                  required
                  value={addEmpId}
                  onChange={(e) => setAddEmpId(e.target.value)}
                  placeholder="Select employee"
                  options={colleagues
                    .filter((c): c is MeetingColleague & { employee_id: number } => c.employee_id !== null && !members.some((m) => m.employee_id === c.employee_id))
                    .map((c) => ({
                      label: `${c.full_name} (${c.employee_code ?? c.email})`,
                      value: String(c.employee_id),
                    }))}
                />
                <FormSelect
                  label="Squad Role"
                  value={addRole}
                  onChange={(e) => setAddRole(e.target.value as 'MEMBER' | 'LEAD')}
                  options={[{ label: 'Member', value: 'MEMBER' }, { label: 'Lead', value: 'LEAD' }]}
                />
                <Button type="submit" variant="secondary" isLoading={busy} disabled={!addEmpId} leftIcon={<UserPlus size={14} />}>Add Member</Button>
              </form>
            </Card>
          )}
          <Card title={`Members (${members.length})`} padded={false}>
            <div className="divide-y divide-border dark:divide-gray-800 text-xs">
              {members.map((m) => (
                <div key={m.employee_id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-primary dark:text-gray-100">{m.first_name} {m.last_name} <span className="font-mono text-muted">({m.employee_code})</span></p>
                    <p className="text-muted font-mono">{m.work_email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={m.member_role === 'LEAD' ? 'brand' : 'neutral'}>{m.member_role}</StatusBadge>
                    {canManageGroup && (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => handleRemoveMember(m.employee_id)}><Trash2 size={13} className="text-error" /></Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : view === 'myTasks' ? (
        <Card padded={false} title="My Assigned Open Tasks" subtitle="Open tasks assigned to you across all squads">
          {myTasks.length === 0 ? (
            <EmptyState title="No open tasks assigned to you" />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800 text-xs">
              {myTasks.map((t) => (
                <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">{t.title}</p>
                    <p className="text-muted">{t.group_name ?? `Squad #${t.group_id}`} · Due {t.due_date ? formatDate(t.due_date) : 'No due date'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={t.priority === 'URGENT' || t.priority === 'HIGH' ? 'error' : 'neutral'}>{t.priority}</StatusBadge>
                    <StatusBadge tone="brand">{t.status}</StatusBadge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : view === 'standups' ? (
        <Card padded={false} title="My Standup History (Last 30 Days)">
          {myStandupHistory.length === 0 ? (
            <EmptyState title="No standups logged in the last 30 days" />
          ) : (
            <div className="divide-y divide-border dark:divide-gray-800 text-xs">
              {myStandupHistory.map((s) => (
                <div key={s.id} className="px-5 py-3 space-y-1">
                  <div className="flex justify-between font-medium">
                    <span>{s.group_name}</span>
                    <span className="font-mono text-muted">{formatDate(s.standup_date)}</span>
                  </div>
                  {s.yesterday && <p className="text-muted">Yesterday: {s.yesterday}</p>}
                  {s.today && <p className="text-primary dark:text-gray-200">Today: {s.today}</p>}
                  {s.blockers && <p className="text-error">Blockers: {s.blockers}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
            {COLUMNS.map((col, idx) => (
              <div key={col.key} className="bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-border dark:border-gray-800 flex flex-col">
                <div className="flex items-center justify-between px-4 h-11 border-b border-border dark:border-gray-800">
                  <StatusBadge tone={col.tone}>{col.label}</StatusBadge>
                  <span className="text-xs font-mono text-muted">{(board[col.key] ?? []).length}</span>
                </div>
                <div className="p-3 space-y-2.5 min-h-[140px]">
                  {(board[col.key] ?? []).map((t) => {
                    const pct = t.progress_percent ?? 0;
                    return (
                    <div key={t.id} className="bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-lg p-3 shadow-card space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium leading-snug">{t.title}</p>
                        <StatusBadge tone={t.priority === 'HIGH' || t.priority === 'URGENT' ? 'error' : 'neutral'}>{t.priority}</StatusBadge>
                      </div>
                      <p className="text-[11px] text-muted">{t.assignee_name ?? 'Unassigned'} {t.due_date ? `· ${t.due_date}` : ''}</p>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-mono text-muted">
                          <span>Progress</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                          <div className="h-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => openTaskComments(t)} className="text-[11px] text-muted hover:text-primary inline-flex items-center gap-1">
                            <MessageSquare size={12} /> Comments
                          </button>
                          <button type="button" onClick={() => openEditTask(t)} className="text-[11px] text-muted hover:text-primary inline-flex items-center gap-1">
                            <Edit2 size={11} /> Edit
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {idx > 0 && (
                            <button type="button" onClick={() => moveTask(t.id, COLUMNS[idx - 1].key)} className="text-[11px] text-muted hover:underline">←</button>
                          )}
                          {idx < COLUMNS.length - 1 && (
                            <button type="button" onClick={() => moveTask(t.id, COLUMNS[idx + 1].key)} className="text-[11px] font-medium text-brand-600 dark:text-brand-200 hover:underline">Move →</button>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {!isAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card title="Post Daily Standup" subtitle={standups ? `Date: ${standups.date}` : ''}>
                <form onSubmit={submitStandup} className="space-y-3">
                  <FormInput label="Yesterday" value={yesterday} onChange={(e) => setYesterday(e.target.value)} placeholder="Completed API wiring…" />
                  <FormInput label="Today" value={todayPlan} onChange={(e) => setTodayPlan(e.target.value)} placeholder="Shipping Kanban comments…" />
                  <FormInput label="Blockers" value={blockers} onChange={(e) => setBlockers(e.target.value)} placeholder="None" />
                  <Button type="submit" variant="secondary" size="sm" isLoading={busy} leftIcon={<Send size={13} />}>Post Standup</Button>
                </form>
              </Card>

              <Card title="Squad Standup Status" subtitle={standups ? `${standups.posted.length} posted · ${standups.not_posted.length} pending` : ''}>
                {standups && (
                  <div className="space-y-3 text-xs">
                    {standups.posted.map((p) => (
                      <div key={p.id} className="rounded-lg border border-border dark:border-gray-800 p-3 space-y-1">
                        <div className="flex justify-between"><strong className="text-primary dark:text-gray-100">{p.employee_name}</strong><StatusBadge tone="success">Posted</StatusBadge></div>
                        {p.today && <p className="text-muted">Today: {p.today}</p>}
                        {p.blockers && <p className="text-error">Blockers: {p.blockers}</p>}
                      </div>
                    ))}
                    {standups.not_posted.length > 0 && (
                      <p className="text-muted">Not posted yet: {standups.not_posted.map((m) => m.employee_name).join(', ')}</p>
                    )}
                  </div>
                )}
              </Card>
            </div>
          )}
          {isAdmin && standups && (
            <Card title="Squad Standup Supervision" subtitle={`${standups.posted.length} posted · ${standups.not_posted.length} pending (${standups.date})`}>
              <div className="space-y-3 text-xs">
                {standups.posted.map((p) => (
                  <div key={p.id} className="rounded-lg border border-border dark:border-gray-800 p-3 space-y-1">
                    <div className="flex justify-between"><strong className="text-primary dark:text-gray-100">{p.employee_name}</strong><StatusBadge tone="success">Posted</StatusBadge></div>
                    {p.today && <p className="text-muted">Today: {p.today}</p>}
                    {p.blockers && <p className="text-error">Blockers: {p.blockers}</p>}
                  </div>
                ))}
                {standups.not_posted.length > 0 && (
                  <p className="text-muted">Not posted yet: {standups.not_posted.map((m) => m.employee_name).join(', ')}</p>
                )}
              </div>
            </Card>
          )}
        </>
      )}

      {groupModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setGroupModalOpen(false)} />
          <form onSubmit={saveGroup} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold">{editingGroup ? 'Edit Squad' : 'Create Work Squad'}</h3>
              <button type="button" onClick={() => setGroupModalOpen(false)}><X size={18} /></button>
            </div>
            <FormInput label="Squad Name" required value={gName} onChange={(e) => setGName(e.target.value)} placeholder="Platform Engineering" />
            <FormInput label="Description" value={gDesc} onChange={(e) => setGDesc(e.target.value)} />
            {(isAdmin || !editingGroup) && (
              <FormSelect
                label="Assigned Team Manager (Lead)"
                placeholder="No Assigned Manager (HR Acts as Operational Manager)"
                value={gLeadId}
                onChange={(e) => setGLeadId(e.target.value)}
                options={colleagues
                  .filter((c): c is MeetingColleague & { employee_id: number } => c.employee_id !== null)
                  .map((c) => ({ label: c.full_name, value: String(c.employee_id) }))}
              />
            )}
            {!editingGroup && (
              <>
                <FormSelect
                  label="Type"
                  value={gType}
                  onChange={(e) => setGType(e.target.value as typeof gType)}
                  options={[
                    { label: 'Team', value: 'TEAM' },
                    { label: 'Project', value: 'PROJECT' },
                    { label: 'Department', value: 'DEPARTMENT' },
                  ]}
                />
                {colleagues.some((c) => c.employee_id !== null) && !editingGroup && (
                  <div>
                    <p className="text-xs font-medium mb-1">Initial Members</p>
                    <div className="max-h-32 overflow-y-auto border border-border dark:border-gray-800 rounded-lg p-2 space-y-1 text-xs">
                      {colleagues
                        .filter((c): c is MeetingColleague & { employee_id: number } => c.employee_id !== null)
                        .map((c) => (
                        <label key={c.employee_id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={gMemberIds.includes(c.employee_id)}
                            onChange={() =>
                              setGMemberIds((prev) =>
                                prev.includes(c.employee_id) ? prev.filter((x) => x !== c.employee_id) : [...prev, c.employee_id],
                              )
                            }
                          />
                          <span>{c.full_name} ({c.employee_code ?? c.email})</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setGroupModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="secondary" isLoading={busy}>{editingGroup ? 'Save Changes' : 'Create Squad'}</Button>
            </div>
          </form>
        </div>
      )}

      {taskOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setTaskOpen(false)} />
          <form onSubmit={saveTask} className="relative w-full max-w-md bg-card dark:bg-gray-900 border border-border dark:border-gray-800 rounded-xl shadow-pop p-6 space-y-4">
            <h3 className="text-base font-semibold">{editingTask ? 'Edit Squad Task' : 'Create Squad Task'}</h3>
            <FormInput label="Task Title" required value={tTitle} onChange={(e) => setTTitle(e.target.value)} />
            <FormInput label="Description (optional)" value={tDesc} onChange={(e) => setTDesc(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <FormSelect label="Priority" value={tPriority} onChange={(e) => setTPriority(e.target.value as typeof tPriority)} options={[
                { label: 'Low', value: 'LOW' }, { label: 'Medium', value: 'MEDIUM' }, { label: 'High', value: 'HIGH' }, { label: 'Urgent', value: 'URGENT' },
              ]} />
              <FormInput label="Due Date" type="date" value={tDue} onChange={(e) => setTDue(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormSelect label="Assignee" placeholder="Unassigned" value={tAssignee} onChange={(e) => setTAssignee(e.target.value)} options={members.map((m) => ({ label: `${m.first_name} ${m.last_name}`, value: String(m.employee_id) }))} />
              <FormInput label="Progress (%)" type="number" min={0} max={100} value={tProgress} onChange={(e) => setTProgress(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setTaskOpen(false)}>Cancel</Button><Button type="submit" variant="secondary" isLoading={busy}>{editingTask ? 'Save Task' : 'Add Task'}</Button></div>
          </form>
        </div>
      )}

      <SlideOverDrawer open={Boolean(activeTask)} onClose={() => setActiveTask(null)} title={activeTask?.title} subtitle="Task Comments">
        {activeTask && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" variant="ghost" onClick={async () => { await squadsApi.deleteTask(activeTask.id); setActiveTask(null); if (activeGroupId) await loadGroupData(activeGroupId); }} leftIcon={<Trash2 size={13} className="text-error" />}>
                Delete Task
              </Button>
            </div>
            <div className="space-y-2.5">
              {comments.map((c) => (
                <div key={c.id} className="rounded-lg border border-border dark:border-gray-800 p-3 text-xs">
                  <div className="flex justify-between font-medium"><span>{c.author}</span><span className="font-mono text-muted">{formatDateTime(c.created_at)}</span></div>
                  <p className="mt-1 text-primary dark:text-gray-200">{c.body}</p>
                </div>
              ))}
            </div>
            <form onSubmit={postComment} className="flex gap-2">
              <FormInput placeholder="Write a comment…" value={commentBody} onChange={(e) => setCommentBody(e.target.value)} />
              <Button type="submit" size="sm" variant="secondary" isLoading={busy}>Send</Button>
            </form>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
