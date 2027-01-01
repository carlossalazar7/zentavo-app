#!/usr/bin/env python3
"""Instala el APK en el emulador, recorre las pantallas y guarda capturas en out/."""
import datetime, glob, io, os, pathlib, re, subprocess, sys, time, xml.etree.ElementTree as ET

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
    image = adb('exec-out', 'screencap', '-p')
    # Android no entrega ninguna imagen de una ventana protegida.
    if image:
        (OUT / f'{name}.png').write_bytes(image)


def hidden_from_capture():
    # Con la protección puesta, Android no entrega la captura o la entrega en negro.
    from PIL import Image
    data = adb('exec-out', 'screencap', '-p')
    if not data:
        return True
    image = Image.open(io.BytesIO(data)).convert('RGB')
    width, height = image.size
    points = [image.getpixel((width * x // 10, height * y // 10)) for x in (2, 5, 8) for y in (2, 4, 6, 8)]
    return all(max(point) < 10 for point in points)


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
    ('04-plan', 'plan', 'Repartir sueldo', True),
    ('70-ahorro', 'ahorro', 'Tu ahorro', True),
    ('71-agenda', 'agenda', 'en pagos fijos', True),
    ('05-asesor-bloqueado', 'asesor', 'Puedes gastar', False),
    ('06-anotar', 'anotar', 'Guardar gasto', True),
    ('07-ajustes', 'ajustes', 'Perfil y ajustes', True),
    ('08-nueva-deuda', 'deuda', 'Cerrar', False),
    ('09-tabla', 'tabla?id=demo-debt-1', 'meses', False),
    ('10-meta', 'meta', 'Cerrar', False),
    ('11-topes', 'topes', 'Cerrar', False),
    ('14-privacidad', 'privacidad', 'En resumen', True),
    ('15-bienvenida', 'bienvenida', 'Empezar', True),
    ('30-avisos', 'avisos', 'Recordarme anotar', False),
    ('31-categorias', 'categorias', 'Nueva categor', True),
    ('32-ingreso', 'ingreso', 'Anotar ingreso', True),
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
                              ('anotar', 'anotar', 'Anotar gasto'), ('plan', 'plan', 'Repartir sueldo')]:
    try:
        ok = open_screen(route, expected)
        found = has_ai()
        record(f'sin-ia-{name}', ok and not found, ' | '.join(found))
    except Exception as error:
        record(f'sin-ia-{name}', False, repr(error))

try:
    open_screen('plan', 'Repartir sueldo')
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
record('sin-permiso-de-fotos', 'READ_MEDIA' not in permissions and 'EXTERNAL_STORAGE' not in permissions)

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

def reach(text, swipes=5):
    for _ in range(swipes):
        node = find(text)
        if node is not None and center(node)[1] < 2100:
            return node
        swipe_up()
    return find(text)


# Calendario al anotar.
try:
    open_screen('anotar', 'Anotar gasto')
    tap(reach('Fecha:'))
    shot('16-calendario')
    record('calendario', find('Hoy') is not None and find('Cerrar') is not None)
    # Cada fecha debe quedar bajo su día: el 1 del mes actual contra la cabecera que le toca.
    today = datetime.date.fromisoformat(shell('date +%F').strip())
    header = find(['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'][today.replace(day=1).weekday()])
    first = next(n for n in nodes() if (n.get('content-desc') or '').startswith('1 de '))
    record('calendario-columnas', abs(center(header)[0] - center(first)[0]) < 20 and find('Do') is not None
           and abs(center(find('Do'))[1] - center(find('Lu'))[1]) < 10)
except Exception as error:
    record('calendario', False, repr(error))

# Marcar pagada baja el saldo y desmarcar lo devuelve.
try:
    open_screen('deudas', 'Tarjeta de cr')
    tap(reach('Marcar pagada'))
    time.sleep(2)
    shot('17-deuda-pagada')
    record('pagada-baja-saldo', find('$780.20') is not None)
    buttons = [n for n in nodes() if 'Pagada este mes' in (n.get('content-desc') or '') + (n.get('text') or '')]
    tap(buttons[0])
    time.sleep(2)
    record('desmarcar-devuelve', find('$840') is not None)
except Exception as error:
    record('marcar-pagada', False, repr(error))

def switch(label):
    reach(label, 8)
    return next(n for n in nodes() if label in (n.get('content-desc') or '') and n.get('checkable') == 'true')

# Avisos de pago: deben quedar alarmas programadas.
def alarms():
    return shell('dumpsys alarm').count(APP)

try:
    shell(f'pm grant {APP} android.permission.POST_NOTIFICATIONS')
    open_screen('avisos', 'Recordarme anotar')
    before = alarms()
    tap(switch('Avisarme antes de pagar'))
    time.sleep(5)
    shot('18-avisos')
    record('aviso-activado', switch('Avisarme antes de pagar').get('checked') == 'true')
    after = alarms()
    record('avisos-programados', after > before, f'alarmas: {before} -> {after}')
except Exception as error:
    record('avisos', False, repr(error))

def text_of_screen():
    return ' | '.join(filter(None, ((n.get('text') or '') or (n.get('content-desc') or '') for n in nodes())))


def type_in(index, value):
    fields = [n for n in nodes() if n.get('class') == 'android.widget.EditText']
    tap(fields[index])
    shell(f'input text {value}')
    hide_keyboard()


def field_text(index=0):
    fields = [n for n in nodes() if n.get('class') == 'android.widget.EditText']
    return fields[index].get('text') or ''


# Montos: las comas se ponen solas sin mover el cursor y no se pasa del máximo.
for name, route, expected, keys, result in [
    ('sueldo-con-maximo', 'bienvenida', 'Empezar', '999999999999999', '999,999,999'),
    ('sueldo-con-comas', 'bienvenida', 'Empezar', '12345678.9', '12,345,678.9'),
    ('gasto-con-maximo', 'anotar', 'Anotar gasto', '999999999999.999', '$999,999,999.99'),
    ('gasto-con-comas', 'anotar', 'Anotar gasto', '1250.75', '$1,250.75'),
]:
    try:
        open_screen(route, expected)
        type_in(0, keys)
        time.sleep(2)
        shot(f'60-{name}')
        value = field_text()
        record(name, value == result, repr(value))
    except Exception as error:
        record(name, False, repr(error))

try:
    open_screen('anotar', 'Anotar gasto')
    tap([n for n in nodes() if n.get('class') == 'android.widget.EditText'][0])
    for key in '1250':
        shell(f'input text {key}')
        time.sleep(1)
    shell('input keyevent 67')
    time.sleep(1)
    value = field_text()
    record('borrar-un-digito', value == '$125', repr(value))
except Exception as error:
    record('borrar-un-digito', False, repr(error))

# Metas: el aviso diario se programa y se ve en el plan.
try:
    open_screen('meta?id=demo-goal-1', 'Cuánto llevas')
    shot('61-meta-con-montos')
    before = alarms()
    tap(switch('Recordármelo cada día'))
    time.sleep(3)
    shot('62-meta-con-aviso')
    tap(reach('Guardar meta'))
    time.sleep(5)
    after = alarms()
    record('aviso-de-meta-programado', after > before, f'alarmas: {before} -> {after}')
    open_screen('ahorro', 'Tu ahorro')
    record('aviso-de-meta-en-ahorro', reach('Aviso diario', 3) is not None)
    shot('63-ahorro-con-aviso')
except Exception as error:
    record('aviso-de-meta', False, repr(error))

# Recordatorio diario: activarlo programa avisos.
try:
    open_screen('avisos', 'Recordarme anotar')
    before = alarms()
    tap(switch('Recordarme anotar gastos'))
    time.sleep(5)
    shot('33-recordatorio')
    record('recordatorio-activado', find('8:00 p. m.') is not None and find('Así se verá') is not None)
    tap(switch('Solo si no he anotado nada hoy'))
    time.sleep(5)
    after = alarms()
    record('recordatorio-programado', after > before, f'alarmas: {before} -> {after}')
except Exception as error:
    record('recordatorio', False, repr(error))

# Resumen del mes.
try:
    open_screen('gastos', 'Presupuestos')
    tap(wait_for('Resumen', 20))
    time.sleep(2)
    shot('34-resumen')
    record('resumen', find('6 meses') is not None and find('que en') is not None, text_of_screen()[:200])
    swipe_up()
    shot('34-resumen-abajo')
except Exception as error:
    record('resumen', False, repr(error))

# Categoría propia: crearla y verla al anotar.
try:
    open_screen('categorias', 'Nueva categor')
    type_in(0, 'Mascotas')
    tap(reach('Crear categor'))
    time.sleep(2)
    shot('35-categoria-creada')
    open_screen('anotar', 'Anotar gasto')
    record('categoria-propia', reach('Mascotas', 3) is not None and find('Iglesia') is not None)
    shot('36-anotar-con-categorias')
except Exception as error:
    record('categoria-propia', False, repr(error))

# Ingreso suelto: se guarda, aparece en la lista y sube lo que se puede gastar.
def per_day():
    open_screen('', 'Puedes gastar')
    return next((n.get('text') for n in nodes() if (n.get('text') or '').startswith('$')), None)

try:
    before_amount = per_day()
    open_screen('ingreso', 'Anotar ingreso')
    type_in(0, '500')
    tap(reach('Guardar ingreso'))
    time.sleep(2)
    shot('37-ingreso-guardado')
    record('ingreso-en-la-lista', reach('+ $500') is not None)
    after_amount = per_day()
    shot('38-inicio-con-ingreso')
    record('ingreso-sube-el-disponible', before_amount != after_amount, f'{before_amount} -> {after_amount}')
except Exception as error:
    record('ingreso', False, repr(error))

def amount_on_screen():
    return next((n.get('text') for n in nodes() if (n.get('text') or '').startswith('$')), None)


def visible(text):
    node = find(text)
    return node if node is not None and center(node)[1] < 2000 else None


# Inicio: todos los bloques, de arriba abajo.
try:
    open_screen('', 'Puedes gastar')
    pending = ['Anota en un toque', 'ximos pagos', 'Topes del mes', 'Tu semana', 'ltimo que anotaste', 'Tu meta m']
    for page in range(1, 7):
        shot(f'72-inicio-{page}')
        pending = [title for title in pending if find(title) is None]
        if not pending:
            break
        shell('input swipe 540 1600 540 800 600')
        time.sleep(2)
    record('inicio-con-todos-los-bloques', not pending, ', '.join(pending))
except Exception as error:
    record('inicio-bloques', False, repr(error))

# Un toque anota el gasto, baja lo que se puede gastar, y deshacer lo devuelve.
try:
    open_screen('', 'Puedes gastar')
    before = amount_on_screen()
    for _ in range(4):
        if visible('Anotar Bus') is not None:
            break
        shell('input swipe 540 1600 540 1000 600')
        time.sleep(2)
    tap(find('Anotar Bus'))
    time.sleep(3)
    shot('73-anotado-con-un-toque')
    record('un-toque-anota', find('Anotado hoy') is not None)
    tap(reach('Deshacer', 2))
    time.sleep(3)
    record('un-toque-deshace', find('Anotado hoy') is None)
    record('un-toque-no-deja-resto', open_screen('', 'Puedes gastar') and amount_on_screen() == before, f'{before} -> {amount_on_screen()}')
except Exception as error:
    record('un-toque', False, repr(error))

# La barra de abajo lleva a las pestañas nuevas.
try:
    open_screen('', 'Puedes gastar')
    tap(find('Ahorro'))
    record('pestana-ahorro', wait_for('Tu ahorro', 20) is not None)
    tap(find('Agenda'))
    record('pestana-agenda', wait_for('en pagos fijos', 20) is not None)
    shot('74-pestanas')
except Exception as error:
    record('pestanas', False, repr(error))

# Abonar a una meta, verlo en el historial y quitarlo.
try:
    open_screen('ahorro', 'Tu ahorro')
    total = amount_on_screen()
    tap(reach('+ Abonar'))
    wait_for('Guardar abono', 20)
    type_in(0, '15')
    shot('75-abonar')
    tap(reach('Guardar abono'))
    time.sleep(4)
    shot('76-ahorro-con-abono')
    record('abono-sube-el-total', amount_on_screen() != total, f'{total} -> {amount_on_screen()}')
    row = reach('+ $15', 4)
    record('abono-en-el-historial', row is not None)
    shot('77-historial')
    tap(row)
    time.sleep(2)
    shot('77-quitar-abono')
    # El título también dice "Quitar": hace falta el botón, que es el texto exacto.
    tap(next(n for n in nodes() if (n.get('text') or '').lower() == 'quitar'))
    time.sleep(3)
    record('abono-quitado', find('+ $15') is None)
    open_screen('ahorro', 'Tu ahorro')
    record('total-como-antes', amount_on_screen() == total, f'{total} -> {amount_on_screen()}')
except Exception as error:
    record('abono', False, repr(error))

# Agenda: el día de cobro muestra la quincena y se puede cambiar de mes.
try:
    open_screen('agenda', 'en pagos fijos')
    tap(find('de cobro'))
    time.sleep(2)
    record('agenda-dia-de-cobro', reach('Quincena', 3) is not None)
    shot('78-agenda-cobro')
    open_screen('agenda', 'en pagos fijos')
    month = next(n.get('text') for n in nodes() if re.search(r' 20\d\d$', n.get('text') or ''))
    tap(find('\u203a'))
    time.sleep(2)
    shot('79-agenda-mes-siguiente')
    record('agenda-cambia-de-mes', find(month) is None)
except Exception as error:
    record('agenda', False, repr(error))

# Días de pago: cambiarlos mueve la fecha de cobro en Inicio.
def next_pay():
    open_screen('', 'Puedes gastar')
    return next((n.get('text') for n in nodes() if (n.get('text') or '').startswith('Cobras')), None)


def choose_pay_days(chip):
    open_screen('ajustes', 'Perfil y ajustes')
    tap(reach(chip, 8))
    shot(f'80-dias-de-pago')
    tap(reach('Guardar cambios', 8))
    tap(wait_for('OK', 10))

try:
    before_pay = next_pay()
    choose_pay_days('Semanal')
    weekly_pay = next_pay()
    shot('81-inicio-pago-semanal')
    record('dias-de-pago-cambian-inicio', before_pay != weekly_pay and find('ximo pago') is not None, f'{before_pay} -> {weekly_pay}')
    open_screen('ajustes', 'Perfil y ajustes')
    tap(reach('Mensual', 8))
    time.sleep(2)
    shot('82-dia-del-mes')
    record('pide-el-dia-del-mes', reach('del mes', 3) is not None)
    choose_pay_days('Quincenal')
    record('vuelve-a-quincena', next_pay() == before_pay)
except Exception as error:
    record('dias-de-pago', False, repr(error))

# Widgets: que Android los conozca, que lleven la letra y que se puedan poner en la pantalla de inicio.
try:
    providers = shell('dumpsys appwidget')
    record('widgets-registrados', 'ZentavoGrande' in providers and 'ZentavoChico' in providers)
    files = subprocess.run([aapt, 'list', sys.argv[1]], capture_output=True, text=True).stdout
    record('widgets-con-fredoka', 'assets/fonts/Fredoka_700Bold.ttf' in files)
except Exception as error:
    record('widgets-registrados', False, repr(error))


def add_widget(label, x, y, name):
    shell('input keyevent 3')
    time.sleep(2)
    shell('input tap 200 300')  # suelta un widget que haya quedado seleccionado
    time.sleep(2)
    shell('input swipe 540 1300 540 1300 1200')  # pulsación larga en el fondo
    time.sleep(2)
    tap(wait_for('Widgets', 20))
    time.sleep(3)
    for _ in range(8):
        if find('Zentavo') is not None:
            break
        swipe_up()
    if find('Zentavo: ') is None:
        tap(find('Zentavo'))
        time.sleep(3)
    for _ in range(4):
        node = find(label)
        if node is not None and center(node)[1] < 1900:
            break
        swipe_up()
    shot(f'{name}-selector')
    px, py = center(find(label))
    # La vista previa está encima del nombre.
    shell(f'input draganddrop {px} {max(py - 200, 200)} {x} {y} 2500')
    time.sleep(8)


try:
    add_widget('Zentavo: hoy', 540, 700, '40-widget-grande')
    shell('input keyevent 3')
    time.sleep(8)
    shot('41-widget-en-inicio')
    add_widget('Zentavo: chico', 300, 1500, '42-widget-chico')
    shell('input keyevent 3')
    time.sleep(8)
    shot('43-dos-widgets')
except Exception as error:
    shot('43-widget-error')
    record('widget-en-inicio', False, repr(error))

# Modo oscuro.
def is_dark():
    from PIL import Image
    image = Image.open(io.BytesIO(adb('exec-out', 'screencap', '-p'))).convert('RGB')
    width, height = image.size
    pixel = image.getpixel((8, height * 3 // 4))  # margen izquierdo, fuera de las tarjetas
    return max(pixel) < 80

try:
    open_screen('ajustes', 'Perfil y ajustes')
    tap(reach('Oscuro', 8))
    time.sleep(3)
    shot('50-oscuro-ajustes')
    for name, route, expected in [('inicio', '', 'Puedes gastar'), ('gastos', 'gastos', 'Presupuestos'),
                                  ('deudas', 'deudas', 'Tarjeta de cr'), ('plan', 'plan', 'Repartir sueldo'),
                                  ('anotar', 'anotar', 'Anotar gasto'), ('avisos', 'avisos', 'Recordarme anotar'),
                                  ('categorias', 'categorias', 'Nueva categor'), ('ingreso', 'ingreso', 'Anotar ingreso'),
                                  ('ahorro', 'ahorro', 'Tu ahorro'), ('agenda', 'agenda', 'en pagos fijos')]:
        ok = open_screen(route, expected)
        shot(f'51-oscuro-{name}')
        record(f'oscuro-{name}', ok and is_dark())
    open_screen('gastos', 'Presupuestos')
    tap(wait_for('Resumen', 20))
    time.sleep(2)
    shot('51-oscuro-resumen')
    open_screen('ajustes', 'Perfil y ajustes')
    tap(reach('Claro', 8))
    time.sleep(3)
except Exception as error:
    record('modo-oscuro', False, repr(error))

# Bloqueo: sin PIN en el teléfono se explica; con PIN, se pide al abrir.
def enter_pin():
    time.sleep(3)
    shell('input text 1234')
    shell('input keyevent 66')
    time.sleep(3)

try:
    open_screen('ajustes', 'Perfil y ajustes')
    tap(switch('Bloquear la app'))
    shot('19-sin-pin')
    record('sin-pin-avisa', find('Falta un bloqueo') is not None)
    shell('input keyevent 4')
    shell('locksettings set-pin 1234')
    open_screen('ajustes', 'Perfil y ajustes')
    tap(switch('Bloquear la app'))
    enter_pin()
    record('bloqueo-activado', switch('Bloquear la app').get('checked') == 'true')
    shell(f'am force-stop {APP}')
    shell(f'am start -W -n {APP}/.MainActivity')
    time.sleep(6)
    shot('22-pide-pin')
    record('pide-pin-al-abrir', find('Puedes gastar') is None)
    enter_pin()
    record('entra-con-pin', wait_for('Puedes gastar', 30) is not None)
    time.sleep(3)
    record('captura-en-negro-con-bloqueo', hidden_from_capture())
    shell('input keyevent KEYCODE_APP_SWITCH')
    time.sleep(3)
    shot('24-recientes')
    shell('input keyevent 3')
    time.sleep(8)
    shot('44-widgets-con-bloqueo')
    open_screen('ajustes', 'Perfil y ajustes')
    enter_pin()
    tap(switch('Bloquear la app'))
    enter_pin()
    record('bloqueo-desactivado', switch('Bloquear la app').get('checked') == 'false')
    time.sleep(2)
    record('captura-normal-sin-bloqueo', not hidden_from_capture())
except Exception as error:
    record('bloqueo', False, repr(error))
finally:
    shell('locksettings clear --old 1234')

try:
    open_screen('ajustes', 'Perfil y ajustes')
    reach('Sueldo neto al mes', 8)
    salary = next(n for n in nodes() if n.get('class') == 'android.widget.EditText' and n.get('content-desc') == 'Sueldo neto al mes')
    tap(salary)
    shell('input keyevent 123')
    shell('input keyevent ' + ' '.join(['67'] * 16))
    shell('input text 999999999')
    time.sleep(2)
    hide_keyboard()
    shot('64-ajustes-sueldo-maximo')
    tap(reach('Guardar cambios', 8))
    tap(wait_for('OK', 10))
    open_screen('', 'Puedes gastar')
    shot('65-inicio-con-montos-grandes')
    record('inicio-con-montos-grandes', find('$') is not None, text_of_screen()[:200])
    open_screen('plan', 'Repartir sueldo')
    shot('66-plan-con-montos-grandes')
except Exception as error:
    record('montos-grandes', False, repr(error))

log = adb('logcat', '-d').decode(errors='replace').splitlines()
keep = [l for l in log if re.search(r'FATAL|AndroidRuntime|ReactNativeJS|RNWidget|androidwidget', l)]
(OUT / 'errores.txt').write_text('\n'.join(keep[-300:]) + '\n')
(OUT / 'resultado.txt').write_text('\n'.join(report) + '\n')
