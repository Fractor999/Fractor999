// bot.js - Bot local con reglas simples y memoria contextual
class SimpleBot {
  constructor() {
    this.memory = [];
    this.name = 'FractorBot';
    // Intents ampliados y más genéricos
    this.intents = [
      {pattern: /^(hi|hola|buenas|hey|buen día|buenas noches)\b/i, replies: ['¡Hola! ¿En qué puedo ayudarte?', '¡Hola! ¿Qué te interesa hoy?', '¡Buenos días! ¿Cómo puedo asistirte?']},
      {pattern: /\b(how are you|cómo (estás|vas)|qué tal)\b/i, replies: ['Estoy bien, gracias. ¿Y tú?', 'Funcional y listo para ayudar.']},
      {pattern: /\b(hora|qué hora es|hora actual)\b/i, func: () => `Son ${new Date().toLocaleTimeString()}.`},
      {pattern: /\b(fecha|qué día|hoy)\b/i, func: () => `Hoy es ${new Date().toLocaleDateString()}.`},
      {pattern: /\b(ayuda|qué puedes hacer|qué haces|opciones)\b/i, replies: ['Puedo responder preguntas frecuentes, abrir secciones del sitio, dar la hora/fecha, y ofrecer enlaces útiles.', 'Puedo ayudar con navegación, información general y generación de QR. Pregunta por "ayuda" para más.']},
      {pattern: /\b(abrir|ir a|mostrar)\s+(estante)\b/i, func: () => ({action:'navigate', href:'../Paguinas internas/estante.html', text:'Abriendo Estante...'})},
      {pattern: /\b(abrir|ir a|mostrar)\s+(contacto|contacto)\b/i, func: () => ({action:'navigate', href:'../Paguinas internas/contacto.html', text:'Abriendo Contacto...'})},
      {pattern: /\b(abrir|ir a|mostrar)\s+(bot)\b/i, func: () => ({action:'navigate', href:'../Paguinas internas/bot.html', text:'Ya estás en Bot.'})},
      {pattern: /\b(abrir|ir a|mostrar)\s+(qr|generador qr)\b/i, func: () => ({action:'navigate', href:'../Paguinas internas/qr.html', text:'Abriendo Generador QR...'})},
      {pattern: /\b(mi nombre es|soy)\s+([A-Za-zÁÉÍÓÚáéíóúñÑ\-]+)\b/i, func: (m) => { this.memory.push({userName: m[2]}); return `Encantado ${m[2]}, lo recordaré.` }},
      {pattern: /\b(contacto|cómo contacto|quiere contactar|soporte)\b/i, replies: ['Usa la página de Contacto para enviar mensajes o ver información de soporte.', 'Puedes encontrar información de contacto en la sección Contacto del sitio.']},
      {pattern: /\b(gracias|thx|thank you|muchas gracias)\b/i, replies: ['De nada 🙂','Con gusto.','A tu servicio.']},
      {pattern: /\b(admisión|inscripción|matrícula)\b/i, replies: ['Para información sobre admisión y matrícula revisa la sección de la universidad o contacta al soporte.', 'Los detalles de admisión suelen publicarse en la web oficial; si necesitas un enlace te lo proporciono.']},
      {pattern: /\b(programa|plan de estudios|malla)\b/i, replies: ['Puedo darte un resumen general de las áreas formativas: programación, redes, bases de datos, sistemas y proyectos finales.','Si quieres, pídeme el plan por año o materias específicas.']},
      {pattern: /\b(prácticas|pasantía|internado)\b/i, replies: ['Las prácticas suelen gestionarse con empresas asociadas; consulta la guía de prácticas o contacta al coordinador académico.']},
      {pattern: /\b(seguridad|ciberseguridad)\b/i, replies: ['La ciberseguridad incluye protección de redes, detección de intrusos, criptografía y gestión de riesgos.']},
      {pattern: /\b(broma|chiste|cuenta un chiste)\b/i, replies: ['¿Por qué el programador confunde Halloween con Navidad? Porque OCT 31 = DEC 25. 😄','¿Sabes por qué el ordenador fue al médico? Porque tenía un virus. 😅']},
      {pattern: /\b(recomienda|sugerencia|qué recomiendas)\b/i, replies: ['Si buscas aprender a programar, empieza por Python y practica con proyectos pequeños.', 'Para redes, practica con simuladores y monta laboratorios virtuales.']},
      {pattern: /\b(tema|tema sugerido|proyecto)\b/i, replies: ['Proyectos típicos: gestor de tareas, blog con autenticación, API REST, chatbot simple o análisis de datos.']},
      {pattern: /\b(ayudame|explica|cómo|como)\b/i, replies: ['Puedo darte instrucciones paso a paso para tareas simples: generar QR, crear archivo, o navegar por el sitio. Pide lo que necesites.']}
    ];
  }

  async process(text, useAi=false) {
    text = text.trim();
    if (!text) return 'Escribe algo, por favor.';

    // memoria breve
    this.memory.push({user: text, time: Date.now()});

    // comprobación de intenciones
    for (const it of this.intents) {
      const m = text.match(it.pattern);
      if (m) {
        if (it.func) {
          const out = it.func(m);
          if (typeof out === 'object' && out.action === 'navigate') return out;
          return out;
        }
        if (it.replies) {
          return it.replies[Math.floor(Math.random()*it.replies.length)];
        }
      }
    }

    // Respuesta más 'inteligente' local: reescribe pregunta y proporciona sugerencias
    if (/\b(qui[eé]n eres|qué eres)\b/i.test(text)) {
      return `Soy ${this.name}, un asistente local sencillo creado para ayudarte en este sitio.`;
    }

    // Si se habilita IA, intenta llamar a un endpoint (placeholder)
    if (useAi) {
      try {
        // Este endpoint es solo un ejemplo; en producción usa servidor que oculte claves.
        const resp = await fetch('/api/bot', {
          method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({message:text})
        });
        if (resp.ok) {
          const data = await resp.json();
          return data.reply || 'Lo siento, no obtuve respuesta del servidor.';
        } else {
          return 'No se pudo conectar con el servidor IA. Comprueba la consola.';
        }
      } catch (err) {
        return 'Error al conectar con el servidor IA (consulta consola).';
      }
    }

    // Respuesta por defecto local
    return "Lo siento, no estoy seguro. Prueba preguntando 'ayuda' o activa el modo IA para respuestas más complejas.";
  }
}

// UI glue
document.addEventListener('DOMContentLoaded', ()=>{
  const bot = new SimpleBot();
  const form = document.getElementById('chatForm');
  const input = document.getElementById('userInput');
  const messages = document.getElementById('messages');
  const clearBtn = document.getElementById('clearBtn');
  const useAi = document.getElementById('useAi');

  function appendMessage(text, from='bot'){
    const el = document.createElement('div');
    el.className = `msg ${from}`;
    el.textContent = text;
    messages.appendChild(el);
    messages.scrollTop = messages.scrollHeight;
  }

  function appendHtmlMessage(html, from='bot'){
    const el = document.createElement('div');
    el.className = `msg ${from}`;
    el.innerHTML = html;
    messages.appendChild(el);
    messages.scrollTop = messages.scrollHeight;
  }

  // Chatbot avanzado: funciones de inicio, envío y reinicio
  function iniciarBot(){
    messages.innerHTML = '';
    const botMsg = document.createElement('div');
    botMsg.className = 'msg bot';
    botMsg.textContent = 'Bot: ¡Hola! Soy tu asistente virtual.';
    messages.appendChild(botMsg);
    messages.scrollTop = messages.scrollHeight;
  }

  async function enviarMensaje(){
    const texto = (input.value || '').trim();
    if(!texto) return;
    // Mensaje del usuario
    appendMessage('Tú: ' + texto, 'user');
    input.value = '';

    // Mostrar pensando
    appendMessage('Pensando...', 'bot thinking');

    const t = texto.toLowerCase();

    // Reglas rápidas integradas (respuesta determinista)
    let handled = false;
    let responseHtml = null;
    let responseText = null;
    if (t.includes('hola') || t.includes('saludo')){
      responseText = 'Bot: ¡Hola! ¿Cómo estás? Puedo ayudarte con información de la carrera, enlaces educativos y fecha/hora.'; handled = true;
    } else if (t.includes('bien')||t.includes('muy bien')||t.includes('excelente')||t.includes('perfecto')){
      responseText = 'Bot: ¡Me alegra saber que estás bien! 😊 ¿En qué puedo ayudarte hoy?'; handled = true;
    } else if (t.includes('mal')||t.includes('más o menos')||t.includes('mas o menos')||t.includes('regular')||t.includes('triste')){
      responseText = 'Bot: ¡Ánimo! Si necesitas información o ayuda, aquí estoy para apoyarte.'; handled = true;
    } else if (t.includes('fecha')||t.includes('hora')){
      const now = new Date(); responseText = `Bot: Hoy es ${now.toLocaleDateString()} y la hora actual es ${now.toLocaleTimeString()}`; handled = true;
    } else if (t.includes('carrera')||t.includes('años')){
      responseText = 'Bot: Ingeniería en Ciencias Informáticas se organiza así:\n1er año: Fundamentos de Informática y Matemáticas\n2do año: Programación, Algoritmos, Bases de Datos\n3er año: Redes, Sistemas Operativos, Ingeniería de Software\n4to año: Proyectos, Inteligencia Artificial, Seguridad Informática'; handled = true;
    } else if (t.includes('eva')){
      responseHtml = 'Bot: EVA (Entorno Virtual de Aprendizaje) es una plataforma donde puedes acceder a cursos y recursos académicos. <a href="https://eva.uci.cu/login/index.php" target="_blank">Ir a EVA</a>'; handled = true;
    } else if (t.includes('zimba')){
      responseHtml = 'Bot: ZIMBA es el correo institucional de la universidad. <a href="https://correo.estudiantes.uci.cu/" target="_blank">Ir al correo ZIMBA</a>'; handled = true;
    } else if (t.includes('drst')){
      responseHtml = 'Bot: DRST es la Dirección de Redes y Servicios Temáticos de la universidad. <a href="https://drst.uci.cu/profile" target="_blank">Ir a DRST</a>'; handled = true;
    } else if (t.includes('qué se estudia')||t.includes('que se estudia')||t.includes('qué carreras')||t.includes('que carreras')||t.includes('carreras disponibles')||t.includes('opciones de estudio')){
      responseHtml = `Bot: En la universidad puedes estudiar varias carreras universitarias, entre ellas:<br>• Ingeniería en Ciencias Informáticas<br>• Ingeniería en Bioinformática<br>• Ingeniería en Ciberseguridad<br>• Ingeniería en Telecomunicaciones y Electrónica<br>• Ingeniería en Automatización<br>Para más información y detalles sobre cada carrera, puedes consultar el <a href="https://eva.uci.cu/login/index.php" target="_blank">EVA</a> de la universidad.`; handled = true;
    } else if (t.includes('ingeniería en ciencias informáticas')||t.includes('informática')||t.includes('ciencias informáticas')){
      responseText = 'Bot: Ingeniería en Ciencias Informáticas forma profesionales capaces de desarrollar, gestionar y mantener sistemas informáticos, software y soluciones tecnológicas para diversos sectores.'; handled = true;
    } else if (t.includes('bioinformática')||t.includes('ingeniería en bioinformática')){
      responseText = 'Bot: Ingeniería en Bioinformática combina informática y biología para analizar datos biológicos, desarrollar software para investigación genética y apoyar la biomedicina.'; handled = true;
    } else if (t.includes('ciberseguridad')||t.includes('ingeniería en ciberseguridad')){
      responseText = 'Bot: Ingeniería en Ciberseguridad prepara especialistas en protección de sistemas, redes y datos, gestión de riesgos y defensa ante amenazas digitales.'; handled = true;
    } else if (t.includes('telecomunicaciones')||t.includes('ingeniería en telecomunicaciones')||t.includes('electrónica')||t.includes('ingeniería en electrónica')){
      responseText = 'Bot: Ingeniería en Telecomunicaciones y Electrónica se enfoca en el diseño, implementación y mantenimiento de sistemas de comunicación y dispositivos electrónicos.'; handled = true;
    } else if (t.includes('automatización')||t.includes('ingeniería en automatización')){
      responseText = 'Bot: Ingeniería en Automatización estudia el diseño y gestión de sistemas automáticos para la industria, integrando control, electrónica y tecnologías de la información.'; handled = true;
    }

    // eliminar 'Pensando...'
    const thinking = Array.from(messages.querySelectorAll('.bot')).find(n=>n.textContent==='Pensando...');
    if (thinking) thinking.remove();

    if(handled){
      if(responseHtml) appendHtmlMessage(responseHtml, 'bot');
      else appendMessage(responseText, 'bot');
      return;
    }

    // Si no fue manejado por reglas, delegar a SimpleBot (con opción IA)
    try{
      const resp = await bot.process(texto, useAi && useAi.checked);
      if (resp && typeof resp === 'object' && resp.action === 'navigate'){
        appendMessage(resp.text || 'Abriendo...', 'bot');
        setTimeout(()=>{ window.location.href = resp.href; }, 600);
        return;
      }
      appendMessage(resp, 'bot');
    }catch(err){
      appendMessage('Error al procesar mensaje: '+err.message, 'bot');
    }
  }

  function reiniciarBot(){
    iniciarBot();
    if(document.getElementById('userInput')) document.getElementById('userInput').value = '';
  }

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    await enviarMensaje();
  });

  clearBtn.addEventListener('click', ()=>{ messages.innerHTML=''; input.focus(); });

  // iniciar bot con mensaje de bienvenida avanzado
  iniciarBot();
});
