import { widgetsAvailable } from './available';

/** Android llama a esta tarea al poner el widget y cada hora, aunque la app esté cerrada. */
export function registerWidgets() {
  if (!widgetsAvailable) return;
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  registerWidgetTaskHandler(async ({ widgetAction, widgetInfo, renderWidget: draw }) => {
    if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
    const { getRepository } = require('../state/store') as typeof import('../state/store');
    const { renderWidget } = require('./render') as typeof import('./render');
    draw(renderWidget(widgetInfo.widgetName, getRepository()));
  });
}
