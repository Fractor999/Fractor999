// QR generator frontend
// Genera un canvas con QR localmente usando la librería minimal qrcode generation
// Si el usuario habilita 'useServer' hará POST a /generate en el servidor Python para recibir PNG

(function(){
  const qrText = document.getElementById('qrText');
  const helpBtn = document.getElementById('helpBtn');
  const helpModal = document.getElementById('helpModal');
  const helpClose = document.getElementById('helpClose');
  const qrSize = document.getElementById('qrSize');
  const qrLevel = document.getElementById('qrLevel');
  const generateBtn = document.getElementById('generateBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const preview = document.getElementById('preview');
  const useServer = document.getElementById('useServer');
  const historyBtn = document.getElementById('historyBtn');
  const historyContainer = document.getElementById('historyContainer');

  // Manejadores del modal de ayuda
  if(helpBtn && helpModal){
    helpBtn.addEventListener('click', ()=>{
      helpModal.setAttribute('aria-hidden','false');
    });
  }
  if(helpClose && helpModal){
    helpClose.addEventListener('click', ()=>{
      helpModal.setAttribute('aria-hidden','true');
      helpBtn.focus();
    });
  }
  // close modal on Esc
  document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape' && helpModal && helpModal.getAttribute('aria-hidden') === 'false'){ helpModal.setAttribute('aria-hidden','true'); helpBtn.focus(); } });

  function clearPreview(){
    preview.innerHTML = '';
  }

  function makeDataUrlFromCanvas(canvas){
    return canvas.toDataURL('image/png');
  }

  function createCanvas(size){
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c;
  }

  // Minimal QR generation using an embedded tiny library (qr.js-alike)
  // Using a compact implementation of QR generation adapted from a public domain snippet
  // For robustness and features it's recommended to run the Python server (below file).

  // We'll include a tiny QR encoder (QRious-like minimal). If text empty, do nothing.

  // For simplicity use an existing small implementation: https://github.com/neocotic/qrious (but we don't load external scripts)
  // Instead implement a fallback using Google's chart API as a last resort (no server needed, but depends on external service)

  async function generateLocal(text, size, level){
    // Try to use Google Chart API (simple and reliable offline if available internet)
    const url = `https://chart.googleapis.com/chart?cht=qr&chs=${size}x${size}&chl=${encodeURIComponent(text)}&chld=${level}|0`;
    // create image
    const img = document.createElement('img');
    img.alt = 'QR';
    img.width = size;
    img.height = size;
    img.crossOrigin = 'anonymous';
    return new Promise((resolve, reject)=>{
      img.onload = ()=>resolve(img);
      img.onerror = ()=>reject(new Error('No se pudo generar vía Google Charts'));
      img.src = url;
    });
  }

  async function generateServer(text, size, level){
    try{
      const resp = await fetch('http://localhost:5000/generate', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({text, size: Number(size), level})
      });
      if(!resp.ok){
        // intentar leer JSON de error para mostrar mensaje claro
        try{
          const j = await resp.json();
          throw new Error(j && j.error ? j.error : ('Respuesta del servidor: ' + resp.status));
        }catch(e){
          throw new Error('Respuesta del servidor: ' + resp.status);
        }
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const img = document.createElement('img');
      img.onload = ()=>{ URL.revokeObjectURL(url); };
      img.src = url;
      img.width = size; img.height = size;
      // filename provided by server
      const fname = resp.headers.get('X-Filename');
      img.dataset.serverFile = fname;
      return img;
    }catch(err){
      // propagar error con mensaje claro
      throw err;
    }
  }

  function enableDownloadFromImage(img){
    downloadBtn.disabled = false;
    downloadBtn.onclick = ()=>{
      const a = document.createElement('a');
      const stamp = Date.now();
      // if server provided filename, prefer it
      a.download = img.dataset && img.dataset.serverFile ? img.dataset.serverFile : `qr-${stamp}.png`;
      // if image is from canvas/dataURL we can use src; but if it's cross-origin we need to fetch blob
      if(img.tagName.toLowerCase() === 'img'){
        // try to fetch as blob
        fetch(img.src).then(r=>r.blob()).then(blob=>{
          const url = URL.createObjectURL(blob);
          a.href = url;
          a.click();
          setTimeout(()=>URL.revokeObjectURL(url), 5000);
        }).catch(()=>{
          // fallback: open image in new tab
          window.open(img.src, '_blank');
        });
      }
    };
  }

  // obtener y renderizar historial
  async function loadHistory(){
    if(!historyContainer) return;
    historyContainer.innerHTML = '';
    try{
      const resp = await fetch('http://localhost:5000/history');
      if(!resp.ok) throw new Error('No se pudo obtener historial');
      const items = await resp.json();
      if(!items.length){
        historyContainer.innerHTML = '<p class="muted">No hay elementos en el historial.</p>';
        return;
      }
      items.forEach(it=>{
        const card = document.createElement('div');
        card.className = 'history-card';
        const thumb = document.createElement('img');
        thumb.src = `http://localhost:5000${it.url}`;
        thumb.alt = it.text;
        thumb.width = 120;
        thumb.height = 120;
        const meta = document.createElement('div');
        meta.className = 'history-meta';
        meta.innerHTML = `<div class="history-text">${escapeHtml(it.text)}</div><div class="history-date">${new Date(it.created_at).toLocaleString()}</div>`;
        const dl = document.createElement('a');
        dl.href = `http://localhost:5000${it.url}`;
        dl.download = it.filename;
        dl.className = 'btn btn-ghost';
        dl.textContent = 'Descargar';
        card.appendChild(thumb);
        card.appendChild(meta);
        card.appendChild(dl);
        historyContainer.appendChild(card);
      })
    }catch(err){
      historyContainer.innerHTML = `<p class="muted">Error cargando historial: ${err.message}</p>`;
    }
  }

  function escapeHtml(s){
    return (s+'').replace(/[&<>\"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]||c));
  }

  if(historyBtn){
    historyBtn.addEventListener('click', ()=>{
      loadHistory();
    });
  }

  generateBtn.addEventListener('click', async ()=>{
    const text = qrText.value.trim();
    if(!text){
      alert('Introduce un texto o URL para generar el QR.');
      return;
    }
    const size = Number(qrSize.value) || 300;
    const level = qrLevel.value || 'M';

    clearPreview();
    const loader = document.createElement('div');
    loader.className = 'loader';
    loader.textContent = 'Generando...';
    preview.appendChild(loader);

    try{
      let img;
      if(useServer.checked){
        img = await generateServer(text, size, level);
      }else{
        img = await generateLocal(text, size, level);
      }
      clearPreview();
      preview.appendChild(img);
      enableDownloadFromImage(img);
    }catch(err){
      clearPreview();
      const errP = document.createElement('p');
      errP.className = 'muted';
      errP.textContent = 'Error generando QR: ' + err.message;
      preview.appendChild(errP);
      downloadBtn.disabled = true;
    }
  });

})();
