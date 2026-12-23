// Bottom tabs, in display order. Settings can't be hidden.
export const TABS = [
  { key: 'todo', label: 'To-do', icon: '✅' },
  { key: 'expense', label: 'Expense', icon: '💰' },
  { key: 'study', label: 'Study', icon: '📖' },
  { key: 'pdfs', label: 'PDFs', icon: '📄' },
  { key: 'home', label: 'Retire', icon: '🏠' },
  { key: 'goals', label: 'Goals', icon: '🎯' },
  { key: 'invest', label: 'Invest', icon: '💼' },
  { key: 'log', label: 'Log', icon: '✍️' },
  { key: 'market', label: 'Market', icon: '📈' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
];

// Tabs that need the retirement plan set up first
export const PLAN_TABS = ['home', 'goals', 'invest', 'log'];

export const visibleTabs = (settings) =>
  TABS.filter((t) => t.key === 'settings' || !(settings.hiddenTabs || []).includes(t.key));
