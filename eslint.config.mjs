// Reglas de Sonar (las mismas que usa SonarQube para TypeScript). Se corren con `npm run lint`.
import sonarjs from 'eslint-plugin-sonarjs';
import tseslint from 'typescript-eslint';

export default [
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser, parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
  },
  sonarjs.configs.recommended,
];
