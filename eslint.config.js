import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'assets/**/*', 'docs/**/*']
  },
  firebaseRulesPlugin.configs['flat/recommended']
];
