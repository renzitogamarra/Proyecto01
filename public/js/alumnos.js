(() => {
  const $ = (id) => document.getElementById(id);
  const campos = ['dni', 'nombres', 'correo', 'celular', 'curso', 'estado'];
  const modalForm = new bootstrap.Modal($('modalForm'));
  const modalEliminar = new bootstrap.Modal($('modalEliminar'));
  const toastEl = new bootstrap.Toast($('toast'), { delay: 3200 });
  let alumnos = [];
  let aEliminar = null;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function aviso(msg, error = false) {
    $('toastMsg').textContent = msg;
    $('toast').classList.toggle('error', error);
    toastEl.show();
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
    if (res.status === 401) { location.href = '/login.html'; throw new Error('Sesión expirada'); }
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.error || 'Error'); e.errores = data.errores; throw e; }
    return data;
  }

  /* ----- Lista ----- */
  function filtrados() {
    const q = $('buscar').value.trim().toLowerCase();
    const c = $('filtroCurso').value;
    return alumnos.filter((a) => (!c || a.curso === c) &&
      (!q || a.dni.includes(q) || a.nombres.toLowerCase().includes(q) || a.correo.toLowerCase().includes(q)));
  }

  function render() {
    const lista = filtrados();
    $('tabla').innerHTML = lista.map((a) => `
      <tr>
        <td>${esc(a.dni)}</td>
        <td class="nom">${esc(a.nombres)}</td>
        <td>${esc(a.correo)}</td>
        <td>${esc(a.celular)}</td>
        <td>${esc(a.curso)}</td>
        <td><span class="badge-estado ${esc(a.estado)}">${esc(a.estado)}</span></td>
        <td class="text-end text-nowrap">
          <button class="btn btn-outline-primary btn-accion" data-editar="${a.id}" type="button"><i class="bi bi-pencil-square"></i> Editar</button>
          <button class="btn btn-outline-danger btn-accion" data-eliminar="${a.id}" type="button"><i class="bi bi-trash3"></i> Eliminar</button>
        </td>
      </tr>`).join('');
    $('vacio').hidden = lista.length > 0;
    $('contador').textContent = alumnos.length ? `Mostrando ${lista.length} de ${alumnos.length} alumnos` : '';
    $('sTotal').textContent = alumnos.length;
    $('sActivos').textContent = alumnos.filter((a) => a.estado === 'Activo').length;
    $('sEgresados').textContent = alumnos.filter((a) => a.estado === 'Egresado').length;
    $('sCursos').textContent = new Set(alumnos.map((a) => a.curso)).size;
  }

  async function cargar() {
    try { alumnos = await api('/api/alumnos'); render(); }
    catch (e) { if (e.message !== 'Sesión expirada') aviso('No se pudo cargar la lista de alumnos.', true); }
  }

  /* ----- Formulario ----- */
  function limpiarErrores() {
    campos.forEach((c) => $(c).classList.remove('is-invalid'));
    document.querySelectorAll('.invalid-feedback').forEach((e) => (e.textContent = ''));
  }
  function mostrarErrores(errores) {
    Object.entries(errores || {}).forEach(([k, msg]) => {
      if (!$(k)) return;
      $(k).classList.add('is-invalid');
      document.querySelector(`.invalid-feedback[data-for="${k}"]`).textContent = msg;
    });
    const p = document.querySelector('#form .is-invalid');
    if (p) p.focus();
  }
  function limpiarForm() {
    campos.forEach((c) => { $(c).value = ''; });
    $('curso').selectedIndex = 0;
    $('estado').value = 'Activo';
    limpiarErrores();
  }
  function abrirForm(alumno) {
    limpiarForm();
    $('id').value = alumno ? alumno.id : '';
    $('modalTitulo').textContent = alumno ? 'Editar alumno' : 'Nuevo alumno';
    $('btnGuardar').textContent = alumno ? 'Guardar cambios' : 'Guardar alumno';
    if (alumno) campos.forEach((c) => { $(c).value = alumno[c]; });
    modalForm.show();
  }
  $('modalForm').addEventListener('shown.bs.modal', () => $('dni').focus());

  function validar(a) {
    const e = {};
    if (!/^\d{8}$/.test(a.dni)) e.dni = 'El DNI debe tener 8 dígitos.';
    if (a.nombres.trim().length < 3) e.nombres = 'Escribe el nombre completo del alumno.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.correo)) e.correo = 'Escribe un correo válido.';
    if (!/^9\d{8}$/.test(a.celular)) e.celular = 'El celular debe tener 9 dígitos y empezar con 9.';
    if (!a.curso) e.curso = 'Elige un curso.';
    return e;
  }

  $('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    limpiarErrores();
    const datos = Object.fromEntries(campos.map((c) => [c, $(c).value]));
    const errores = validar(datos);
    if (Object.keys(errores).length) return mostrarErrores(errores);
    const id = $('id').value;
    $('btnGuardar').disabled = true;
    try {
      await api(id ? `/api/alumnos/${id}` : '/api/alumnos', { method: id ? 'PUT' : 'POST', body: JSON.stringify(datos) });
      modalForm.hide();
      aviso(id ? 'Cambios guardados.' : 'Alumno registrado.');
      await cargar();
    } catch (e) {
      if (e.errores) mostrarErrores(e.errores); else if (e.message !== 'Sesión expirada') aviso(e.message, true);
    } finally { $('btnGuardar').disabled = false; }
  });

  ['dni', 'celular'].forEach((c) => $(c).addEventListener('input', () => { $(c).value = $(c).value.replace(/\D/g, ''); }));

  /* ----- Eventos ----- */
  $('btnNuevo').addEventListener('click', () => abrirForm(null));
  $('btnLimpiar').addEventListener('click', limpiarForm);
  $('buscar').addEventListener('input', render);
  $('filtroCurso').addEventListener('change', render);

  $('tabla').addEventListener('click', (ev) => {
    const ed = ev.target.closest('[data-editar]');
    const el = ev.target.closest('[data-eliminar]');
    if (ed) abrirForm(alumnos.find((a) => a.id === Number(ed.dataset.editar)));
    if (el) {
      aEliminar = alumnos.find((a) => a.id === Number(el.dataset.eliminar));
      $('eliminarTxt').textContent = `Se eliminará a ${aEliminar.nombres} (DNI ${aEliminar.dni}). No se puede deshacer.`;
      modalEliminar.show();
    }
  });
  $('siEliminar').addEventListener('click', async () => {
    try {
      await api(`/api/alumnos/${aEliminar.id}`, { method: 'DELETE' });
      modalEliminar.hide();
      aviso('Alumno eliminado.');
      await cargar();
    } catch (e) { if (e.message !== 'Sesión expirada') aviso(e.message, true); }
  });

  /* ----- Inicio ----- */
  (async () => {
    try {
      const cfg = await api('/api/config');
      $('usuario').textContent = cfg.usuario;
      const opts = cfg.cursos.map((c) => `<option>${esc(c)}</option>`).join('');
      $('curso').innerHTML = opts;
      $('estado').innerHTML = cfg.estados.map((c) => `<option>${esc(c)}</option>`).join('');
      $('filtroCurso').innerHTML = '<option value="">Todos los cursos</option>' + opts;
    } catch (e) { return; }
    cargar();
  })();
})();
