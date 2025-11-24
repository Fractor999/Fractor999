(function(){
  const form = document.getElementById('contactForm');
  const status = document.getElementById('contactStatus');
  const clearBtn = document.getElementById('contactClear');

  function setStatus(msg, ok=true){
    status.innerHTML = '';
    const p = document.createElement('p');
    p.textContent = msg;
    p.className = ok ? 'muted' : 'muted';
    status.appendChild(p);
  }

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const message = document.getElementById('message').value.trim();
    if(!message){
      setStatus('El mensaje no puede estar vacío.', false);
      return;
    }
    setStatus('Enviando...');
    try{
      const resp = await fetch('http://localhost:5000/contact', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({name, email, message})
      });
      if(!resp.ok){
        const err = await resp.json().catch(()=>({error:'Error desconocido'}));
        setStatus('Error al enviar: ' + (err.error || resp.status), false);
        return;
      }
      setStatus('Mensaje enviado correctamente. ¡Gracias!');
      form.reset();
    }catch(err){
      setStatus('Error de red: ' + err.message, false);
    }
  });

  clearBtn.addEventListener('click', ()=>{ form.reset(); status.innerHTML=''; });
})();
