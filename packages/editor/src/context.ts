import { createContext, useContext } from 'react';
import { EDITOR_LABELS, type EditorLabels } from './labels';

export const LabelsContext = createContext<EditorLabels>(EDITOR_LABELS.ru);
export const useLabels = () => useContext(LabelsContext);
