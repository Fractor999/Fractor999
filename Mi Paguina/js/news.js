// news.js: carga y muestra novedades en el panel principal
(function(){
  const panel = document.getElementById('newsPanel');
  if(!panel) return;
  async function loadNews(){
    panel.innerHTML = '<div class="loader">Cargando novedades...</div>';
    try{
      const resp = await fetch('/news');
      if(!resp.ok) throw new Error('No se pudo cargar novedades');
      const items = await resp.json();
      if(!items.length){
        panel.innerHTML = '<p class="muted">No hay novedades por ahora.</p>';
        return;
      }
      panel.innerHTML = '';
      items.forEach(n=>{
        const card = document.createElement('div');
        card.className = 'news-card';
        if(n.image_filename){
          const img = document.createElement('img');
          img.src = '/images/' + n.image_filename;
          img.alt = n.title;
          img.className = 'news-img';
          card.appendChild(img);
        }
        const meta = document.createElement('div');
        meta.className = 'news-meta';
        meta.innerHTML = `<h3>${n.title}</h3><div class="news-date">${new Date(n.created_at).toLocaleString()}</div><p>${n.body}</p>`;
        card.appendChild(meta);
        panel.appendChild(card);
      });
    }catch(err){
      panel.innerHTML = `<p class="muted">Error: ${err.message}</p>`;
    }
  }
  loadNews();
})();
