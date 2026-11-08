import type { Card } from '../../app/proto/kartochka-kandidata/crud-kartochki-kandidata/hr/data.ts';
import type { HistoryEvent, SavedComment } from '../../app/proto/lidy/istoriya-lida/model.ts';
import type { Automation } from '../automation/model.ts';

export type FieldType = 'text' | 'masked' | 'date' | 'time' | 'datetime' | 'url' | 'enum' | 'choice' | 'boolean' | 'file' | 'comment' | 'repeat' | 'number';
export type FieldDefinition = { id: string; key: string; label: string; type: FieldType; scope: 'candidate' | 'lead'; source: 'system' | '1c'; section: string; options?: readonly string[]; multiple?: boolean; mask?: string; retired?: boolean };
export type FieldValue = { value: unknown; confirmed?: boolean; origin?: string; previous?: { value: unknown; confirmed?: boolean; origin?: string; date: string }[] };
export type Candidate = { id: number; accountId?: string; mergedInto?: number; values: Record<string, FieldValue> };
export type LeadRecord = { id: number; candidateId: number; funnelId: string; stageId: string; owner: string; created: string; lastActivity?: string; active: boolean; archived: boolean; technical: boolean; previous: string; reason: string; closureReason?: 'transferred'; closedAt?: string; transferredToLeadId?: number; values: Record<string, FieldValue>; snapshot?: { candidateValues?: Record<string, FieldValue>; definitions: FieldDefinition[]; bindings: FieldBinding[] } };
export type StageDefinition = { id: string; title: string; order: number; transferEntry?: boolean; color?: string };
export type ProcessNode = { id: string; kind: 'stage'; stageId: string; x: number; y: number };
export type ProcessEdge = { id: string; source: string; target: string; title: string };
export type ProcessGraph = { nodes: ProcessNode[]; edges: ProcessEdge[]; viewport: { x: number; y: number; zoom: number } };
export type FieldBinding = { fieldId: string; fromStageId: string; required: boolean; enabled: boolean; hrOnly?: boolean };
export type FunnelConfig = {
  id: string; title: string; description?: string; programId: string; templateId: string;
  createdAt?: string; updatedAt?: string; draft?: boolean; archived?: boolean; kind?: 'employment';
  startStageId: string; stages: StageDefinition[]; bindings: FieldBinding[];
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
  drafts: Record<string, Draft>; legacy: Record<string, unknown>; nextId: number;
};
export type Update = (state: HrmState) => HrmState;
