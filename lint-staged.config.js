export default {
  '*.{js,ts,tsx}': ['eslint --fix --max-warnings=0 --no-warn-ignored', 'prettier --write'],
  '*.{css,html,json,yaml}': 'prettier --write',
};
