import { FileText, Link2, PlayCircle, type LucideIcon } from 'lucide-react';
import type { MaterialKind } from '../../../api/lms';

export const MATERIAL_ICON: Record<MaterialKind, LucideIcon> = {
  LINK: Link2,
  DOCUMENT: FileText,
  RECORDING: PlayCircle,
};

export const MATERIAL_LABEL: Record<MaterialKind, string> = {
  LINK: 'Link',
  DOCUMENT: 'Reading',
  RECORDING: 'Recording',
};
