// estante.js - gestión de galería local (imagenes, videos, documentos)
(function(){
  const fileInput = document.getElementById('fileInput');
  const uploadArea = document.getElementById('uploadArea');
  const folderInput = document.getElementById('folderInput');
  const selectFolderBtn = document.getElementById('selectFolder');
  const gallery = document.getElementById('gallery');
  const openCloud = document.getElementById('openCloud');
  const cloudUrl = document.getElementById('cloudUrl');
  const clearShelf = document.getElementById('clearShelf');

  const STORAGE_KEY = 'fractor_shelf_items_v1';
  let items = [];

  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
  function load() { try{ items = JSON.parse(localStorage.getItem(STORAGE_KEY))||[] }catch(e){ items=[] } }

  function render(){
    gallery.innerHTML = '';
    if(items.length===0){
      gallery.innerHTML = '<p class="muted">El estante está vacío. Añade archivos para verlos aquí.</p>';
      return;
    }
    items.forEach(it=>{
      const card = document.createElement('div'); card.className='shelf-card';
      const head = document.createElement('div'); head.className='card-head';
      const title = document.createElement('div'); title.className='card-title'; title.textContent = it.name;
      const actions = document.createElement('div'); actions.className='card-actions';
      const del = document.createElement('button'); del.textContent='Eliminar'; del.className='secondary';
      del.addEventListener('click', ()=>{ items = items.filter(x=>x.id!==it.id); save(); render(); });
      actions.appendChild(del);

      head.appendChild(title); head.appendChild(actions);
      card.appendChild(head);

      // contenido
      const body = document.createElement('div'); body.className='card-body';
      if(it.type.startsWith('image/')){
        const img = document.createElement('img'); img.src = it.data; img.alt = it.name; body.appendChild(img);
      } else if(it.type.startsWith('video/')){
        const vid = document.createElement('video'); vid.src = it.data; vid.controls = true; body.appendChild(vid);
      } else {
        const doc = document.createElement('div'); doc.className='file-icon'; doc.textContent = it.type.split('/').pop().toUpperCase(); body.appendChild(doc);
        const link = document.createElement('a'); link.href = it.data; link.download = it.name; link.textContent = 'Descargar'; link.className='link-like'; body.appendChild(link);
      }

      card.appendChild(body);
      gallery.appendChild(card);
    })
  }

  function handleFiles(files){
    const arr = Array.from(files);
    arr.forEach(file=>{
      const reader = new FileReader();
      reader.onload = (e)=>{
        const id = Date.now().toString(36)+Math.random().toString(36).slice(2,6);
        items.unshift({id, name: file.name, type: file.type||'application/octet-stream', data: e.target.result});
        save(); render();
      };
      // leer como dataURL (base64) - advertir: no apto para archivos muy grandes
      reader.readAsDataURL(file);
    })
  }

  // Drag & Drop
  uploadArea.addEventListener('dragover', (e)=>{ e.preventDefault(); uploadArea.classList.add('dragover'); });
  uploadArea.addEventListener('dragleave', ()=>{ uploadArea.classList.remove('dragover'); });
  uploadArea.addEventListener('drop', (e)=>{
    e.preventDefault(); uploadArea.classList.remove('dragover'); handleFiles(e.dataTransfer.files);
  });

  fileInput.addEventListener('change', (e)=>{ handleFiles(e.target.files); fileInput.value=''; });
  // seleccionar carpeta (Agregar todo)
  if(selectFolderBtn && folderInput){
    selectFolderBtn.addEventListener('click', ()=> folderInput.click());
    folderInput.addEventListener('change', (e)=>{ if(e.target.files && e.target.files.length) { handleFiles(e.target.files); folderInput.value=''; } });
  }

  openCloud.addEventListener('click', ()=>{
    const url = cloudUrl.value.trim();
    if(!url) return alert('Introduce la URL de Diver.');
    window.open(url, '_blank');
  });

  clearShelf.addEventListener('click', ()=>{ if(confirm('¿Borrar todos los elementos del estante?')){ items=[]; save(); render(); } });

  // init
  load(); render();
})();
