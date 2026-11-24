import type { ActionKind, Automation, AutomationEdge, AutomationNode, BlockConfig, ProcessField } from './model.ts';
import type { StageDefinition } from '../hrm/model.ts';

export type CanvasSelection = { kind: 'node' | 'edge'; id: string } | null;

export type DeleteIntent = {
  nodeIds: string[];
  edgeIds: string[];
};

/** Padding for React Flow fitView / single-node framing around floating side panels. */
export type FitPadding = {
  top: number | `${number}px`;
  right: number | `${number}px`;
  bottom: number | `${number}px`;
  left: number | `${number}px`;
};

export type ViewportRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

export type FitViewFrame =
  | { ready: true; padding: FitPadding; usableWidth: number; usableHeight: number }
  | { ready: false; reason: 'insufficient-area'; padding: FitPadding; usableWidth: number; usableHeight: number };

const BASE_PAD = 0.2;
/** Smallest usable canvas strip before fit is deferred (matches --generic-spacing-20 ≈ 60px + gap). */
const MIN_USABLE_PX = 80;

export function defaultFitPadding(basePad = BASE_PAD): FitPadding {
  return { top: basePad, right: basePad, bottom: basePad, left: basePad };
}

/** Visible panel box, or null when absent / CSS-hidden / zero-sized (e.g. display:none at ≤1100). */
export function visibleOverlayRect(
  canvas: ViewportRect,
  panel: ViewportRect | null | undefined,
): ViewportRect | null {
  if (!panel || panel.width <= 0 || panel.height <= 0) return null;
  const left = Math.max(canvas.left, panel.left);
  const right = Math.min(canvas.right, panel.right);
  const top = Math.max(canvas.top, panel.top);
  const bottom = Math.min(canvas.bottom, panel.bottom);
  const width = right - left;
  const height = bottom - top;
  if (width <= 0 || height <= 0) return null;
  return { left, top, right, bottom, width, height };
}

/** Inset (px) from a canvas edge covered by a visible overlapping panel on that side. */
export function sideInsetFromOverlay(
  canvas: ViewportRect,
  overlay: ViewportRect | null,
  side: 'left' | 'right',
): number {
  if (!overlay) return 0;
  if (side === 'left') return Math.max(0, Math.min(canvas.width, overlay.right - canvas.left));
  return Math.max(0, Math.min(canvas.width, canvas.right - overlay.left));
}

/**
 * Build fitView padding from measured canvas + visible panel rectangles.
 * Hidden / non-overlapping panels contribute 0 inset (no hardcoded 400px).
 * When remaining area is too small (full-bleed inspector), defer fitting with safe base padding.
 */
export function fitViewFrameFromMeasurements(input: {
  canvas: ViewportRect;
  leftPanel?: ViewportRect | null;
  rightPanel?: ViewportRect | null;
  minUsablePx?: number;
  basePad?: number;
}): FitViewFrame {
  const basePad = input.basePad ?? BASE_PAD;
  const minUsable = input.minUsablePx ?? MIN_USABLE_PX;
  const fallback = defaultFitPadding(basePad);
  const canvas = input.canvas;
  if (canvas.width <= 0 || canvas.height <= 0) {
    return { ready: false, reason: 'insufficient-area', padding: fallback, usableWidth: 0, usableHeight: 0 };
  }

  const leftOverlay = visibleOverlayRect(canvas, input.leftPanel ?? null);
  const rightOverlay = visibleOverlayRect(canvas, input.rightPanel ?? null);
  let left = sideInsetFromOverlay(canvas, leftOverlay, 'left');
  let right = sideInsetFromOverlay(canvas, rightOverlay, 'right');

  // If both overlays claim the same strip, prefer the larger claim but never exceed canvas width.
  if (left + right > canvas.width) {
    const usableWidth = Math.max(0, canvas.width - Math.max(left, right));
    return {
      ready: false,
      reason: 'insufficient-area',
      padding: fallback,
      usableWidth,
      usableHeight: canvas.height,
    };
  }

  const usableWidth = canvas.width - left - right;
  const usableHeight = canvas.height;
  if (usableWidth < minUsable || usableHeight < minUsable) {
    return {
      ready: false,
      reason: 'insufficient-area',
      padding: fallback,
      usableWidth,
      usableHeight,
    };
  }

  return {
    ready: true,
    usableWidth,
    usableHeight,
    padding: {
      top: basePad,
      bottom: basePad,
      left: left > 0 ? `${Math.round(left)}px` : basePad,
      right: right > 0 ? `${Math.round(right)}px` : basePad,
    },
  };
}

/** Resolve selection against the process currently drawn on the canvas (draft or published live). */
export function resolveSceneSelection(
  process: Automation,
  selected: CanvasSelection,
): { node: AutomationNode | undefined; edge: AutomationEdge | undefined } {
  if (!selected) return { node: undefined, edge: undefined };
  if (selected.kind === 'node') {
    return {
      node: process.nodes.find((node) => node.id === selected.id),
      edge: undefined,
    };
  }
  return {
    node: undefined,
    edge: process.edges.find((edge) => edge.id === selected.id),
  };
}

/** Prefer focusing a node that exists on the displayed process; ignore missing draft-only ids. */
export function resolveFocusNodeId(process: Automation, nodeId: string | undefined | null): string | null {
  if (!nodeId) return null;
  return process.nodes.some((node) => node.id === nodeId) ? nodeId : null;
}

/**
 * Scene field/stage labels for the canvas + live journal.
 * Prefer the run's stored context snapshots so renamed/deleted current catalog entries do not mislabel history.
 */
export function resolveSceneMetadata(input: {
  liveContext?: { fields?: ProcessField[]; stages?: StageDefinition[] } | null;
  example?: { fields: ProcessField[]; stages: StageDefinition[] } | null;
  currentFields: ProcessField[];
  currentStages: StageDefinition[];
}): { fields: ProcessField[]; stages: StageDefinition[] } {
  return {
    fields: input.liveContext?.fields ?? input.example?.fields ?? input.currentFields,
    stages: input.liveContext?.stages ?? input.example?.stages ?? input.currentStages,
  };
}

/** UI-only: changing set-field target must drop the previous field's typedValue/value. */
export function clearSetFieldSelection(field: string): Pick<BlockConfig, 'field' | 'value' | 'typedValue'> {
  return { field, value: '', typedValue: undefined };
}

/** UI-only: switching action kind clears obsolete editor values from the previous action. */
export function clearActionKindSelection(action: ActionKind): Partial<BlockConfig> {
  return {
    action,
    field: undefined,
    value: undefined,
    typedValue: undefined,
    owner: undefined,
    message: undefined,
    stageId: undefined,
    deadline: undefined,
    taskCreation: undefined,
    taskDeadline: undefined,
  };
}

export function deleteIntentFromIds(nodeIds: string[], edgeIds: string[] = []): DeleteIntent {
  return {
    nodeIds: [...new Set(nodeIds.filter(Boolean))],
    edgeIds: [...new Set(edgeIds.filter(Boolean))],
  };
}

export function deleteIntentFromSelection(
  process: Automation,
  selected: CanvasSelection,
): DeleteIntent | null {
  if (!selected) return null;
  if (selected.kind === 'node') {
    if (!process.nodes.some((node) => node.id === selected.id)) return null;
    return deleteIntentFromIds([selected.id]);
  }
  if (!process.edges.some((edge) => edge.id === selected.id)) return null;
  return deleteIntentFromIds([], [selected.id]);
}

/** Apply confirmed deletion: drop nodes and every edge attached to them / listed by id. */
export function applyDeleteIntent(process: Automation, intent: DeleteIntent): Automation {
  const nodeIds = new Set(intent.nodeIds);
  const edgeIds = new Set(intent.edgeIds);
  return {
    ...process,
    nodes: process.nodes.filter((node) => !nodeIds.has(node.id)),
    edges: process.edges.filter(
      (edge) =>
        !edgeIds.has(edge.id) && !nodeIds.has(edge.source) && !nodeIds.has(edge.target),
    ),
  };
}

export function describeDeleteIntent(
  process: Automation,
  intent: DeleteIntent,
): { title: string; subtitle?: string; body: string } {
  if (intent.nodeIds.length === 1 && intent.edgeIds.length === 0) {
    const node = process.nodes.find((item) => item.id === intent.nodeIds[0]);
    return {
      title: 'Удалить ноду?',
      subtitle: node?.title,
      body: 'Блок и все его связи будут удалены.',
    };
  }
  if (intent.nodeIds.length > 1) {
    return {
      title: `Удалить ноды (${intent.nodeIds.length})?`,
      body: 'Выбранные блоки и все их связи будут удалены.',
    };
  }
  if (intent.edgeIds.length === 1 && intent.nodeIds.length === 0) {
    const edge = process.edges.find((item) => item.id === intent.edgeIds[0]);
    return {
      title: 'Удалить связь?',
      subtitle: edge?.title || undefined,
      body: 'Выбранный переход будет удалён.',
    };
  }
  return {
    title: 'Удалить выбранное?',
    body: 'Выбранные элементы будут удалены.',
  };
}

/** Live-run strip title: candidate («Лид») vs participation («Участие»), not the same id twice. */
export function formatLiveRunHeading(
  statusLabel: string,
  leadId: number,
  candidateId?: number,
): string {
  if (candidateId != null && candidateId !== leadId) {
    return `${statusLabel} · Лид №${candidateId} · Участие ${leadId}`;
  }
  return `${statusLabel} · Участие ${leadId}`;
}

/** Programmatic / click focus request that must be consumed once (id + nonce). */
export type FocusRequest = { id: string; nonce: number };

export type FocusFitPlan = {
  /** Request waiting for usable canvas area (inspector overlay, etc.). */
  deferred: FocusRequest | null;
  /** Last nonce that already triggered a fit — never replay on unrelated resize. */
  consumedNonce: number | null;
};

export type FocusFitDecision = {
  next: FocusFitPlan;
  /** Fit this id now (area ready). */
  fitId: string | null;
};

/**
 * Advance focus-fit lifecycle.
 * - New nonce → fit if ready, else defer (replacing any older deferred).
 * - Same consumed nonce → noop (sidebar resize must not replay).
 * - Area becomes ready with deferred → fit deferred once, then consume.
 */
export function advanceFocusFitPlan(
  plan: FocusFitPlan,
  incoming: FocusRequest | null,
  ready: boolean,
): FocusFitDecision {
  if (incoming && incoming.nonce !== plan.consumedNonce) {
    if (!ready) {
      return {
        next: { deferred: incoming, consumedNonce: plan.consumedNonce },
        fitId: null,
      };
    }
    return {
      next: { deferred: null, consumedNonce: incoming.nonce },
      fitId: incoming.id,
    };
  }
  if (plan.deferred && ready) {
    return {
      next: { deferred: null, consumedNonce: plan.deferred.nonce },
      fitId: plan.deferred.id,
    };
  }
  return { next: plan, fitId: null };
}
