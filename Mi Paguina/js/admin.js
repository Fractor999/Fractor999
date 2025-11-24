(function(){
  const loginForm = document.getElementById('adminLoginForm');
  const adminStatus = document.getElementById('adminStatus');
  const passwordInput = document.getElementById('password');
  const adminContacts = document.getElementById('adminContacts');
  const adminHistory = document.getElementById('adminHistory');
  const logoutBtn = document.getElementById('logoutBtn');

  function setStatus(el, msg, ok=true){
    if(!el) return;
    el.innerHTML = '';
    const p = document.createElement('p'); p.className = 'muted'; p.textContent = msg; el.appendChild(p);
  }

  // Manejo de login (login.html)
  if(loginForm){
    loginForm.addEventListener('submit', async (e)=>{
      e.preventDefault();
      setStatus(adminStatus, 'Comprobando...');
      try{
        const pw = passwordInput.value || '';
        const resp = await fetch('/admin/login', {
          method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({password: pw}),
          credentials: 'include'
        });
        if(resp.ok){
          setStatus(adminStatus, 'Acceso concedido. Redirigiendo...');
          setTimeout(()=>{ window.location.href = '../admin/index.html'; }, 700);
        }else{
          const err = await resp.json().catch(()=>({error:'error'}));
          setStatus(adminStatus, 'Acceso denegado: '+(err.error||resp.status), false);
        }
      }catch(err){ setStatus(adminStatus, 'Error de red: '+err.message,false); }
    });
    return;
  }

  // Página índice admin
  async function checkAdminAndRedirect(){
    try{
      const resp = await fetch('/admin/status', {credentials: 'include'});
      if(!resp.ok) throw new Error('No autorizado');
      const j = await resp.json().catch(()=>({is_admin:false}));
      if(!j.is_admin){
        // redirigir al login del panel
        window.location.href = '/Paguinas%20internas/admin/login.html';
      }
    }catch(e){
      // Si fallo, también vamos al login
      try{ window.location.href = '/Paguinas%20internas/admin/login.html'; }catch(_){ }
    }
  }

  async function fetchContacts(){
    try{
      const resp = await fetch('/admin/contacts', { credentials: 'include' });
      if(!resp.ok) throw new Error('No autorizado');
      const items = await resp.json();
      if(!adminContacts) return;
      adminContacts.innerHTML = '';
      items.forEach(it=>{
        const card = document.createElement('div'); card.className='history-card';
        const meta = document.createElement('div'); meta.className='history-meta';
        meta.innerHTML = `<strong>${it.name||'Anónimo'}</strong> <div class="history-date">${new Date(it.created_at).toLocaleString()}</div><div class="muted">${it.email||''}</div>`;
        const msg = document.createElement('pre'); msg.textContent = it.message; msg.style.whiteSpace='pre-wrap'; msg.style.background='rgba(255,255,255,0.02)'; msg.style.padding='8px'; msg.style.borderRadius='6px';
        const del = document.createElement('button'); del.className='btn btn-ghost'; del.textContent='Eliminar';
        del.addEventListener('click', async ()=>{
          if(!confirm('Eliminar mensaje?')) return;
          const r = await fetch(`/admin/contact/${it.id}`, {method:'DELETE', credentials: 'include'});
          if(r.ok) fetchContacts(); else alert('Error eliminando');
        });
        card.appendChild(meta); card.appendChild(msg); card.appendChild(del);
        adminContacts.appendChild(card);
      });
    }catch(err){ if(adminContacts) adminContacts.innerHTML = '<p class="muted">Error: '+err.message+'</p>'; }
  }

  async function fetchHistory(){
    try{
      const resp = await fetch('/history');
      if(!resp.ok) throw new Error('Error');
      const items = await resp.json();
      if(!adminHistory) return;
      adminHistory.innerHTML = '';
      items.forEach(it=>{
        const card = document.createElement('div'); card.className='history-card';
        const img = document.createElement('img'); img.src = it.url; img.width=120; img.height=120;
        const meta = document.createElement('div'); meta.className='history-meta'; meta.innerHTML = `<div class="history-text">${it.text}</div><div class="history-date">${new Date(it.created_at).toLocaleString()}</div>`;
        const del = document.createElement('button'); del.className='btn btn-ghost'; del.textContent='Eliminar';
        del.addEventListener('click', async ()=>{
          if(!confirm('Eliminar QR y archivo?')) return;
          const r = await fetch(`/admin/qr/${it.id}`, {method:'DELETE', credentials: 'include'});
          if(r.ok) fetchHistory(); else alert('Error eliminando QR');
        });
        card.appendChild(img); card.appendChild(meta); card.appendChild(del);
        adminHistory.appendChild(card);
      });
    }catch(err){ if(adminHistory) adminHistory.innerHTML = '<p class="muted">Error: '+err.message+'</p>'; }
  }


  // --- Panel de novedades ---
  const adminNews = document.getElementById('adminNews');
  const newsForm = document.getElementById('newsForm');
  const newsTitle = document.getElementById('newsTitle');
  const newsBody = document.getElementById('newsBody');
  const newsImage = document.getElementById('newsImage');
  const newsImageFile = document.getElementById('newsImageFile');
  const newsPreview = document.getElementById('newsPreview');
  const newsImageBtn = document.getElementById('newsImageBtn');
  const newsFileName = document.getElementById('newsFileName');
  const newsStatus = document.getElementById('newsStatus');
  const newsReset = document.getElementById('newsReset');

  async function fetchNews(){
    if(!adminNews) return;
    adminNews.innerHTML = '<div class="loader">Cargando...</div>';
    try{
      const resp = await fetch('/news');
      if(!resp.ok) throw new Error('No autorizado');
      const items = await resp.json();
      adminNews.innerHTML = '';
      if(!items.length){
        adminNews.innerHTML = '<p class="muted">No hay novedades.</p>';
        return;
      }
      // Mostrar en grid: cada novedad como card pequeña
      const list = document.createElement('div');
      list.className = 'news-list-grid';
      items.forEach(n=>{
        const card = document.createElement('article');
        card.className = 'news-card admin-news-card';
        const media = document.createElement('div'); media.className = 'news-media';
        if(n.image_filename){
          const img = document.createElement('img');
          img.src = '/images/' + n.image_filename;
          img.alt = n.title;
          img.className = 'news-img';
          media.appendChild(img);
        }else{
          const placeholder = document.createElement('div'); placeholder.className = 'news-img placeholder'; placeholder.textContent = 'Img'; media.appendChild(placeholder);
        }
        const body = document.createElement('div'); body.className = 'news-body';
        const h = document.createElement('h3'); h.textContent = n.title;
        const dt = document.createElement('div'); dt.className = 'news-date'; dt.textContent = new Date(n.created_at).toLocaleString();
        const p = document.createElement('p'); p.className = 'news-snippet'; p.textContent = (n.body||'').slice(0,160) + (n.body && n.body.length>160 ? '…' : '');
        body.appendChild(h); body.appendChild(dt); body.appendChild(p);
        const actions = document.createElement('div'); actions.className = 'news-actions';
        const del = document.createElement('button'); del.className = 'btn btn-danger'; del.textContent = 'Eliminar';
        del.onclick = async ()=>{
          if(!confirm('¿Eliminar novedad?')) return;
          del.disabled = true; del.textContent = 'Eliminando...';
          const r = await fetch(`/news/${n.id}`, {method:'DELETE', credentials: 'include'});
          if(r.ok) fetchNews(); else{ alert('Error eliminando'); del.disabled=false; del.textContent='Eliminar'; }
        };
        actions.appendChild(del);
        card.appendChild(media); card.appendChild(body); card.appendChild(actions);
        list.appendChild(card);
      });
      adminNews.appendChild(list);
    }catch(err){ adminNews.innerHTML = '<p class="muted">Error: '+err.message+'</p>'; }
  }

  if(newsImageFile && newsPreview){
    // apertura desde botón personalizado
    if(newsImageBtn){
      newsImageBtn.addEventListener('click', ()=> newsImageFile.click());
    }
    newsImageFile.addEventListener('change', function(){
      const file = newsImageFile.files[0];
      if(file){
        // mostrar nombre
        if(newsFileName) newsFileName.textContent = file.name;
        const reader = new FileReader();
        reader.onload = function(e){
          newsPreview.src = e.target.result;
          newsPreview.style.display = 'block';
        };
        reader.readAsDataURL(file);
      }else{
        if(newsFileName) newsFileName.textContent = 'Ninguna';
        newsPreview.src = '';
        newsPreview.style.display = 'none';
      }
    });
  }

  if(newsForm){
    newsForm.addEventListener('submit', async (ev)=>{
      ev.preventDefault();
      newsStatus.textContent = 'Agregando...';
      let image_filename = newsImage.value.trim();
      // Si hay archivo, subir primero
      if(newsImageFile && newsImageFile.files && newsImageFile.files[0]){
        const file = newsImageFile.files[0];
        const formData = new FormData();
        formData.append('image', file);
        newsStatus.textContent = 'Subiendo imagen...';
        try{
          const respImg = await fetch('/news/image', {
            method: 'POST',
            body: formData,
            credentials: 'include'
          });
          const jImg = await respImg.json();
          if(respImg.ok && jImg.filename){
            image_filename = jImg.filename;
            newsImage.value = image_filename;
          }else{
            newsStatus.textContent = 'Error subiendo imagen: ' + (jImg.error||respImg.status);
            return;
          }
        }catch(err){
          newsStatus.textContent = 'Error de red al subir imagen: ' + err.message;
          return;
        }
      }
      try{
        const title = newsTitle.value.trim();
        const body = newsBody.value.trim();
        const resp = await fetch('/news', {
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body: JSON.stringify({title, body, image_filename}),
          credentials: 'include'
        });
        if(resp.ok){
          newsStatus.textContent = 'Novedad agregada.';
          newsForm.reset();
          newsPreview.src = '';
          newsPreview.style.display = 'none';
          if(newsFileName) newsFileName.textContent = 'Ninguna';
          if(newsImage) newsImage.value = '';
          fetchNews();
        }else{
          const j = await resp.json().catch(()=>({error:'error'}));
          newsStatus.textContent = 'Error: '+(j.error||resp.status);
        }
      }catch(err){ newsStatus.textContent = 'Error de red: '+err.message; }
    });
    fetchNews();
  }

  if(newsReset){
    newsReset.addEventListener('click', ()=>{
      newsForm.reset();
      if(newsPreview){ newsPreview.src=''; newsPreview.style.display='none'; }
      if(newsImage) newsImage.value = '';
      if(newsFileName) newsFileName.textContent = 'Ninguna';
      newsStatus.textContent = '';
    });
  }

  if(logoutBtn){
    logoutBtn.addEventListener('click', async ()=>{
      await fetch('/admin/logout', {method:'POST', credentials: 'include'});
      window.location.href='../admin/login.html';
    });
  }

  // Al cargar el índice admin, verificar sesión y obtener datos protegidos
  if(adminContacts || adminHistory || adminNews){
    checkAdminAndRedirect().then(()=>{ fetchContacts(); fetchHistory(); if(typeof fetchNews === 'function') fetchNews(); });
  }

  // Herramientas administrativas
  const btnClearContacts = document.getElementById('btnClearContacts');
  const btnClearHistory = document.getElementById('btnClearHistory');
  const btnBackup = document.getElementById('btnBackup');
  const changePwForm = document.getElementById('changePwForm');
  const changePwStatus = document.getElementById('changePwStatus');

  if(btnClearContacts){
    btnClearContacts.addEventListener('click', async ()=>{
      if(!confirm('Borrar todos los contactos? Esta acción no se puede deshacer.')) return;
      const r = await fetch('/admin/clear-contacts', {method:'POST', credentials: 'include'});
      if(r.ok){ alert('Contactos eliminados'); fetchContacts(); } else alert('Error');
    });
  }
  if(btnClearHistory){
    btnClearHistory.addEventListener('click', async ()=>{
      if(!confirm('Borrar historial QR y archivos?')) return;
      const r = await fetch('/admin/clear-history', {method:'POST', credentials: 'include'});
      if(r.ok){ alert('Historial eliminado'); fetchHistory(); } else alert('Error');
    });
  }
  if(btnBackup){
    btnBackup.addEventListener('click', (e)=>{
      e.preventDefault();
      // abrir endpoint de respaldo en una pestaña nueva para descargar
      window.open('/admin/backup-db', '_blank');
    });
  }

  if(changePwForm){
    changePwForm.addEventListener('submit', async (ev)=>{
      ev.preventDefault();
      const cur = document.getElementById('curpw').value || '';
      const nw = document.getElementById('newpw').value || '';
      changePwStatus.innerHTML = 'Actualizando...';
      try{
        const r = await fetch('/admin/change-password', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({current: cur, new: nw}), credentials: 'include'});
        if(r.ok){ changePwStatus.innerHTML = '<p class="muted">Contraseña actualizada.</p>'; changePwForm.reset(); }
        else{ const j = await r.json().catch(()=>({error:'error'})); changePwStatus.innerHTML = '<p class="muted">Error: '+(j.error||r.status)+'</p>'; }
      }catch(err){ changePwStatus.innerHTML = '<p class="muted">Error de red: '+err.message+'</p>'; }
    });
  }

})();
