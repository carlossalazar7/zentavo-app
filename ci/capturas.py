#!/usr/bin/env python3
"""Instala el APK en el emulador, recorre las pantallas y guarda capturas en out/."""
import glob, os, pathlib, re, subprocess, sys, time, xml.etree.ElementTree as ET

APP = 'com.carlossalazar.zentavo'
OUT = pathlib.Path('out')
OUT.mkdir(exist_ok=True)
report = []


def adb(*args, check=False):
    return subprocess.run(['adb', *args], capture_output=True, check=check, timeout=180).stdout


def shell(cmd):
    return adb('shell', cmd).decode(errors='replace')


def nodes():
    for _ in range(5):
        shell('uiautomator dump /sdcard/ui.xml')
        xml = shell('cat /sdcard/ui.xml')
        try:
            return list(ET.fromstring(xml).iter('node'))
        except ET.ParseError:
            time.sleep(2)
    return []


def center(node):
    x1, y1, x2, y2 = map(int, re.findall(r'\d+', node.get('bounds')))
    return (x1 + x2) // 2, (y1 + y2) // 2


def find(text):
    return next((n for n in nodes() if text in (n.get('text') or '') or text in (n.get('content-desc') or '')), None)


def wait_for(text, seconds=60):
    end = time.time() + seconds
    while time.time() < end:
        node = find(text)
        if node is not None:
            return node
        # Un aviso del sistema ("no responde") tapa la app en emuladores lentos.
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


def open_screen(route, expected):
    shell(f'am force-stop {APP}')
    shell(f"am start -W -a android.intent.action.VIEW -d 'zentavo://{route}' {APP}")
    ok = wait_for(expected) is not None
    time.sleep(3)
    return ok


def swipe_up():
    shell('input swipe 540 1700 540 600 400')
    time.sleep(2)


def hide_keyboard():
    if 'mInputShown=true' in shell('dumpsys input_method'):
        shell('input keyevent 4')
        time.sleep(1.5)


def record(name, ok, detail=''):
    report.append(f"{'BIEN ' if ok else 'FALLA'} {name} {detail}".rstrip())
    print(report[-1], flush=True)


adb('install', '-r', sys.argv[1], check=True)
# El emulador de CI es lento y el sistema muestra avisos "no responde" que tapan la app.
shell('settings put global hide_error_dialogs 1')
time.sleep(60)
shell('am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS')
adb('logcat', '-c')

# El icono en el cajón de aplicaciones y la pantalla de arranque.
shell('input keyevent 3')
time.sleep(2)
shell('input swipe 540 2000 540 500 300')
time.sleep(3)
shot('20-icono')
record('icono-en-el-cajon', find('Zentavo') is not None)
shell('input keyevent 3')
time.sleep(2)
shell(f'am force-stop {APP}')
shell(f'am start -n {APP}/.MainActivity')
for step in range(1, 6):
    shot(f'21-arranque-{step}')

SCREENS = [
    ('01-inicio', '', 'Puedes gastar', False),
    ('02-gastos', 'gastos', 'Presupuestos', True),
    ('03-deudas', 'deudas', 'Tarjeta de cr', True),
    ('04-plan', 'plan', 'Metas de ahorro', True),
    ('05-asesor-bloqueado', 'asesor', 'Puedes gastar', False),
    ('06-anotar', 'anotar', 'Guardar gasto', True),
    ('07-ajustes', 'ajustes', 'Perfil y ajustes', True),
    ('08-nueva-deuda', 'deuda', 'Cerrar', False),
    ('09-tabla', 'tabla?id=demo-debt-1', 'meses', False),
    ('10-meta', 'meta', 'Cerrar', False),
    ('11-topes', 'topes', 'Cerrar', False),
    ('14-privacidad', 'privacidad', 'En resumen', True),
]
for name, route, expected, scroll in SCREENS:
    try:
        ok = open_screen(route, expected)
        # "Guardar gasto" queda debajo del borde: la pantalla se reconoce por su título.
        if not ok and name == '06-anotar':
            ok = find('Anotar gasto') is not None
        shot(name)
        if scroll:
            swipe_up()
            shot(f'{name}-abajo')
        record(name, ok)
    except Exception as error:  # una pantalla rota no debe impedir las demás
        record(name, False, repr(error))

# La IA está apagada: no debe verse por ningún lado.
def has_ai():
    words = [(n.get('text') or '') + ' ' + (n.get('content-desc') or '') for n in nodes()]
    return [w.strip() for w in words if re.search(r'\bIA\b|Asesor|Ticket|ticket', w)]


for name, route, expected in [('inicio', '', 'Puedes gastar'), ('gastos', 'gastos', 'Presupuestos'),
                              ('anotar', 'anotar', 'Anotar gasto'), ('plan', 'plan', 'Metas de ahorro')]:
    try:
        ok = open_screen(route, expected)
        found = has_ai()
        record(f'sin-ia-{name}', ok and not found, ' | '.join(found))
    except Exception as error:
        record(f'sin-ia-{name}', False, repr(error))

try:
    open_screen('plan', 'Metas de ahorro')
    tap(wait_for('Recortar gastos', 20))
    time.sleep(2)
    shot('04-plan-recortar')
    found = has_ai()
    record('sin-ia-recortar', not found, ' | '.join(found))
except Exception as error:
    record('sin-ia-recortar', False, repr(error))

aapt = sorted(glob.glob(os.environ['ANDROID_HOME'] + '/build-tools/*/aapt'))[-1]
permissions = subprocess.run([aapt, 'dump', 'permissions', sys.argv[1]], capture_output=True, text=True).stdout
(OUT / 'permisos.txt').write_text(permissions)
record('sin-permiso-de-camara', 'CAMERA' not in permissions and 'RECORD_AUDIO' not in permissions)

# Prueba real: anotar un gasto tocando la pantalla y comprobar que aparece en la lista.
try:
    open_screen('anotar', 'Anotar gasto')
    tap(wait_for('0.00', 20))
    shell('input text 4.50')
    fields = [n for n in nodes() if n.get('class') == 'android.widget.EditText']
    tap(fields[1])
    shell('input text Sorbete')
    hide_keyboard()
    shot('12-anotar-escrito')
    for _ in range(5):
        button = find('Guardar gasto')
        if button is not None:
            break
        swipe_up()
    tap(button)
    time.sleep(2)
    record('guardar-gasto', open_screen('gastos', 'Presupuestos'))
    for _ in range(4):
        if find('Sorbete') is not None:
            break
        swipe_up()
    shot('13-gasto-guardado')
    record('gasto-en-la-lista', find('Sorbete') is not None)
except Exception as error:
    record('anotar-gasto', False, repr(error))

log = adb('logcat', '-d').decode(errors='replace').splitlines()
keep = [l for l in log if re.search(r'FATAL|AndroidRuntime|ReactNativeJS', l)]
(OUT / 'errores.txt').write_text('\n'.join(keep[-300:]) + '\n')
(OUT / 'resultado.txt').write_text('\n'.join(report) + '\n')
