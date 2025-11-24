## ...existing code...
from flask import Flask, request, send_file, abort, jsonify
from flask_cors import CORS
import io
import qrcode
from PIL import Image
import os
import sqlite3
from datetime import datetime
import hashlib
import json
import secrets
from flask import session
import logging
from werkzeug.security import generate_password_hash, check_password_hash


# Data paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')
IMAGES_DIR = os.path.join(DATA_DIR, 'qr_images')
DB_PATH = os.path.join(DATA_DIR, 'qr.db')
# Carpeta de imágenes generales (no QR)
NEWS_IMAGES_DIR = os.path.join(BASE_DIR, 'images')
os.makedirs(IMAGES_DIR, exist_ok=True)
os.makedirs(NEWS_IMAGES_DIR, exist_ok=True)

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute('''
        CREATE TABLE IF NOT EXISTS qr_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL,
            size INTEGER NOT NULL,
            level TEXT NOT NULL,
            filename TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    ''')
    cur.execute('''
        CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            email TEXT,
            message TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    ''')
    cur.execute('''
        CREATE TABLE IF NOT EXISTS news (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            body TEXT NOT NULL,
            image_filename TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT
        )
    ''')
    conn.commit()
    conn.close()


def load_admin_config():
    cfg_path = os.path.join(DATA_DIR, 'admin.json')
    if not os.path.exists(DATA_DIR):
        os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(cfg_path):
        # generate default admin config (change password after first run)
        default_password = 'admin'
        secret_key = secrets.token_hex(32)
        # use Werkzeug password hashing (includes salt)
        pw_hash = generate_password_hash(default_password)
        cfg = {'username': 'admin', 'password_hash': pw_hash, 'secret_key': secret_key}
        with open(cfg_path, 'w') as f:
            json.dump(cfg, f)
        logging.warning(f"admin config created at {cfg_path} with default password 'admin' - change it!")
        return cfg
    with open(cfg_path, 'r') as f:
        return json.load(f)


admin_cfg = load_admin_config()


init_db()


# Servir los archivos estáticos desde la carpeta del proyecto para evitar problemas
# de CORS/cookies en desarrollo (acceder a http://localhost:5000/Paguinas%20internas/...) 
app = Flask(__name__, static_folder=BASE_DIR, static_url_path='')
# Exponer cabeceras personalizadas y permitir cookies para sesiones del admin
# `supports_credentials=True` permite que el navegador envíe y reciba cookies
CORS(app, supports_credentials=True, expose_headers=['X-Filename'])
app.secret_key = admin_cfg.get('secret_key') or secrets.token_hex(24)

# Opciones de cookie de sesión (mantener seguros por producción)
# Para desarrollo local es importante servir el frontend desde la misma origin
# de lo contrario el navegador puede bloquear cookies si SameSite/secure no son compatibles.
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_COOKIE_SECURE'] = False

# Límites y logging
app.config['MAX_CONTENT_LENGTH'] = 4 * 1024 * 1024  # 4 MiB por petición
logging.basicConfig(level=logging.INFO, format='[qr_server] %(levelname)s: %(message)s')

# Endpoint para subir imagen de novedad
from werkzeug.utils import secure_filename
@app.route('/news/image', methods=['POST'])
def upload_news_image():
    if not is_admin(log=True):
        return unauthorized_response()
    if 'image' not in request.files:
        return jsonify({'error':'No se envió archivo'}), 400
    file = request.files['image']
    if not file.filename:
        return jsonify({'error':'Nombre de archivo vacío'}), 400
    fname = secure_filename(file.filename)
    # Validar extensión permitida
    allowed_ext = {'.png', '.jpg', '.jpeg', '.gif'}
    base, ext = os.path.splitext(fname.lower())
    if ext not in allowed_ext:
        return jsonify({'error':'Tipo de archivo no permitido'}), 400
    # Verificar tamaño de la petición
    clen = request.content_length
    max_len = app.config.get('MAX_CONTENT_LENGTH')
    if clen is not None and max_len is not None and clen > max_len:
        return jsonify({'error':'Archivo demasiado grande'}), 413
    # Evitar sobrescribir archivos existentes
    i = 1
    final_name = fname
    while os.path.exists(os.path.join(NEWS_IMAGES_DIR, final_name)):
        final_name = f"{base}_{i}{ext}"
        i += 1
    save_path = os.path.join(NEWS_IMAGES_DIR, final_name)
    file.save(save_path)
    # validar que es una imagen real
    try:
        with Image.open(save_path) as im:
            im.verify()
    except Exception:
        try:
            os.remove(save_path)
        except Exception:
            pass
        return jsonify({'error':'Archivo enviado no es una imagen válida'}), 400
    return jsonify({'ok': True, 'filename': final_name}), 201

LEVEL_MAP = {
    'L': qrcode.constants.ERROR_CORRECT_L,
    'M': qrcode.constants.ERROR_CORRECT_M,
    'Q': qrcode.constants.ERROR_CORRECT_Q,
    'H': qrcode.constants.ERROR_CORRECT_H,
}

@app.route('/generate', methods=['POST'])
def generate():
    try:
        # aceptar JSON de forma segura (puede venir vacío o no ser JSON)
        data = request.get_json(silent=True) or {}
        text = (data.get('text') or '')
        size = int(data.get('size', 300))
        level = (data.get('level', 'M') or 'M')
        # limitar tamaño para evitar gasto excesivo de recursos
        if size < 64:
            size = 64
        if size > 2000:
            size = 2000
        if not text:
            return jsonify({'error':'No se proporcionó texto'}), 400
        ec = LEVEL_MAP.get(level.upper(), qrcode.constants.ERROR_CORRECT_M)

        qr = qrcode.QRCode(
            error_correction=ec,
            box_size=10,
            border=4,
        )
        qr.add_data(text)
        qr.make(fit=True)
        img = qr.make_image(fill_color="black", back_color="white").convert('RGB')

        # resize to requested size
        img = img.resize((size, size), Image.NEAREST)

        # save to buffer and file
        buf = io.BytesIO()
        img.save(buf, format='PNG')
        buf.seek(0)

        # create filename and save permanent copy
        stamp = datetime.utcnow().strftime('%Y%m%dT%H%M%SZ')
        filename = f'qr-{stamp}.png'
        file_path = os.path.join(IMAGES_DIR, filename)
        with open(file_path, 'wb') as f:
            f.write(buf.getbuffer())

        # record in DB
        conn = sqlite3.connect(DB_PATH)
        cur = conn.cursor()
        cur.execute('INSERT INTO qr_history (text, size, level, filename, created_at) VALUES (?,?,?,?,?)',
                    (text, size, level.upper(), filename, datetime.utcnow().isoformat()))
        conn.commit()
        conn.close()

        # return the file and include filename in header
        buf2 = io.BytesIO()
        img.save(buf2, format='PNG')
        buf2.seek(0)
        try:
            resp = send_file(buf2, mimetype='image/png', as_attachment=False, download_name=filename)
        except TypeError:
            resp = send_file(buf2, mimetype='image/png', as_attachment=False, attachment_filename=filename)
        resp.headers['X-Filename'] = filename
        return resp
    except Exception as e:
        # log para diagnóstico en servidor con traza
        logging.exception('Error en /generate:')
        return jsonify({'error': 'Error interno del servidor'}), 500


@app.route('/news', methods=['GET'])
def get_news():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute('SELECT id, title, body, image_filename, created_at, updated_at FROM news ORDER BY created_at DESC LIMIT 10')
    rows = cur.fetchall()
    conn.close()
    items = []
    for r in rows:
        items.append({
            'id': r['id'],
            'title': r['title'],
            'body': r['body'],
            'image_filename': r['image_filename'],
            'created_at': r['created_at'],
            'updated_at': r['updated_at']
        })
    return jsonify(items)

@app.route('/news', methods=['POST'])
def add_news():
    if not is_admin(log=True):
        return unauthorized_response()
    data = request.get_json() or {}
    title = (data.get('title') or '').strip()
    body = (data.get('body') or '').strip()
    image_filename = (data.get('image_filename') or '').strip()
    if not title or not body:
        return jsonify({'error':'Título y texto requeridos'}), 400
    created = datetime.utcnow().isoformat()
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute('INSERT INTO news (title, body, image_filename, created_at) VALUES (?,?,?,?)',
                (title, body, image_filename, created))
    conn.commit()
    conn.close()
    return jsonify({'ok': True}), 201

@app.route('/news/<int:nid>', methods=['DELETE'])
def delete_news(nid):
    if not is_admin(log=True):
        return unauthorized_response()
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute('DELETE FROM news WHERE id=?', (nid,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})



@app.route('/history', methods=['GET'])
def history():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute('SELECT id, text, size, level, filename, created_at FROM qr_history ORDER BY id DESC LIMIT 50')
    rows = cur.fetchall()
    conn.close()
    items = []
    for r in rows:
        items.append({
            'id': r['id'],
            'text': r['text'],
            'size': r['size'],
            'level': r['level'],
            'filename': r['filename'],
            'created_at': r['created_at'],
            'url': '/image/' + r['filename']
        })
    return jsonify(items)


@app.route('/image/<path:fname>', methods=['GET'])
def image(fname):
    # safe serve images from IMAGES_DIR
    full = os.path.join(IMAGES_DIR, os.path.basename(fname))
    if not os.path.exists(full):
        return abort(404)
    return send_file(full, mimetype='image/png')


@app.route('/images/<path:fname>', methods=['GET'])
def news_image(fname):
    # serve news images saved in the project images/ folder
    safe = os.path.basename(fname)
    full = os.path.join(NEWS_IMAGES_DIR, safe)
    if not os.path.exists(full):
        return abort(404)
    # try to infer mimetype from extension
    ext = os.path.splitext(full)[1].lower()
    mtype = 'image/png'
    if ext in ('.jpg', '.jpeg'):
        mtype = 'image/jpeg'
    elif ext == '.gif':
        mtype = 'image/gif'
    return send_file(full, mimetype=mtype)


@app.route('/contact', methods=['POST'])
def contact():
    try:
        data = request.get_json() or {}
        name = (data.get('name') or '').strip()
        email = (data.get('email') or '').strip()
        message = (data.get('message') or '').strip()
        if not message:
            return jsonify({'error':'El mensaje es requerido'}), 400
        created = datetime.utcnow().isoformat()
        conn = sqlite3.connect(DB_PATH)
        cur = conn.cursor()
        cur.execute('INSERT INTO contacts (name, email, message, created_at) VALUES (?,?,?,?)',
                    (name, email, message, created))
        conn.commit()
        conn.close()
        return jsonify({'ok': True}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/contacts', methods=['GET'])
def contacts():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute('SELECT id, name, email, message, created_at FROM contacts ORDER BY id DESC LIMIT 200')
    rows = cur.fetchall()
    conn.close()
    items = []
    for r in rows:
        items.append({
            'id': r['id'],
            'name': r['name'],
            'email': r['email'],
            'message': r['message'],
            'created_at': r['created_at']
        })
    return jsonify(items)


def is_admin(log=False):
    """Return True if current session is admin. If log=True and not admin,
    write an info log with request path and remote addr for debugging.
    """
    val = bool(session.get('is_admin'))
    if not val and log:
        try:
            addr = request.remote_addr
            has_cookie = bool(request.cookies.get(app.session_cookie_name))
            logging.info(f"Unauthorized access attempt to {request.path} from {addr} - has_session_cookie={has_cookie} session_is_admin={bool(session.get('is_admin'))}")
        except Exception:
            logging.info(f"Unauthorized access attempt to admin endpoint (could not get remote addr)")
    return val


@app.route('/admin/status', methods=['GET'])
def admin_status():
    return jsonify({'ok': True, 'is_admin': bool(session.get('is_admin'))})


def unauthorized_response():
    """Return a JSON 403 with minimal diagnostic info to help debug session/cookie issues."""
    return jsonify({
        'error': 'unauthorized',
        'is_admin': bool(session.get('is_admin')),
        'has_session_cookie': bool(request.cookies.get(app.session_cookie_name))
    }), 403


@app.route('/admin/login', methods=['POST'])
def admin_login():
    data = request.get_json() or {}
    pw = (data.get('password') or '').strip()
    if not pw:
        return jsonify({'error':'password required'}), 400
    stored = admin_cfg.get('password_hash','') or ''
    # Primero intentar con check_password_hash (Werkzeug). Si no coincide, permitir compatibilidad con SHA256 antiguo.
    try:
        if stored and check_password_hash(stored, pw):
            session['is_admin'] = True
            return jsonify({'ok': True}), 200
    except Exception:
        pass
    # compat fallback: SHA256 (legacy)
    pw_hash = hashlib.sha256(pw.encode('utf-8')).hexdigest()
    if pw_hash == stored:
        session['is_admin'] = True
        return jsonify({'ok': True}), 200
    return jsonify({'error':'invalid credentials'}), 401


@app.route('/admin/logout', methods=['POST'])
def admin_logout():
    session.pop('is_admin', None)
    return jsonify({'ok': True})


@app.route('/admin/contacts', methods=['GET'])
def admin_get_contacts():
    if not is_admin(log=True):
        return unauthorized_response()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute('SELECT id, name, email, message, created_at FROM contacts ORDER BY id DESC')
    rows = cur.fetchall()
    conn.close()
    items = [dict(r) for r in rows]
    return jsonify(items)


@app.route('/admin/contact/<int:cid>', methods=['DELETE'])
def admin_delete_contact(cid):
    if not is_admin(log=True):
        return unauthorized_response()
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute('DELETE FROM contacts WHERE id=?', (cid,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@app.route('/admin/qr/<int:qrid>', methods=['DELETE'])
def admin_delete_qr(qrid):
    if not is_admin(log=True):
        return unauthorized_response()
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute('SELECT filename FROM qr_history WHERE id=?', (qrid,))
    row = cur.fetchone()
    if not row:
        conn.close()
        return jsonify({'error':'not found'}), 404
    filename = row[0]
    cur.execute('DELETE FROM qr_history WHERE id=?', (qrid,))
    conn.commit()
    conn.close()
    # remove file
    path = os.path.join(IMAGES_DIR, filename)
    try:
        if os.path.exists(path):
            os.remove(path)
    except Exception:
        pass
    return jsonify({'ok': True})


@app.route('/admin/change-password', methods=['POST'])
def admin_change_password():
    if not is_admin(log=True):
        return unauthorized_response()
    data = request.get_json() or {}
    current = (data.get('current') or '').strip()
    newpw = (data.get('new') or '').strip()
    if not current or not newpw:
        return jsonify({'error':'current and new password required'}), 400
    stored = admin_cfg.get('password_hash','') or ''
    # verify current password using Werkzeug if possible, else fallback to SHA256
    ok = False
    try:
        if stored and check_password_hash(stored, current):
            ok = True
    except Exception:
        pass
    if not ok:
        # fallback
        if hashlib.sha256(current.encode('utf-8')).hexdigest() == stored:
            ok = True
    if not ok:
        return jsonify({'error':'invalid current password'}), 401
    # generate new secure hash
    new_hash = generate_password_hash(newpw)
    # update admin.json
    cfg_path = os.path.join(DATA_DIR, 'admin.json')
    admin_cfg['password_hash'] = new_hash
    with open(cfg_path, 'w') as f:
        json.dump(admin_cfg, f)
    return jsonify({'ok': True})


@app.route('/admin/clear-contacts', methods=['POST'])
def admin_clear_contacts():
    if not is_admin(log=True):
        return unauthorized_response()
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute('DELETE FROM contacts')
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@app.route('/admin/clear-history', methods=['POST'])
def admin_clear_history():
    if not is_admin(log=True):
        return unauthorized_response()
    # delete DB entries and image files
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute('SELECT filename FROM qr_history')
    rows = cur.fetchall()
    for r in rows:
        fn = r[0]
        p = os.path.join(IMAGES_DIR, fn)
        try:
            if os.path.exists(p):
                os.remove(p)
        except Exception:
            pass
    cur.execute('DELETE FROM qr_history')
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@app.route('/admin/backup-db', methods=['GET'])
def admin_backup_db():
    if not is_admin(log=True):
        return unauthorized_response()
    if not os.path.exists(DB_PATH):
        return abort(404)
    try:
        return send_file(DB_PATH, mimetype='application/x-sqlite3', as_attachment=True, download_name='qr.db')
    except TypeError:
        return send_file(DB_PATH, mimetype='application/x-sqlite3', as_attachment=True, attachment_filename='qr.db')


if __name__ == '__main__':
    # Ejecuta la aplicación solo después de definir todas las rutas
    # Cambia host/port según necesites. Para desarrollo local se puede usar 127.0.0.1
    app.run(host='0.0.0.0', port=5000)
