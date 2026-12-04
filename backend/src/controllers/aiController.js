import { query } from '../config/db.js';
import { GoogleGenAI } from '@google/genai';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
import pdfParse from 'pdf-parse-new';
const mammoth = require('mammoth');
import dotenv from 'dotenv';
import { uploadFileBuffer, deleteStoredFile } from '../config/storage.js';
dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
let ai = null;
if (apiKey) {
  try {
    ai = apiKey.startsWith('AQ.')
      ? new GoogleGenAI({ vertexai: true, apiKey })
      : new GoogleGenAI({ apiKey });
  } catch (_) {
    ai = null;
  }
}

function chunkText(text, maxChars = 1000) {
  const chunks = [];
  let currentChunk = '';
  const paragraphs = String(text || '').split('\n');

  for (const p of paragraphs) {
    if ((currentChunk.length + p.length) > maxChars && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = '';
    }
    currentChunk += p + '\n';
  }
  if (currentChunk.trim().length > 0) {
    chunks.push(currentChunk.trim());
  }
  return chunks;
}

// Genera vector normalizado de 768 dimensiones con Gemini Embeddings o devuelve null si no hay clave activa
async function computeVector768(text) {
  if (ai) {
    const modelsToTry = ['gemini-embedding-2', 'gemini-embedding-001'];
    for (const modelName of modelsToTry) {
      try {
        const embeddingRes = await ai.models.embedContent({
          model: modelName,
          contents: text,
          config: { outputDimensionality: 768 }
        });
        if (embeddingRes?.embeddings?.[0]?.values) {
          return `[${embeddingRes.embeddings[0].values.join(',')}]`;
        }
      } catch (_) {
        // Intentar siguiente modelo de embedding
      }
    }
  }
  return null;
}

export const trainAI = async (req, res) => {
  try {
    const sourceName = req.body.sourceName || req.body.title;
    const textContent = req.body.textContent || req.body.content;
    const userId = req.user?.userId || req.user?.id || null;

    if (!sourceName || !textContent || String(textContent).trim().length < 10) {
      return res.status(400).json({ error: 'Debe proporcionar un título y contenido técnico válido (mínimo 10 caracteres).' });
    }

    const docRes = await query(
      `INSERT INTO documents (title, description, category, file_url, is_public, uploaded_by, ai_public)
       VALUES ($1, $2, 'RAG_KNOWLEDGE', 'TEXT_INPUT', false, $3, $4) RETURNING id`,
      [String(sourceName).trim(), 'Conocimiento inyectado vía panel de entrenamiento IA', userId, req.body.ai_public === true]
    );
    const docId = docRes.rows[0].id;

    const chunks = chunkText(textContent, 1000);
    let processedCount = 0;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (chunk.length < 10) continue;

      const vectorStr = await computeVector768(chunk);

      await query(
        `INSERT INTO document_embeddings (document_id, chunk_index, chunk_text, embedding, metadata)
         VALUES ($1, $2, $3, $4, $5)`,
        [docId, i, chunk, vectorStr, JSON.stringify({ source: sourceName })]
      );
      processedCount++;
    }

    res.status(200).json({
      message: 'Conocimiento inyectado con éxito',
      chunksProcessed: processedCount,
      docId
    });
  } catch (error) {
    console.error('[AI Training Error]:', error);
    res.status(500).json({ error: 'Error al entrenar la IA' });
  }
};

export const getTrainedDocs = async (req, res) => {
  try {
    const result = await query(
      `SELECT id, title as name, file_url, created_at as date, 
       (SELECT COUNT(*)::int FROM document_embeddings WHERE document_id = d.id) as chunks
       FROM documents d
       WHERE category = 'RAG_KNOWLEDGE'
       ORDER BY created_at DESC`
    );

    const docs = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      fileUrl: row.file_url,
      tokens: Number(row.chunks || 0) * 250,
      date: new Date(row.date).toISOString().split('T')[0]
    }));

    res.status(200).json(docs);
  } catch (error) {
    console.error('[Get Trained Docs Error]:', error);
    res.status(500).json({ error: 'Error al obtener documentos entrenados' });
  }
};

export const deleteTrainedDoc = async (req, res) => {
  const { id } = req.params;
  try {
    const existing = await query(`SELECT file_url FROM documents WHERE id = $1`, [id]);
    if (existing.rows?.[0]?.file_url) {
      await deleteStoredFile(existing.rows[0].file_url);
    }
    await query(`DELETE FROM document_embeddings WHERE document_id = $1`, [id]);
    await query(`DELETE FROM documents WHERE id = $1`, [id]);
    res.status(200).json({ message: 'Conocimiento eliminado correctamente.' });
  } catch (error) {
    console.error('[Delete Trained Doc Error]:', error);
    res.status(500).json({ error: 'Error al eliminar el documento.' });
  }
};

export const getTrainingJobs = async (req, res) => {
  try {
    const result = await query(`SELECT * FROM ai_training_jobs ORDER BY created_at DESC LIMIT 10`);
    res.json(result.rows);
  } catch (_error) {
    res.status(500).json({ error: 'Error al obtener trabajos de entrenamiento' });
  }
};

export const deleteJob = async (req, res) => {
  const { id } = req.params;
  try {
    await query(`DELETE FROM ai_training_jobs WHERE id = $1`, [id]);
    res.status(200).json({ message: 'Trabajo eliminado correctamente.' });
  } catch (error) {
    console.error('[Delete Job Error]:', error);
    res.status(500).json({ error: 'Error al eliminar el trabajo.' });
  }
};

export const trainFromFile = async (req, res) => {
  try {
    const file = req.file;
    const sourceName = req.body.sourceName || file?.originalname;
    const userId = req.user?.userId || req.user?.id || null;

    if (!file) return res.status(400).json({ error: 'No se envió ningún archivo.' });

    // 1. Subir archivo original a AWS S3 (o respaldo en disco local)
    const uploadResult = await uploadFileBuffer({
      folder: 'ai-training',
      originalName: file.originalname,
      buffer: file.buffer,
      contentType: file.mimetype
    });

    // 2. Registrar el Trabajo en Segundo Plano (Job)
    const jobRes = await query(
      `INSERT INTO ai_training_jobs (file_name, file_url, status) VALUES ($1, $2, 'PENDING') RETURNING id`,
      [sourceName, uploadResult.fileUrl]
    );
    const jobId = jobRes.rows[0].id;

    // 3. Responder Inmediatamente al Cliente (202 Accepted)
    res.status(202).json({
      message: 'Archivo respaldado en almacenamiento cloud. El entrenamiento ha comenzado en segundo plano.',
      jobId,
      storageProvider: uploadResult.provider
    });

    // 4. Procesar en Segundo Plano
    processBackgroundTraining(jobId, file, sourceName, userId, uploadResult.fileUrl, req.body.ai_public === 'true').catch(err =>
      console.error('Error en background job:', err)
    );
  } catch (error) {
    console.error('[AI File Training Error]:', error);
    res.status(500).json({ error: 'Error procesando el archivo.' });
  }
};

const processBackgroundTraining = async (jobId, file, sourceName, userId, storedFileUrl, aiPublic) => {
  try {
    await query(`UPDATE ai_training_jobs SET status = 'EXTRACTING', progress = 10 WHERE id = $1`, [jobId]);

    let extractedText = '';
    const mimeType = file.mimetype;

    if (mimeType === 'application/pdf') {
      const pdfData = await pdfParse(file.buffer);
      extractedText = pdfData.text;
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimeType === 'application/msword'
    ) {
      const result = await mammoth.extractRawText({ buffer: file.buffer });
      extractedText = result.value;
    } else if (mimeType.startsWith('image/')) {
      const groqKey = process.env.GROQ_API_KEY;
      if (ai) {
        for (const visionModel of ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest']) {
          try {
            const response = await ai.models.generateContent({
              model: visionModel,
              contents: [
                {
                  role: 'user',
                  parts: [
                    { text: 'Extrae todo el texto técnico, tablas y especificaciones de esta imagen con la mayor precisión posible. Formatea como texto limpio.' },
                    { inlineData: { data: file.buffer.toString('base64'), mimeType: file.mimetype } }
                  ]
                }
              ]
            });
            if (response?.text) {
              extractedText = response.text;
              break;
            }
          } catch (_) { }
        }
      }
      if (!extractedText && groqKey) {
        try {
          const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${groqKey}`
            },
            body: JSON.stringify({
              model: 'meta-llama/llama-4-scout-17b-16e-instruct',
              messages: [{
                role: 'user',
                content: [
                  { type: 'text', text: 'Extrae todo el texto técnico, parámetros y especificaciones de esta imagen en español.' },
                  { type: 'image_url', image_url: { url: `data:${file.mimetype};base64,${file.buffer.toString('base64')}` } }
                ]
              }],
              temperature: 0.2,
              max_tokens: 2048
            })
          });
          if (groqRes.ok) {
            const data = await groqRes.json();
            extractedText = data.choices?.[0]?.message?.content || '';
          }
        } catch (_) { }
      }
    } else {
      throw new Error('Formato de archivo no soportado. Usa PDF, Word o Imágenes.');
    }

    if (!extractedText || extractedText.trim().length === 0) {
      throw new Error('No se pudo extraer texto legible del archivo.');
    }

    await query(`UPDATE ai_training_jobs SET status = 'EMBEDDING', progress = 40 WHERE id = $1`, [jobId]);

    const docRes = await query(
      `INSERT INTO documents (title, description, category, file_url, file_size, file_type, is_public, uploaded_by, ai_public)
       VALUES ($1, $2, 'RAG_KNOWLEDGE', $3, $4, $5, false, $6, $7) RETURNING id`,
      [sourceName, 'Conocimiento inyectado vía archivo en segundo plano', storedFileUrl, file.size || null, mimeType, userId, aiPublic]
    );
    const docId = docRes.rows[0].id;

    const chunks = chunkText(extractedText, 1000);

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      if (chunk.length < 10) continue;

      const vectorStr = await computeVector768(chunk);

      await query(
        `INSERT INTO document_embeddings (document_id, chunk_index, chunk_text, embedding, metadata)
         VALUES ($1, $2, $3, $4, $5)`,
        [docId, i, chunk, vectorStr, JSON.stringify({ source: sourceName })]
      );

      const progress = 40 + Math.floor(((i + 1) / chunks.length) * 60);
      await query(`UPDATE ai_training_jobs SET progress = $1 WHERE id = $2`, [progress, jobId]);
    }

    await query(`UPDATE ai_training_jobs SET status = 'COMPLETED', progress = 100, completed_at = NOW() WHERE id = $1`, [jobId]);
  } catch (error) {
    console.error('Background Training Error:', error);
    await query(`UPDATE ai_training_jobs SET status = 'FAILED', error_message = $1 WHERE id = $2`, [error.message || 'Error desconocido', jobId]);
  }
};
