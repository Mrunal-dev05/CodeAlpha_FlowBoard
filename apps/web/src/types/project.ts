export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface SubtaskItem {
  id: string;
  title: string;
  completed: boolean;
  position: number;
}

export interface TaskDependencyItem {
  id: string;
  blockerId: string;
  blocker: {
    id: string;
    title: string;
    status: string;
  };
}

export interface TimeEntryItem {
  id: string;
  minutes: number;
  note?: string;
  loggedAt?: string;
  user?: { id: string; name: string };
}

export interface TaskItem {
  id: string;
  projectId: string;
  milestoneId: string | null;
  title: string;
  description: string;
  status: string;
  priority: TaskPriority;
  position: number;
  assigneeId: string | null;
  assignee?: { id: string; name: string; avatarUrl?: string | null } | null;
  milestone?: { id: string; title: string } | null;
  tags: string[];
  startDate: string | null;
  dueDate: string | null;
  estimatedMinutes: number | null;
  version: number;
  subtasks: SubtaskItem[];
  blockedBy: TaskDependencyItem[];
  timeEntries: TimeEntryItem[];
}

export interface MilestoneItem {
  id: string;
  title: string;
  description: string;
  dueDate: string | null;
  status: "OPEN" | "COMPLETED" | "DELAYED";
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  color: string;
  visibility: "WORKSPACE" | "PRIVATE";
  status: string;
  customStatuses: string[];
  deadline: string | null;
  milestones?: MilestoneItem[];
  _count?: { tasks: number; milestones: number; members: number };
}

export type WorkspaceViewMode = "kanban" | "list" | "calendar" | "timeline";
