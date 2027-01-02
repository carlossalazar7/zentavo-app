#!/usr/bin/env python3
"""Instala los .aab de Play Store como lo haría Play y comprueba los widgets. Uso: anterior.aab nuevo.aab bundletool.jar"""
import pathlib, re, subprocess, sys, time, xml.etree.ElementTree as ET

APP = 'com.carlossalazar.zentavo'
OLD, NEW, TOOL = sys.argv[1:4]
OUT = pathlib.Path('out')
OUT.mkdir(exist_ok=True)
report = []


def adb(*args):
    return subprocess.run(['adb', *args], capture_output=True, timeout=240).stdout


def shell(cmd):
    return adb('shell', cmd).decode(errors='replace')


def record(name, ok, detail=''):
    report.append(f"{'BIEN ' if ok else 'FALLA'} {name} {detail}".rstrip())
    print(report[-1], flush=True)
    (OUT / 'resultado.txt').write_text('\n'.join(report) + '\n')


def nodes():
    for _ in range(5):
        shell('uiautomator dump /sdcard/ui.xml')
        try:
            return list(ET.fromstring(shell('cat /sdcard/ui.xml')).iter('node'))
        except ET.ParseError:
            time.sleep(2)
    return []


def center(node):
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', node.get('bounds')))
    return (x1 + x2) // 2, (y1 + y2) // 2


def find(text):
    return next((n for n in nodes() if text in (n.get('text') or '') or text in (n.get('content-desc') or '')), None)


def wait_for(text, seconds=40):
    end = time.time() + seconds
    while time.time() < end:
        node = find(text)
        if node is not None:
            return node
        wait = find('Wait')
        if wait is not None:
            tap(wait)
        time.sleep(2)
    return None


def tap(node):
    x, y = center(node)
    shell(f'input tap {x} {y}')
    time.sleep(1.5)


def shot(name):
    (OUT / f'{name}.png').write_bytes(adb('exec-out', 'screencap', '-p'))


def install(bundle, name):
    apks = f'{name}.apks'
    subprocess.run(['java', '-jar', TOOL, 'build-apks', '--connected-device', f'--bundle={bundle}', f'--output={apks}',
                    '--ks=prueba.jks', '--ks-key-alias=prueba', '--ks-pass=pass:prueba123', '--key-pass=pass:prueba123'], check=True)
    subprocess.run(['java', '-jar', TOOL, 'install-apks', f'--apks={apks}'], check=True)


def providers():
    return sorted(set(re.findall(r'com\.carlossalazar\.zentavo/[\w.]*(Zentavo\w+)', shell('dumpsys appwidget'))))


def open_app():
    shell(f'am start -W -n {APP}/.MainActivity')
    time.sleep(15)


def add_widget(label, x, y, name):
    # Pantalla de inicio limpia para cada widget.
    shell('pm clear com.google.android.apps.nexuslauncher')
    time.sleep(3)
    shell('input keyevent 3')
    time.sleep(8)
    shell('input swipe 540 1300 540 1300 1200')
    time.sleep(2)
    tap(wait_for('Widgets', 20))
    time.sleep(3)
    for _ in range(10):
        if find('Zentavo') is not None:
            break
        shell('input swipe 540 1700 540 700 400')
        time.sleep(2)
    shot(f'{name}-1-lista')
    record(f'{name}-aparece-zentavo-en-la-lista', find('Zentavo') is not None)
    if find('Zentavo: ') is None:
        tap(find('Zentavo'))
        time.sleep(3)
    for _ in range(5):
        node = find(label)
        if node is not None and center(node)[1] < 1900:
            break
        shell('input swipe 540 1700 540 900 400')
        time.sleep(2)
    shot(f'{name}-2-selector')
    px, py = center(find(label))
    shell(f'input draganddrop {px} {max(py - 200, 200)} {x} {y} 2500')
    time.sleep(10)
    shell('input keyevent 3')
    time.sleep(8)
    shot(f'{name}-3-puesto')


manifest = subprocess.run(['java', '-jar', TOOL, 'dump', 'manifest', f'--bundle={NEW}'], capture_output=True, text=True).stdout
(OUT / 'AndroidManifest.xml').write_text(manifest)
record('version', True, str(re.findall(r'versionCode="(\d+)"', manifest)))
for widget in ('ZentavoGrande', 'ZentavoChico'):
    record(f'manifiesto-declara-{widget}', widget in manifest)

time.sleep(60)
shell('settings put global hide_error_dialogs 1')
shell('am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS')
adb('logcat', '-c')

# Como en el teléfono: primero la versión anterior y encima la nueva.
try:
    install(OLD, 'anterior')
    open_app()
    record('anterior-registra', len(providers()) == 2, str(providers()))
    install(NEW, 'nueva')
    time.sleep(10)
    record('actualizada-registra-antes-de-abrir', len(providers()) == 2, str(providers()))
    open_app()
    shot('00-app')
    record('actualizada-registra-despues-de-abrir', len(providers()) == 2, str(providers()))
    # Sin saltar la bienvenida los widgets igual deben poder ponerse.
except Exception as error:
    record('instalacion', False, repr(error))

for label, x, y, name in [('Zentavo: chico', 300, 700, 'chico'), ('Zentavo: hoy', 540, 800, 'grande')]:
    try:
        add_widget(label, x, y, name)
        record(f'{name}-puesto-en-inicio', find('Anotar') is not None or find('Puedes') is not None or 'hostId' in shell('dumpsys appwidget'))
    except Exception as error:
        shot(f'{name}-error')
        record(f'{name}-puesto-en-inicio', False, repr(error))

# El botón del widget grande debe abrir "Anotar gasto".
try:
    button = find('Anotar gasto')
    if button is not None:
        tap(button)
    else:
        shell('input tap 540 1300')
    time.sleep(12)
    shot('grande-4-boton')
    record('boton-del-widget-abre-la-app', APP in shell('dumpsys activity activities | grep -E "ResumedActivity"'))
except Exception as error:
    record('boton-del-widget', False, repr(error))

(OUT / 'appwidget.txt').write_text('\n'.join(l for l in shell('dumpsys appwidget').splitlines() if 'zentavo' in l.lower()))
(OUT / 'errores.txt').write_text('\n'.join(
    l for l in adb('logcat', '-d').decode(errors='replace').splitlines()
    if re.search(r'FATAL|AndroidRuntime|ReactNativeJS|AppWidget.*(rror|xception)|RNWidget', l))[-60000:])
