import type { Repository } from '../data/repository';
import { widgetData } from '../domain/widget';
import { LargeWidget, SmallWidget } from './widgets';

/** Los nombres tienen que coincidir con los de app.config.js. */
export const WIDGET_NAMES = ['ZentavoGrande', 'ZentavoChico'] as const;

export function renderWidget(name: string, repo: Repository) {
  const profile = repo.activeProfile();
  const data = widgetData({
    profile,
    expenses: repo.list('expenses', profile.id),
    debts: repo.list('debts', profile.id),
    incomes: repo.list('incomes', profile.id),
    deposits: repo.list('deposits', profile.id),
    locked: repo.setting('lock') === 'on',
  });
  return name === WIDGET_NAMES[1] ? <SmallWidget data={data} /> : <LargeWidget data={data} />;
}
