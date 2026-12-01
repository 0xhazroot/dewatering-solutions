import { query } from '../config/db.js';

class StoreModel {
  async findAll() {
    const result = await query(`SELECT * FROM stores ORDER BY id ASC;`);
    return result.rows;
  }

  async findById(id) {
    const result = await query(`SELECT * FROM stores WHERE id = $1;`, [id]);
    return result.rows[0];
  }

  async create(data) {
    const { nombre, ubicacion, telefono, horario, image_url } = data;
    const result = await query(
      `INSERT INTO stores (nombre, ubicacion, telefono, horario, image_url)
       VALUES ($1, $2, $3, $4, $5) RETURNING *;`,
      [nombre, ubicacion, telefono || null, horario || null, image_url || '/images/sucursal-lima.webp']
    );
    return result.rows[0];
  }

  async update(id, data) {
    const fields = [];
    const values = [];
    let idx = 1;
    for (const f of ['nombre', 'ubicacion', 'telefono', 'horario', 'image_url']) {
      if (data[f] !== undefined) {
        fields.push(`${f} = $${idx++}`);
        values.push(data[f]);
      }
    }
    if (!fields.length) return this.findById(id);
    fields.push(`updated_at = NOW()`);
    values.push(id);
    const result = await query(`UPDATE stores SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *;`, values);
    return result.rows[0];
  }

  async delete(id) {
    const result = await query(`DELETE FROM stores WHERE id = $1 RETURNING *;`, [id]);
    return result.rows[0];
  }
}

export default new StoreModel();
