import { query } from '../config/db.js';

class DocumentModel {
  async create(data) {
    const { title, description, category, file_url, file_size, file_type, is_public, project_id, product_id, uploaded_by, content_sha256 } = data;
    const sql = `
      INSERT INTO documents (title, description, category, file_url, file_size, file_type, is_public, project_id, product_id, uploaded_by, content_sha256)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *;
    `;
    const result = await query(sql, [
      title,
      description || null,
      category || 'OTHER',
      file_url,
      file_size || null,
      file_type || null,
      Boolean(is_public),
      project_id || null,
      product_id || null,
      uploaded_by || null,
      content_sha256 || null
    ]);
    return result.rows[0];
  }

  async findById(id) {
    if (!/^\d+$/.test(String(id))) return null;
    const sql = `
      SELECT d.*, u.full_name as uploaded_by_name, p.name as product_name, pr.title as project_title, pr.project_number, pr.client_id
      FROM documents d
      LEFT JOIN users u ON d.uploaded_by = u.id
      LEFT JOIN products p ON d.product_id = p.id
      LEFT JOIN projects pr ON d.project_id = pr.id
      WHERE d.id = $1;
    `;
    const result = await query(sql, [Number(id)]);
    return result.rows[0];
  }

  async findAll(filters = {}) {
    let sql = `
      SELECT d.*, u.full_name as uploaded_by_name, pr.title as project_title, pr.project_number, pr.client_id
      FROM documents d
      LEFT JOIN users u ON d.uploaded_by = u.id
      LEFT JOIN projects pr ON d.project_id = pr.id
      WHERE (d.category IS NULL OR d.category != 'RAG_KNOWLEDGE')
    `;
    const params = [];
    let idx = 1;

    if (filters.category) {
      sql += ` AND d.category = $${idx++}`;
      params.push(filters.category);
    }
    if (filters.is_public !== undefined) {
      sql += ` AND d.is_public = $${idx++}`;
      params.push(filters.is_public === true || filters.is_public === 'true');
    }
    if (filters.client_id) {
      sql += ` AND (d.is_public = true OR pr.client_id = $${idx++})`;
      params.push(filters.client_id);
    }
    if (filters.project_id) {
      sql += ` AND d.project_id = $${idx++}`;
      params.push(filters.project_id);
    }
    if (filters.product_id) {
      sql += ` AND d.product_id = $${idx++}`;
      params.push(filters.product_id);
    }
    if (filters.search) {
      sql += ` AND (d.title ILIKE $${idx} OR d.description ILIKE $${idx})`;
      params.push(`%${filters.search}%`);
      idx++;
    }
    sql += ` ORDER BY d.created_at DESC`;
    if (filters.limit) {
      sql += ` LIMIT $${idx++}`;
      params.push(Number(filters.limit));
    }
    const result = await query(sql, params);
    return result.rows;
  }

  async update(id, data) {
    const fields = [];
    const values = [];
    let idx = 1;
    for (const f of ['title', 'description', 'category', 'file_url', 'is_public', 'project_id', 'product_id']) {
      if (data[f] !== undefined) { fields.push(`${f} = $${idx++}`); values.push(data[f]); }
    }
    if (!fields.length) return this.findById(id);
    if (data.file_url !== undefined) fields.push('content_sha256 = NULL');
    values.push(id);
    const result = await query(`UPDATE documents SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *;`, values);
    return result.rows[0];
  }

  async delete(id) {
    const result = await query(`DELETE FROM documents WHERE id = $1 RETURNING *;`, [id]);
    return result.rows[0];
  }

  async incrementDownload(id) {
    if (!/^\d+$/.test(String(id))) return null;
    const result = await query(`UPDATE documents SET download_count = download_count + 1 WHERE id = $1 RETURNING *;`, [Number(id)]);
    return result.rows[0];
  }
}

export default new DocumentModel();
