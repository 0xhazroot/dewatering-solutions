import { useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { Phone, Mail, MapPin, Clock, Send, MessageCircle } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../services/api.js';

const INITIAL = { contact_name: '', contact_email: '', contact_phone: '', company_name: '', company_sector: 'Minería', service_interest: 'Filtración', message: '' };

const ContactoPage = () => {
  const [searchParams] = useSearchParams();
  const equipment = searchParams.get('equipo')?.trim().slice(0, 180);
  const service = searchParams.get('servicio')?.trim().slice(0, 180);
  const interest = equipment || service;
  const [form, setForm] = useState(() => ({
    ...INITIAL,
    ...(interest ? {
      service_interest: equipment ? 'Suministro de Equipos' : 'Servicios de ingeniería',
      message: equipment ? `Solicito una cotización para ${equipment}.` : `Solicito información sobre ${service}.`
    } : {})
  }));
  const [sending, setSending] = useState(false);

  const update = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post('/leads/public', { ...form, source: 'WEB', priority: 'MEDIUM' });
      Swal.fire({ icon: 'success', title: '¡Mensaje recibido!', text: 'Un ingeniero comercial le responderá en menos de 24 horas hábiles.', confirmButtonColor: '#2563eb' });
      setForm(INITIAL);
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo enviar su mensaje. Intente por WhatsApp.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <section style={{
        background: 'linear-gradient(rgba(10, 22, 40, 0.78), rgba(10, 22, 40, 0.9)), url("/images/sucursal-lima.webp")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: 'white',
        padding: '5.5rem 5% 4.5rem',
        textAlign: 'center'
      }}>
        <h1 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.3rem)', fontWeight: 800, marginBottom: '0.9rem', letterSpacing: '-0.8px' }}>Contáctenos</h1>
        <p style={{ fontSize: '1.15rem', color: '#cbd5e1', maxWidth: 700, margin: '0 auto', lineHeight: 1.6, fontWeight: 300 }}>Solicite una cotización, visita técnica o ensayo de laboratorio. Nuestro equipo de ingeniería le responde en menos de 24 horas.</p>
      </section>

      <section style={{ padding: '3.5rem 5%', maxWidth: 1250, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {[
            { icon: Phone, t: 'Teléfono / WhatsApp', v: '+51 956 710 062', href: 'https://wa.me/51956710062' },
            { icon: Mail, t: 'Correo comercial', v: 'jose.chunga@dewatering.pe', href: 'mailto:jose.chunga@dewatering.pe' },
            { icon: MapPin, t: 'Oficina corporativa', v: 'Av. Circunvalación Club Golf Los Incas 208, Of. 602, Santiago de Surco, Lima' },
            { icon: Clock, t: 'Horario de atención', v: 'Lunes a Viernes: 8:30 – 18:00' }
          ].map(c => (
            <div key={c.t} className="card" style={{ padding: '1.25rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <c.icon size={20} color="var(--accent-primary)" />
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{c.t}</div>
                {c.href ? <a href={c.href} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.v}</a> : <div style={{ fontWeight: 600 }}>{c.v}</div>}
              </div>
            </div>
          ))}
          <a href="https://wa.me/51956710062?text=Hola%20Dewatering%20Solutions,%20deseo%20informaci%C3%B3n%20t%C3%A9cnica." target="_blank" rel="noopener noreferrer" className="btn" style={{ background: '#25D366', color: 'white', justifyContent: 'center' }}>
            <MessageCircle size={18} /> Escribir por WhatsApp Business
          </a>
          <iframe
            title="Mapa Dewatering Solutions"
            src="https://www.google.com/maps?q=Club+Golf+Los+Incas+Santiago+de+Surco+Lima&output=embed"
            style={{ width: '100%', height: 240, border: 0, borderRadius: 16 }}
            loading="lazy"
          />
        </div>

        <form className="card" onSubmit={handleSubmit} style={{ padding: '2rem' }}>
          <h2 style={{ fontSize: '1.35rem', marginBottom: '1.25rem' }}>Formulario de solicitud técnica</h2>
          <div className="grid-2" style={{ gap: '1rem' }}>
            <div className="input-group"><label className="input-label">Nombre completo *</label><input className="input-control" required value={form.contact_name} onChange={update('contact_name')} /></div>
            <div className="input-group"><label className="input-label">Correo corporativo *</label><input type="email" className="input-control" required value={form.contact_email} onChange={update('contact_email')} /></div>
            <div className="input-group"><label className="input-label">Teléfono</label><input className="input-control" value={form.contact_phone} onChange={update('contact_phone')} /></div>
            <div className="input-group"><label className="input-label">Empresa *</label><input className="input-control" required value={form.company_name} onChange={update('company_name')} /></div>
            <div className="input-group">
              <label className="input-label">Sector</label>
              <select className="input-control" value={form.company_sector} onChange={update('company_sector')}>
                <option>Minería</option><option>Industrial</option><option>Saneamiento</option><option>Energía</option><option>Otro</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Servicio de interés</label>
              <select className="input-control" value={form.service_interest} onChange={update('service_interest')}>
                <option>Filtración</option><option>Espesamiento</option><option>Ensayos de Laboratorio</option><option>Pilotaje en Planta</option><option>Suministro de Equipos</option><option>Montaje y Overhaul</option><option>Servicios de ingeniería</option>
              </select>
            </div>
          </div>
          <div className="input-group">
            <label className="input-label">Detalle de su requerimiento *</label>
            <textarea className="input-control" rows={5} required value={form.message} onChange={update('message')} placeholder="Ej. Caudal de 45 m³/h de relave de cobre al 32% de sólidos..." />
          </div>
          <button type="submit" className="btn btn-primary" disabled={sending} style={{ width: '100%' }}>
            <Send size={16} /> {sending ? 'Enviando...' : 'Enviar solicitud'}
          </button>
        </form>
      </section>
    </div>
  );
};

export default ContactoPage;
