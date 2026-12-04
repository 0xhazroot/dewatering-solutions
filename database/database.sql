-- ========================================
-- MODELO DE DATOS — DEWATERING SOLUTIONS
-- ========================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Usuarios del sistema (SUPER_ADMIN | OPERATOR | CLIENT)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(200) NOT NULL,
    phone VARCHAR(20),
    company VARCHAR(200),
    position VARCHAR(100),
    role VARCHAR(20) NOT NULL DEFAULT 'CLIENT'
        CHECK (role IN ('SUPER_ADMIN', 'OPERATOR', 'CLIENT')),
    is_active BOOLEAN DEFAULT TRUE,
    mfa_enabled BOOLEAN DEFAULT FALSE,
    mfa_secret VARCHAR(255),
    backup_email VARCHAR(255),
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Categorías de servicios
CREATE TABLE IF NOT EXISTS service_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE
);

-- 3. Servicios ofrecidos
CREATE TABLE IF NOT EXISTS services (
    id SERIAL PRIMARY KEY,
    category_id INT REFERENCES service_categories(id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) UNIQUE NOT NULL,
    short_description TEXT,
    full_description TEXT,
    image_url TEXT,
    is_featured BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Productos / Equipos
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(200) UNIQUE NOT NULL,
    category VARCHAR(100),
    short_description TEXT,
    full_description TEXT,
    specifications JSONB,
    origin VARCHAR(50),
    image_urls TEXT[],
    datasheet_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Leads / Solicitudes de contacto
CREATE TABLE IF NOT EXISTS leads (
    id SERIAL PRIMARY KEY,
    contact_name VARCHAR(200) NOT NULL,
    contact_email VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(20),
    company_name VARCHAR(200),
    company_sector VARCHAR(100),
    source VARCHAR(50) DEFAULT 'WEB',
    service_interest TEXT,
    message TEXT,
    status VARCHAR(30) DEFAULT 'NEW',
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    priority VARCHAR(10) DEFAULT 'MEDIUM',
    next_follow_up DATE,
    lost_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Cotizaciones
CREATE TABLE IF NOT EXISTS quotations (
    id SERIAL PRIMARY KEY,
    lead_id INT REFERENCES leads(id) ON DELETE SET NULL,
    quotation_number VARCHAR(20) UNIQUE NOT NULL,
    version INT DEFAULT 1,
    title VARCHAR(300) NOT NULL,
    description TEXT,
    items JSONB NOT NULL,
    subtotal DECIMAL(12,2),
    tax DECIMAL(12,2),
    total DECIMAL(12,2),
    currency VARCHAR(3) DEFAULT 'PEN',
    valid_until DATE,
    status VARCHAR(20) DEFAULT 'SENT',
    pdf_url TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Proyectos (post-venta)
CREATE TABLE IF NOT EXISTS projects (
    id SERIAL PRIMARY KEY,
    quotation_id INT REFERENCES quotations(id) ON DELETE SET NULL,
    client_id UUID REFERENCES users(id) ON DELETE SET NULL,
    project_number VARCHAR(20) UNIQUE NOT NULL,
    title VARCHAR(300) NOT NULL,
    description TEXT,
    status VARCHAR(20) DEFAULT 'PLANNING',
    start_date DATE,
    end_date DATE,
    assigned_engineer UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Documentos (fichas técnicas, informes, certificados, dossieres)
CREATE TABLE IF NOT EXISTS documents (
    id SERIAL PRIMARY KEY,
    title VARCHAR(300) NOT NULL,
    description TEXT,
    category VARCHAR(50),
    file_url TEXT NOT NULL,
    file_size INT,
    file_type VARCHAR(20),
    is_public BOOLEAN DEFAULT FALSE,
    project_id INT REFERENCES projects(id) ON DELETE SET NULL,
    product_id INT REFERENCES products(id) ON DELETE SET NULL,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    download_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Mensajes del Chatbot (telemetría RAG y RLHF)
CREATE TABLE IF NOT EXISTS chatbot_conversations (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(100) NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    user_message TEXT NOT NULL,
    bot_response TEXT NOT NULL,
    sources JSONB,
    feedback VARCHAR(15),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Audit Log Inmutable
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    entity VARCHAR(50) NOT NULL,
    entity_id VARCHAR(50),
    old_data JSONB,
    new_data JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Embeddings para RAG (pgvector 768 dimensiones)
CREATE TABLE IF NOT EXISTS document_embeddings (
    id SERIAL PRIMARY KEY,
    document_id INT REFERENCES documents(id) ON DELETE CASCADE,
    chunk_index INT NOT NULL,
    chunk_text TEXT NOT NULL,
    embedding vector(768),
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_embeddings_hnsw
    ON document_embeddings USING hnsw (embedding vector_cosine_ops);

-- 12. Sucursales operativas
CREATE TABLE IF NOT EXISTS stores (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(255) UNIQUE NOT NULL,
    ubicacion VARCHAR(255) NOT NULL,
    telefono VARCHAR(50),
    horario VARCHAR(120),
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Trabajos de Entrenamiento de IA en Segundo Plano
CREATE TABLE IF NOT EXISTS ai_training_jobs (
    id SERIAL PRIMARY KEY,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    progress INT DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- Índices relacionales de rendimiento
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_quotations_lead_id ON quotations(lead_id);
CREATE INDEX IF NOT EXISTS idx_quotations_status ON quotations(status);
CREATE INDEX IF NOT EXISTS idx_projects_client_id ON projects(client_id);
CREATE INDEX IF NOT EXISTS idx_documents_category_public ON documents(category, is_public);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity);
CREATE INDEX IF NOT EXISTS idx_doc_embeddings_doc_id ON document_embeddings(document_id);

-- =====================================================================
-- MIGRACIÓN IDEMPOTENTE PARA BASES DE DATOS EXISTENTES (PRODUCCIÓN/CLOUD)
-- =====================================================================
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS mfa_secret VARCHAR(255),
    ADD COLUMN IF NOT EXISTS backup_email VARCHAR(255);

ALTER TABLE stores
    ADD COLUMN IF NOT EXISTS telefono VARCHAR(50),
    ADD COLUMN IF NOT EXISTS horario VARCHAR(120);

UPDATE users SET role = 'SUPER_ADMIN' WHERE role = 'ADMIN';
UPDATE users SET role = 'OPERATOR' WHERE role IN ('COMMERCIAL', 'ENGINEER', 'AUDITOR');

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check'
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT users_role_check CHECK (role IN ('SUPER_ADMIN', 'OPERATOR', 'CLIENT'));
    END IF;
END $$;

-- Reemplazar llaves foráneas restrictivas heredadas por ON DELETE SET NULL
ALTER TABLE services DROP CONSTRAINT IF EXISTS services_category_id_fkey;
ALTER TABLE services ADD CONSTRAINT services_category_id_fkey FOREIGN KEY (category_id) REFERENCES service_categories(id) ON DELETE SET NULL;

ALTER TABLE leads DROP CONSTRAINT IF EXISTS leads_assigned_to_fkey;
ALTER TABLE leads ADD CONSTRAINT leads_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE quotations DROP CONSTRAINT IF EXISTS quotations_lead_id_fkey;
ALTER TABLE quotations ADD CONSTRAINT quotations_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL;

ALTER TABLE quotations DROP CONSTRAINT IF EXISTS quotations_created_by_fkey;
ALTER TABLE quotations ADD CONSTRAINT quotations_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE quotations DROP CONSTRAINT IF EXISTS quotations_approved_by_fkey;
ALTER TABLE quotations ADD CONSTRAINT quotations_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_quotation_id_fkey;
ALTER TABLE projects ADD CONSTRAINT projects_quotation_id_fkey FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE SET NULL;

ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_client_id_fkey;
ALTER TABLE projects ADD CONSTRAINT projects_client_id_fkey FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_assigned_engineer_fkey;
ALTER TABLE projects ADD CONSTRAINT projects_assigned_engineer_fkey FOREIGN KEY (assigned_engineer) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_project_id_fkey;
ALTER TABLE documents ADD CONSTRAINT documents_project_id_fkey FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL;

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_product_id_fkey;
ALTER TABLE documents ADD CONSTRAINT documents_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL;

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_uploaded_by_fkey;
ALTER TABLE documents ADD CONSTRAINT documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE chatbot_conversations DROP CONSTRAINT IF EXISTS chatbot_conversations_user_id_fkey;
ALTER TABLE chatbot_conversations ADD CONSTRAINT chatbot_conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE audit_logs DROP CONSTRAINT IF EXISTS audit_logs_user_id_fkey;
ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;

-- Eliminar índice ivfflat obsoleto si existiera (reemplazado por idx_embeddings_hnsw)
DROP INDEX IF EXISTS idx_embeddings_vector;
DROP INDEX IF EXISTS idx_document_embeddings_embedding;


-- Visibilidad explícita del corpus y titular de las cotizaciones.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS ai_public boolean NOT NULL DEFAULT false;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS request_key text;
CREATE INDEX IF NOT EXISTS idx_quotations_client_id ON quotations(client_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_quotations_request_key ON quotations(request_key) WHERE request_key IS NOT NULL;

-- Vincular datos anteriores cuando el correo coincide con una sola cuenta activa.
WITH owners AS (
  SELECT lower(email) AS email, min(id::text)::uuid AS id
  FROM users WHERE role = 'CLIENT' AND is_active = true
  GROUP BY lower(email) HAVING count(*) = 1
)
UPDATE quotations q SET client_id = owners.id
FROM leads l JOIN owners ON lower(l.contact_email) = owners.email
WHERE q.lead_id = l.id AND q.client_id IS NULL;

ALTER TABLE documents ADD COLUMN IF NOT EXISTS content_sha256 text;
ALTER TABLE chatbot_conversations ADD COLUMN IF NOT EXISTS private_scope boolean NOT NULL DEFAULT false;
