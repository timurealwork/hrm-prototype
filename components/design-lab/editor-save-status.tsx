import { Text, TextVariant } from '@games-alabuga/ui-kit-dev-redesign';
import { CheckCircle2 } from 'lucide-react';
import './editor-save-status.css';

export function EditorSaveStatus({ dirty }: { dirty: boolean }) {
  return <Text className="lab-editor-save-status" variant={TextVariant.B3} aria-live="polite">
    <CheckCircle2 size={16} aria-hidden="true" />
    {dirty ? 'Есть изменения' : 'Сохранено'}
  </Text>;
}
