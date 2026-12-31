import type { Repository } from '../data/repository';
import { widgetsAvailable } from './available';

/** Vuelve a dibujar los widgets que haya en la pantalla de inicio. */
export async function syncWidgets(repo: Repository): Promise<void> {
  if (!widgetsAvailable) return;
  const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  const { renderWidget, WIDGET_NAMES } = require('./render') as typeof import('./render');
  try {
    for (const widgetName of WIDGET_NAMES) {
      await requestWidgetUpdate({ widgetName, renderWidget: () => renderWidget(widgetName, repo) });
    }
  } catch (error) {
    console.warn('No se pudo actualizar el widget', error);
  }
}
