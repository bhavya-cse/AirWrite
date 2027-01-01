import type { LucideIcon } from 'lucide-react';
import {
  FileText,
  GitBranch,
  Hand,
  History,
  LayoutDashboard,
  PenTool,
  Settings,
  Sigma,
} from 'lucide-react';

export type NavGroup = 'workspace' | 'modules' | 'system';

export interface AppNavItem {
  readonly path: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly phase: string;
  readonly status: 'active' | 'upcoming';
  readonly group: NavGroup;
  readonly icon: LucideIcon;
}

export const APP_NAV_ITEMS: readonly AppNavItem[] = [
  {
    path: '/app',
    label: 'Dashboard',
    shortLabel: 'Home',
    description: 'System readiness, honest empty states, and workspace overview.',
    phase: 'Phase 2',
    status: 'active',
    group: 'workspace',
    icon: LayoutDashboard,
  },
  {
    path: '/app/studio',
    label: 'AirWrite Studio',
    shortLabel: 'Studio',
    description: 'Air-writing canvas with brush, eraser, undo/redo, export, and pointer fallback.',
    phase: 'Phases 3–4',
    status: 'upcoming',
    group: 'modules',
    icon: PenTool,
  },
  {
    path: '/app/recognize',
    label: 'Intelligence',
    shortLabel: 'Text',
    description: 'Line segmentation, TrOCR handwriting recognition, and optional LLM refinement.',
    phase: 'Phase 6',
    status: 'upcoming',
    group: 'modules',
    icon: FileText,
  },
  {
    path: '/app/math',
    label: 'Math Studio',
    shortLabel: 'Math',
    description: 'LaTeX confirmation, sandboxed SymPy solving, verified steps, and graphing.',
    phase: 'Phase 7',
    status: 'upcoming',
    group: 'modules',
    icon: Sigma,
  },
  {
    path: '/app/diagrams',
    label: 'Diagram Studio',
    shortLabel: 'Diagrams',
    description: 'Flowcharts, mind maps, trees, and geometric rough-sketch conversion.',
    phase: 'Phase 8',
    status: 'upcoming',
    group: 'modules',
    icon: GitBranch,
  },
  {
    path: '/app/control',
    label: 'Gesture Control',
    shortLabel: 'Control',
    description: 'In-app touchless cursor, dwell commands, remapping, calibration, and slides.',
    phase: 'Phase 5',
    status: 'upcoming',
    group: 'modules',
    icon: Hand,
  },
  {
    path: '/app/history',
    label: 'History',
    shortLabel: 'History',
    description: 'Search, filter, open, duplicate, export, and delete saved sessions.',
    phase: 'Phase 9',
    status: 'upcoming',
    group: 'system',
    icon: History,
  },
  {
    path: '/app/settings',
    label: 'Settings',
    shortLabel: 'Settings',
    description: 'Live API diagnostics, browser camera readiness check, and privacy status.',
    phase: 'Phase 2',
    status: 'active',
    group: 'system',
    icon: Settings,
  },
];

export const MOBILE_BOTTOM_NAV_PATHS: readonly string[] = [
  '/app',
  '/app/studio',
  '/app/control',
];
