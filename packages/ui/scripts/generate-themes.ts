import { writeFileSync } from 'node:fs';
import { createThemesCss } from '../src/themes/css.ts';

writeFileSync(new URL('../src/styles/themes.css', import.meta.url), createThemesCss());
