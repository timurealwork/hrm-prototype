import type { Card } from '../../app/proto/kartochka-kandidata/crud-kartochki-kandidata/hr/data.ts';
import type { HistoryEvent, SavedComment } from '../../app/proto/lidy/istoriya-lida/model.ts';
import type { Automation } from '../automation/model.ts';
import type { Simulation } from '../automation/runtime.ts';

export type FieldType = 'text' | 'masked' | 'date' | 'time' | 'datetime' | 'url' | 'enum' | 'choice' | 'boolean' | 'file' | 'comment' | 'repeat' | 'number' | 'textarea' | 'richtext' | 'address' | 'money' | 'email' | 'phone' | 'employee' | 'entity';
export type FieldSettings = { maxLength?: number; min?: number; max?: number; precision?: number; integer?: boolean; pattern?: string; currency?: string; accept?: string; maxSize?: number };
export type FieldDefinition = { id: string; key: string; label: string; type: FieldType; scope: 'candidate' | 'lead'; source: 'system' | '1c' | 'custom'; section: string; options?: readonly string[]; choices?: { id: string; label: string }[]; multiple?: boolean; mask?: string; retired?: boolean; funnelId?: string; required?: boolean; defaultValue?: unknown; hint?: string; settings?: FieldSettings };
export type StoredFile = { id: string; name: string; size: number; mime: string };
export type MoneyValue = { amount: number; currency: string };
export type HrmTask = { id: string; leadId: number; runId: string; nodeId: string; title: string; description: string; creator: string; assignee: string; startsAt?: string; endsAt?: string; deadline?: string; important: boolean; allowDeadlineChange: boolean; plannedMinutes: number; tags: string[]; status: 'open' | 'completed'; createdAt: string; completedAt?: string };
export type HrmNotification = { id: string; leadId: number; runId: string; nodeId: string; recipient: string; title: string; text: string; createdAt: string; read: boolean };
export type ProcessRun = { id: string; leadId: number; funnelId: string; automationId: string; createdAt: string; simulation: Omit<Simulation, 'fired'> & { fired: string[] } };
export type FieldValue = { value: unknown; confirmed?: boolean; origin?: string; previous?: { value: unknown; confirmed?: boolean; origin?: string; date: string }[] };
export type Candidate = { id: number; accountId?: string; mergedInto?: number; values: Record<string, FieldValue> };
export type LeadRecord = { id: number; candidateId: number; funnelId: string; stageId: string; owner: string; created: string; lastActivity?: string; active: boolean; archived: boolean; technical: boolean; previous: string; reason: string; closureReason?: 'transferred'; closedAt?: string; transferredToLeadId?: number; values: Record<string, FieldValue>; snapshot?: { candidateValues?: Record<string, FieldValue>; definitions: FieldDefinition[]; bindings: FieldBinding[] } };
export type StageDefinition = { id: string; title: string; order: number; transferEntry?: boolean; color?: string; archiveStage?: boolean };
export type ProcessNode = { id: string; kind: 'stage'; stageId: string; x: number; y: number };
export type ProcessEdge = { id: string; source: string; target: string; title: string };
export type FunnelTunnel = { id: string; sourceFunnelId?: string; sourceStageId: string; targetFunnelId: string; targetStageId: string };
export type ProcessGraph = { nodes: ProcessNode[]; edges: ProcessEdge[]; viewport: { x: number; y: number; zoom: number }; tunnels?: FunnelTunnel[] };
export type FieldBinding = { fieldId: string; fromStageId: string; required: boolean; enabled: boolean; hrOnly?: boolean };
export type FunnelConfig = {
  id: string; title: string; description?: string; programId: string; templateId: string;
  createdAt?: string; updatedAt?: string; draft?: boolean; archived?: boolean; kind?: 'employment';
  // The entry stage stays available to lead creation even when its graph role is cleared.
  startStageId: string; manualStartStage?: true | null; finalStageId?: string | null; stages: StageDefinition[]; bindings: FieldBinding[];
  graph?: ProcessGraph;
  automations?: Automation[];
  canTransferOut?: boolean; canReceive?: boolean;
};
export type MatchStatus = 'Не проверено' | 'Отложено' | 'Не дубликат' | 'Объединено';
export type MatchDecision = { status: MatchStatus; evidence: string; updated: string; operationId?: string };
export type MergeOperation = { id: string; candidateId: number; sourceIds: number[]; date: string; author: string; activeLeadId: number | null; values: Record<string, FieldValue>; archived: LeadRecord[]; candidates: Candidate[] };
export type Draft = { name: string; phone: string; telegram: string; email: string; city: string; source: string };
export type MergeSelectionDraft = { choices: Record<string, number | null>; targetFunnelId: string; fingerprint: string };
export type HrmState = {
  version: 1; revision: number; candidates: Record<number, Candidate>; leads: Record<number, LeadRecord>;
  definitions: Record<string, FieldDefinition>; funnels: FunnelConfig[]; events: HistoryEvent[]; comments: SavedComment[];
  templates: Card[]; trash: { card: Card; deletedAt: string }[]; connections: Record<string, string[]>; processWarnings: Record<string, Record<string, string>>;
  views: Record<string, string>; decisions: Record<string, MatchDecision>; operations: Record<string, MergeOperation>;
  mergeDrafts?: Record<string, MergeSelectionDraft>;
  kanbanOrder?: Record<string, number[]>;
  runs?: Record<string, ProcessRun>;
  tasks?: Record<string, HrmTask>;
  notifications?: Record<string, HrmNotification>;
  drafts: Record<string, Draft>; legacy: Record<string, unknown>; nextId: number;
};
export type Update = (state: HrmState) => HrmState;
