import { useState } from 'react';
import { GraduationCap, Clock, Users, Award, CheckCircle, Calendar, MapPin } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../services/api.js';

const PROGRAMAS = [
  {
    id: 'CAP-FIL-01',
    titulo: 'Operación y Mantenimiento de Filtros Prensa',
    nivel: 'Intermedio',
    horas: 24,
    modalidad: 'Presencial In-House / Planta',
    temario: ['Ciclo de filtración: llenado, prensado, soplado y descarga', 'Selección y cambio de telas filtrantes', 'Sistema hidráulico a 16 bar y seguridad LOTO', 'Troubleshooting de humedad residual en queque'],
    imagen: '/images/filtro-prensa.webp'
  },
  {
    id: 'CAP-ESP-02',
    titulo: 'Espesamiento de Relaves y Control de Floculantes',
    nivel: 'Avanzado',
    horas: 16,
    modalidad: 'Híbrido (Laboratorio + Virtual)',
    temario: ['Teoría de sedimentación de Kynch', 'Dosificación óptima de floculante (g/t)', 'Control de torque, cama e interfase', 'Reología y Yield Stress para bombeo'],
    imagen: '/images/espesador-roytec.webp'
  },
  {
    id: 'CAP-LAB-03',
    titulo: 'Ensayos Metalúrgicos de Laboratorio Sólido-Líquido',
    nivel: 'Básico',
    horas: 12,
    modalidad: 'Laboratorio Dewatering (Lima)',
    temario: ['Toma y preparación de muestras representativas', 'Ensayo de filtración en hoja de vacío', 'Pruebas de sedimentación en probeta', 'Elaboración de reportes técnicos'],
    imagen: '/images/laboratorio.webp'
  },
  {
    id: 'CAP-BOM-04',
    titulo: 'Bombeo de Pulpas Abrasivas y Confiabilidad',
    nivel: 'Intermedio',
    horas: 16,
    modalidad: 'Presencial In-House',
    temario: ['Curvas de bombas centrífugas para pulpas', 'Desgaste de revestimientos alto cromo vs caucho', 'Bombas de diafragma: aplicaciones', 'Plan de mantenimiento predictivo'],
    imagen: '/images/bomba-pemo.webp'
  }
];

const CapacitacionesPage = () => {
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ contact_name: '', contact_email: '', contact_phone: '', company_name: '', participantes: '5' });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post('/leads/public', {
        contact_name: form.contact_name,
        contact_email: form.contact_email,
        contact_phone: form.contact_phone,
        company_name: form.company_name,
        company_sector: 'Minería',
        source: 'WEB',
        service_interest: `Capacitación: ${selected.titulo}`,
        message: `Solicitud de capacitación ${selected.id} (${selected.horas}h, ${selected.modalidad}) para ${form.participantes} participantes.`,
        priority: 'MEDIUM'
      });
      Swal.fire({ icon: 'success', title: '¡Solicitud enviada!', text: 'Nuestro equipo de formación técnica le contactará en menos de 24 horas.', confirmButtonColor: '#2563eb' });
      setSelected(null);
      setForm({ contact_name: '', contact_email: '', contact_phone: '', company_name: '', participantes: '5' });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo enviar la solicitud. Intente nuevamente o escríbanos por WhatsApp.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <section style={{
        background: 'linear-gradient(rgba(10, 22, 40, 0.78), rgba(10, 22, 40, 0.92)), url("/images/equipo-dewatering.webp")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: 'white',
        padding: '5.5rem 5% 4.5rem',
        textAlign: 'center'
      }}>
        <GraduationCap size={48} style={{ marginBottom: '1rem', opacity: 0.95 }} />
        <h1 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.3rem)', fontWeight: 800, marginBottom: '1rem', letterSpacing: '-0.8px' }}>Capacitaciones Técnicas</h1>
        <p style={{ fontSize: '1.15rem', color: '#cbd5e1', maxWidth: 740, margin: '0 auto', lineHeight: 1.6, fontWeight: 300 }}>
          Programas de formación especializada en separación sólido-líquido para operadores, supervisores e ingenieros de planta minera. Certificados bajo el sistema de gestión ISO 9001:2015.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '2.5rem', marginTop: '2.5rem', flexWrap: 'wrap' }}>
          {[{ icon: Users, v: '+850', l: 'Profesionales capacitados' }, { icon: Award, v: 'ISO 9001', l: 'Certificación de calidad' }, { icon: MapPin, v: 'In-House', l: 'En su unidad minera' }].map(s => (
            <div key={s.l} style={{ textAlign: 'center' }}>
              <s.icon size={26} style={{ opacity: 0.8 }} />
              <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{s.v}</div>
              <div style={{ fontSize: '0.85rem', opacity: 0.75 }}>{s.l}</div>
            </div>
          ))}
        </div>
      </section>

      <section style={{ padding: '4rem 5%', maxWidth: 1300, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1.75rem' }}>
          {PROGRAMAS.map(p => (
            <div key={p.id} className="card hover-float" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div style={{ height: 170, backgroundImage: `url(${p.imagen})`, backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative' }}>
                <span style={{ position: 'absolute', top: 12, left: 12, background: 'rgba(15,23,42,0.85)', color: 'white', padding: '0.25rem 0.7rem', borderRadius: 99, fontSize: '0.75rem', fontWeight: 600 }}>{p.nivel}</span>
              </div>
              <div style={{ padding: '1.5rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--accent-primary)', fontWeight: 700 }}>{p.id}</span>
                <h3 style={{ fontSize: '1.1rem', margin: '0.4rem 0 0.8rem' }}>{p.titulo}</h3>
                <div style={{ display: 'flex', gap: '1rem', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '1rem', flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={14} /> {p.horas} horas</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Calendar size={14} /> {p.modalidad}</span>
                </div>
                <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1.25rem', flex: 1 }}>
                  {p.temario.map(t => (
                    <li key={t} style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', display: 'flex', gap: 6 }}>
                      <CheckCircle size={14} color="var(--success)" style={{ flexShrink: 0, marginTop: 3 }} /> {t}
                    </li>
                  ))}
                </ul>
                <button className="btn btn-primary" onClick={() => setSelected(p)} style={{ width: '100%' }}>Solicitar Capacitación</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {selected && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setSelected(null)}>
          <form className="card animate-fade-in" onSubmit={handleSubmit} onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 480, padding: '2rem' }}>
            <h3 style={{ marginBottom: '0.3rem' }}>Solicitar: {selected.titulo}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>{selected.horas} horas · {selected.modalidad}</p>
            {[
              ['contact_name', 'Nombre completo', 'text'],
              ['contact_email', 'Correo corporativo', 'email'],
              ['contact_phone', 'Teléfono / WhatsApp', 'tel'],
              ['company_name', 'Empresa / Unidad minera', 'text'],
              ['participantes', 'N° de participantes', 'number']
            ].map(([k, l, t]) => (
              <div key={k} className="input-group" style={{ marginBottom: '0.9rem' }}>
                <label className="input-label">{l}</label>
                <input className="input-control" type={t} required={k !== 'contact_phone'} value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} />
              </div>
            ))}
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" style={{ flex: 1 }} onClick={() => setSelected(null)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={sending}>{sending ? 'Enviando...' : 'Enviar Solicitud'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default CapacitacionesPage;
