import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

const { default: pool } = await import('../../src/config/db.js');

async function seed() {
  const client = await pool.connect();
  try {
    console.log('[Dewatering] 🌱 Sincronizando catálogo oficial, credenciales demo, proyectos y dossieres...\n');

    // Asegurar columnas de esquema incremental
    await client.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS mfa_secret VARCHAR(255),
        ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS backup_email VARCHAR(255);
      ALTER TABLE stores
        ADD COLUMN IF NOT EXISTS telefono VARCHAR(50),
        ADD COLUMN IF NOT EXISTS horario VARCHAR(120);
    `);

    // Normalizar roles heredados si existieran
    await client.query(`UPDATE users SET role = 'SUPER_ADMIN' WHERE role = 'ADMIN';`);
    await client.query(`UPDATE users SET role = 'OPERATOR' WHERE role IN ('COMMERCIAL', 'ENGINEER', 'AUDITOR');`);

    // 1. USUARIOS OFICIALES (3 roles de tesis)
    const adminHash = await bcrypt.hash('Admin@2026', 12);
    const operatorHash = await bcrypt.hash('Operator@2026', 12);
    const clientHash = await bcrypt.hash('Client@2026', 12);

    await client.query(`
      INSERT INTO users (email, password_hash, full_name, phone, company, position, role, is_active, backup_email)
      VALUES
        ('admin@dewatering.com', $1, 'Carlos Mendoza', '+51 956 710 062', 'Dewatering Solutions S.A.C.', 'Gerente General', 'SUPER_ADMIN', true, 'respaldo.gerencia@dewateringsolutions.com.pe'),
        ('operador@dewatering.com', $2, 'Jorge Ramírez', '+51 956 710 062', 'Dewatering Solutions S.A.C.', 'Ingeniero de Procesos Senior', 'OPERATOR', true, 'operaciones@dewateringsolutions.com.pe'),
        ('cliente@empresa.com', $3, 'Juan Pérez', '+51 999 222 001', 'Minera Andina SAC', 'Jefe de Operaciones de Planta', 'CLIENT', true, 'jperez.backup@minera-andina.com'),
        ('contacto@minera-andina.com', $3, 'Ana Torres', '+51 999 222 002', 'Compañía Minera Antapaccay', 'Superintendente de Relaves', 'CLIENT', true, null)
      ON CONFLICT (email) DO UPDATE SET
        password_hash = EXCLUDED.password_hash,
        role = EXCLUDED.role,
        is_active = true,
        company = COALESCE(users.company, EXCLUDED.company);
    `, [adminHash, operatorHash, clientHash]);
    console.log('  ✅ Credenciales oficiales verificadas (SUPER_ADMIN, OPERATOR, CLIENT)');

    const adminRow = (await client.query(`SELECT id FROM users WHERE email = 'admin@dewatering.com'`)).rows[0];
    const operRow = (await client.query(`SELECT id FROM users WHERE email = 'operador@dewatering.com'`)).rows[0];
    const clientRow = (await client.query(`SELECT id FROM users WHERE email = 'cliente@empresa.com'`)).rows[0];

    // 2. CATEGORÍAS DE SERVICIO
    await client.query(`
      INSERT INTO service_categories (name, slug, description, icon, sort_order) VALUES
        ('Filtración', 'filtracion', 'Ensayos y procesos de filtración industrial a vacío y alta presión para separación sólido-líquido.', 'Filter', 1),
        ('Espesamiento', 'espesamiento', 'Procesos de espesamiento High-Rate y Paste para concentración de pulpas y relaves.', 'Layers', 2),
        ('Flotación', 'flotacion', 'Ensayos metalúrgicos de flotación selectiva y colectiva para recuperación mineral.', 'Waves', 3),
        ('Lixiviación', 'lixiviacion', 'Pruebas hidrometalúrgicas de lixiviación en columna y agitación.', 'Droplets', 4),
        ('Pilotaje', 'pilotaje', 'Unidades móviles de filtración prensa y espesamiento operadas in-situ en unidad minera.', 'FlaskConical', 5),
        ('Montaje', 'montaje', 'Montaje electromecánico, comisionamiento, overhaul y soporte ISO 9001.', 'Wrench', 6)
      ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description;
    `);

    const catMap = {};
    const catRows = (await client.query(`SELECT id, slug FROM service_categories`)).rows;
    catRows.forEach(c => { catMap[c.slug] = c.id; });

    // 3. 13 SERVICIOS ESPECIALIZADOS
    const servicesData = [
      [catMap.filtracion, 'Ensayo de Filtración al Vacío', 'ensayo-filtracion-vacio', 'Determinación de tasas unitarias de filtración (kg/m²·h) y humedad residual en hoja de vacío.', '/images/laboratorio-equipo.webp', true, 1],
      [catMap.filtracion, 'Ensayo de Filtración a Presión', 'ensayo-filtracion-presion', 'Pruebas con filtro prensa de placas y membranas hasta 16 bar para dimensionamiento industrial.', '/images/filtro-prensa.webp', true, 2],
      [catMap.filtracion, 'Selección de Telas Filtrantes', 'seleccion-telas', 'Evaluación de permeabilidad CFM, retención de finos y resistencia química en PP, PET y poliamida.', '/images/laboratorio.webp', false, 3],
      [catMap.espesamiento, 'Ensayo de Espesamiento Estático', 'espesamiento-estatico', 'Curvas de sedimentación Kynch, screening y dosificación óptima de floculantes (g/t).', '/images/espesador-roytec.webp', true, 1],
      [catMap.espesamiento, 'Ensayo de Espesamiento Dinámico y Reología', 'espesamiento-dinamico', 'Simulación continua High-Rate y medición de Yield Stress (Pa) para bombeo de relaves espesados.', '/images/laboratorio.webp', true, 2],
      [catMap.flotacion, 'Ensayo de Flotación Batch', 'flotacion-batch', 'Cinética de flotación a nivel laboratorio para maximizar ley y recuperación metalúrgica.', '/images/laboratorio-equipo.webp', false, 1],
      [catMap.flotacion, 'Ensayo de Flotación Continua', 'flotacion-continua', 'Validación de circuito rougher-scavenger-cleaner en celda continua piloto.', '/images/laboratorio.webp', false, 2],
      [catMap.lixiviacion, 'Lixiviación en Columna', 'lixiviacion-columna', 'Ensayos de percolación hidrometalúrgica para minerales oxidados y mixtos de Cu, Au y Ag.', '/images/biolantanidos.webp', false, 1],
      [catMap.lixiviacion, 'Lixiviación por Agitación', 'lixiviacion-agitacion', 'Cinética de extracción en tanque agitado con control de pH, Eh y consumo de reactivos.', '/images/laboratorio-equipo.webp', false, 2],
      [catMap.pilotaje, 'Pilotaje de Filtración en Planta', 'pilotaje-filtracion', 'Despliegue de planta móvil containerizada de filtro prensa directamente en faena minera.', '/images/planta-movil.webp', true, 1],
      [catMap.pilotaje, 'Pilotaje de Espesamiento In-Situ', 'pilotaje-espesamiento', 'Operación continua 24/7 de columna de espesamiento piloto con pulpa fresca de proceso.', '/images/cerro-verde.webp', false, 2],
      [catMap.montaje, 'Montaje y Comisionamiento de Filtros Prensa', 'montaje-filtros', 'Instalación electromecánica, alineamiento láser, pruebas hidrostáticas y entrega con Dossier ISO 9001.', '/images/mantenimiento.webp', true, 1],
      [catMap.montaje, 'Overhaul y Mantenimiento Preventivo Mayor', 'montaje-espesadores', 'Rehabilitación integral de sistemas hidráulicos, cambio de placas/telas y automatización PLC.', '/images/equipo-dewatering.webp', false, 2]
    ];

    for (const s of servicesData) {
      await client.query(`
        INSERT INTO services (category_id, name, slug, short_description, image_url, is_featured, sort_order)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (slug) DO UPDATE SET
          category_id = EXCLUDED.category_id,
          short_description = EXCLUDED.short_description,
          image_url = EXCLUDED.image_url,
          is_featured = EXCLUDED.is_featured;
      `, s);
    }
    console.log('  ✅ 6 categorías y 13 servicios actualizados');

    // 4. 6 EQUIPOS INDUSTRIALES
    const productsData = [
      ['Filtro Prensa Automático FPA-1500', 'filtro-prensa-fpa-1500', 'Filtros Prensa', 'Filtro prensa de cámaras y membranas con apertura rápida, sacudidor de placas y lavado automático de telas.', 'Italia', { capacidad: '50 m³/h', presion_max: '16 bar', area_filtracion: '200 m²', placas: 80, humedad_queque: '< 14%' }, ['/images/filtro-prensa.webp'], 1],
      ['Filtro Prensa Manual FPM-800', 'filtro-prensa-fpm-800', 'Filtros Prensa', 'Filtro prensa compacto para plantas piloto, efluentes ácidos (ARD) y operaciones medianas.', 'Italia', { capacidad: '15 m³/h', presion_max: '12 bar', area_filtracion: '60 m²', placas: 30, humedad_queque: '< 16%' }, ['/images/equipo-dewatering.webp'], 2],
      ['Bomba de Alimentación Centrífuga BA-200', 'bomba-alimentacion-ba-200', 'Bombas', 'Bomba centrífuga horizontal antiabrasiva (tipo PEMO) para llenado y prensado de filtros a alta presión.', 'Sudáfrica', { caudal_max: '200 m³/h', presion_max: '10 bar', potencia: '75 kW', revestimiento: 'Alto Cromo / Caucho Natural' }, ['/images/bomba-pemo.webp'], 3],
      ['Espesador de Alta Capacidad EAC-20', 'espesador-eac-20', 'Espesadores', 'Espesador continuo High-Rate de 20 m con auto-dilución feedwell y control de torque hidráulico.', 'Italia', { diametro: '20 m', capacidad: '500 TPD', descarga_solidos: '58% - 68% Cp', tipo: 'High-Rate' }, ['/images/espesador-roytec.webp'], 4],
      ['Decanter Centrífugo DC-450', 'decanter-dc-450', 'Decanters', 'Centrífuga decanter horizontal con protección de carburo de tungsteno para lodos ultrafinos.', 'Italia', { capacidad: '45 m³/h', velocidad: '3200 RPM', potencia: '55 kW', fuerza_g: '3000 G' }, ['/images/centrifuga.webp'], 5],
      ['Bomba Neumática de Diafragma BD-100', 'bomba-diafragma-bd-100', 'Bombas', 'Bomba neumática de doble diafragma para transferencia de pulpas densas y corrosivas.', 'Sudáfrica', { caudal_max: '100 m³/h', solidos_max: '70% Cp', presion_max: '8 bar' }, ['/images/planta-movil.webp'], 6]
    ];

    for (const p of productsData) {
      await client.query(`
        INSERT INTO products (name, slug, category, short_description, origin, specifications, image_urls, sort_order)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (slug) DO UPDATE SET
          short_description = EXCLUDED.short_description,
          specifications = EXCLUDED.specifications,
          image_urls = EXCLUDED.image_urls;
      `, [p[0], p[1], p[2], p[3], p[4], JSON.stringify(p[5]), p[6], p[7]]);
    }
    console.log('  ✅ 6 productos industriales actualizados');

    // 5. SEDES (STORES)
    await client.query(`
      INSERT INTO stores (nombre, ubicacion, telefono, horario, image_url) VALUES
        ('Sede Corporativa San Isidro', 'Av. Javier Prado Este 492, Of. 1102, San Isidro - Lima', '+51 956 710 062', 'Lun - Vie: 08:30 - 18:00', '/images/sucursal-lima.webp'),
        ('Planta Industrial & Laboratorio Callao', 'Av. Néstor Gambetta Km 8.5, Zona Industrial - Callao', '+51 956 710 062', 'Operación Técnica 24/7', '/images/sucursal-callao.webp')
      ON CONFLICT (nombre) DO UPDATE SET
        ubicacion = EXCLUDED.ubicacion,
        telefono = EXCLUDED.telefono,
        horario = EXCLUDED.horario,
        image_url = EXCLUDED.image_url;
    `);
    console.log('  ✅ 2 sucursales operativas actualizadas');

    // 6. LEADS, COTIZACIÓN Y PROYECTOS DEL CLIENTE DEMO (si no existen)
    const existingClientLead = await client.query(`SELECT id FROM leads WHERE contact_email = 'cliente@empresa.com' LIMIT 1`);
    let clientLeadId = existingClientLead.rows[0]?.id;
    if (!clientLeadId) {
      const lr = await client.query(`
        INSERT INTO leads (contact_name, contact_email, contact_phone, company_name, company_sector, source, service_interest, message, status, priority, assigned_to)
        VALUES ('Juan Pérez', 'cliente@empresa.com', '+51 999 222 001', 'Minera Andina SAC', 'Minería', 'WEB', 'Filtro Prensa Automático FPA-1500', 'Requerimos suministro, overhaul y comisionamiento de sistema de filtrado de relaves (50 m³/h).', 'PROPOSAL', 'HIGH', $1)
        RETURNING id;
      `, [operRow?.id || adminRow?.id]);
      clientLeadId = lr.rows[0].id;
    }

    const existingLeadsCount = (await client.query(`SELECT COUNT(*)::int as c FROM leads`)).rows[0].c;
    if (existingLeadsCount < 4) {
      await client.query(`
        INSERT INTO leads (contact_name, contact_email, contact_phone, company_name, company_sector, source, service_interest, message, status, priority, assigned_to) VALUES
          ('Roberto Silva', 'rsilva@minerasur.com', '+51 999 333 001', 'Minera Sur SAC', 'Minería', 'WEB', 'Filtración a Presión', 'Evaluación técnica de filtro prensa FPA-1500 para concentrado de cobre.', 'NEW', 'HIGH', $1),
          ('Patricia Vargas', 'pvargas@cementos-peru.com', '+51 999 333 002', 'Cementos Perú', 'Industrial', 'REFERRAL', 'Espesamiento High-Rate', 'Dimensionamiento de espesador EAC-20 para circuito de lodos.', 'CONTACTED', 'MEDIUM', $1),
          ('Superintendente de Planta (Lead IA)', 'ingenieria@cerroverde-ops.pe', '+51 956 710 062', 'Sociedad Minera Cerro Verde (vía Agente IA)', 'Minería', 'AI_AGENT', 'Filtro Prensa Automático FPA-1500', '[Generado automáticamente por el Agente IA] Dimensionamiento 45 m³/h con 32% Cp y pre-cotización FPA-1500.', 'EVALUATING', 'URGENT', $1);
      `, [operRow?.id || adminRow?.id]);
    }

    await client.query(`
      INSERT INTO quotations (lead_id, quotation_number, title, description, items, subtotal, tax, total, currency, status, valid_until, created_by)
      VALUES
        ($1, 'COT-2026-0001', 'Suministro y Comisionamiento Filtro Prensa Automático FPA-1500', 'Incluye Filtro Prensa FPA-1500 (Italia, 80 placas, 16 bar), Bomba BA-200 y puesta en marcha con Dossier ISO 9001.', $2, 100000, 18000, 118000, 'USD', 'SENT', CURRENT_DATE + INTERVAL '20 days', $3)
      ON CONFLICT (quotation_number) DO NOTHING;
    `, [
      clientLeadId,
      JSON.stringify([
        { description: 'Filtro Prensa Automático FPA-1500 (80 placas, 16 bar)', quantity: 1, unit_price: 85000, subtotal: 85000 },
        { description: 'Bomba Centrífuga BA-200 + Comisionamiento en Planta', quantity: 1, unit_price: 15000, subtotal: 15000 }
      ]),
      adminRow?.id
    ]);

    const quotRow = (await client.query(`SELECT id FROM quotations WHERE quotation_number = 'COT-2026-0001'`)).rows[0];

    await client.query(`
      INSERT INTO projects (quotation_id, client_id, project_number, title, description, status, start_date, end_date, assigned_engineer)
      VALUES
        ($1, $2, 'PRJ-2026-041', 'Optimización de Reología y Filtración de Relaves', 'Pruebas de sedimentación dinámica, dosificación de polímero y ajuste de ciclo de prensado en planta concentradora.', 'IN_PROGRESS', '2026-05-10', '2026-12-20', $3),
        ($1, $2, 'PRJ-2025-089', 'Overhaul Integral y Comisionamiento Filtro Prensa FPA-1500', 'Rehabilitación hidráulica a 16 bar, cambio de 120 placas PPH, pruebas NDT y liberación con Dossier de Calidad ISO 9001.', 'COMPLETED', '2025-09-01', '2025-12-15', $3)
      ON CONFLICT (project_number) DO UPDATE SET
        client_id = EXCLUDED.client_id,
        assigned_engineer = EXCLUDED.assigned_engineer;
    `, [quotRow?.id || null, clientRow?.id || null, operRow?.id || adminRow?.id]);

    const prjActive = (await client.query(`SELECT id FROM projects WHERE project_number = 'PRJ-2026-041'`)).rows[0];
    const prjCompleted = (await client.query(`SELECT id FROM projects WHERE project_number = 'PRJ-2025-089'`)).rows[0];

    // 7. DOCUMENTOS OFICIALES (PÚBLICOS Y DEL CLIENTE)
    const docsCount = (await client.query(`SELECT COUNT(*)::int as c FROM documents WHERE category != 'RAG_KNOWLEDGE' OR category IS NULL`)).rows[0].c;
    if (docsCount === 0) {
      await client.query(`
        INSERT INTO documents (title, description, category, file_url, file_size, file_type, is_public, project_id, uploaded_by)
        VALUES
          ('Dossier de Calidad ISO 9001 — Overhaul Filtro Prensa FPA-1500', 'Turnover Package completo con protocolos NDT, prueba hidrostática a 16 bar, torqueo y firmas QA/QC.', 'CERTIFICATE', '/api/documents/DOC-2025-210/pdf', 4520000, 'pdf', false, $1, $3),
          ('Reporte Metalúrgico de Reología y Sedimentación MCR', 'Informe de laboratorio con curvas de velocidad de sedimentación, Yield Stress y consumo óptimo de floculante.', 'REPORT', '/api/documents/DOC-2026-101/pdf', 2150000, 'pdf', false, $2, $3),
          ('Certificado de Garantía Extendida (24 Meses) — Placas PPH', 'Certificación de polipropileno homopolímero virgen estabilizado para operación hasta 16 bar.', 'CERTIFICATE', '/api/documents/DOC-2026-088/pdf', 1120000, 'pdf', true, $1, $3),
          ('Manual Técnico de Operación y Mantenimiento — Equipos Sólido-Líquido', 'Guía técnica de operación segura, lubricación, presiones de trabajo y troubleshooting industrial.', 'MANUAL', '/api/documents/DOC-2026-052/pdf', 6400000, 'pdf', true, $2, $3);
      `, [prjCompleted?.id || null, prjActive?.id || null, adminRow?.id || null]);
    }

    console.log('  ✅ Proyectos, cotizaciones y dossieres sincronizados\n');
    console.log('[Dewatering] 🎉 Sincronización completada:');
    console.log('  🔑 SUPER_ADMIN : admin@dewatering.com    / Admin@2026');
    console.log('  🔑 OPERATOR    : operador@dewatering.com / Operator@2026');
    console.log('  🔑 CLIENT      : cliente@empresa.com     / Client@2026');
  } catch (error) {
    console.error('[Dewatering] ❌ Error en seed:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
