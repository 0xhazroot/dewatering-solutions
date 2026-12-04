import fs from 'fs/promises';
import { createReadStream } from 'node:fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const LOCAL_UPLOADS_DIR = path.join(__dirname, '../../uploads');

const awsRegion = process.env.AWS_REGION || 'us-east-1';
const s3Bucket = process.env.AWS_S3_BUCKET || '';

let s3Client = null;
if (s3Bucket) {
  const clientConfig = { region: awsRegion };
  if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    clientConfig.credentials = {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    };
  }
  s3Client = new S3Client(clientConfig);
}

function sanitizeFileName(name = 'archivo.bin') {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120);
}

/**
 * Sube un archivo binario a AWS S3 (si AWS_S3_BUCKET está activo) o respalda en disco local (/uploads).
 */
export async function uploadFileBuffer({ folder = 'documents', originalName = 'documento.pdf', buffer, contentType = 'application/octet-stream' }) {
  const cleanName = sanitizeFileName(originalName);
  const objectKey = `${folder}/${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${cleanName}`;

  if (s3Client && s3Bucket) {
    try {
      await s3Client.send(
        new PutObjectCommand({
          Bucket: s3Bucket,
          Key: objectKey,
          Body: buffer,
          ContentType: contentType
        })
      );
      return {
        provider: 'AWS_S3',
        bucket: s3Bucket,
        key: objectKey,
        fileUrl: `s3://${s3Bucket}/${objectKey}`
      };
    } catch (err) {
      console.warn('[Storage] ⚠️ Fallo al subir a AWS S3, respaldando en disco local:', err.message);
    }
  }

  const fullLocalPath = path.join(LOCAL_UPLOADS_DIR, objectKey);
  await fs.mkdir(path.dirname(fullLocalPath), { recursive: true });
  await fs.writeFile(fullLocalPath, buffer);

  return {
    provider: 'LOCAL_DISK',
    bucket: null,
    key: objectKey,
    fileUrl: `/uploads/${objectKey}`
  };
}

/**
 * Genera una URL temporal pre-firmada (Presigned URL) de 15 minutos para descargar un objeto privado de AWS S3.
 */
export async function resolveDownloadUrl(fileUrl) {
  if (!fileUrl) return null;
  if (fileUrl.startsWith('s3://') && s3Client) {
    const withoutScheme = fileUrl.slice('s3://'.length);
    const slashIdx = withoutScheme.indexOf('/');
    if (slashIdx > 0) {
      const bucket = withoutScheme.slice(0, slashIdx);
      const key = withoutScheme.slice(slashIdx + 1);
      const command = new GetObjectCommand({ Bucket: bucket, Key: key });
      return await getSignedUrl(s3Client, command, { expiresIn: 900 });
    }
  }
  return fileUrl;
}

export async function openStoredFile(fileUrl) {
  if (fileUrl?.startsWith('s3://')) {
    const { hostname: bucket, pathname } = new URL(fileUrl);
    if (!s3Client || bucket !== s3Bucket) {
      throw Object.assign(new Error('El archivo no está disponible.'), { statusCode: 404 });
    }
    const object = await s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: pathname.slice(1) }));
    return { stream: object.Body, size: object.ContentLength };
  }

  if (fileUrl?.startsWith('/uploads/')) {
    const filePath = path.resolve(LOCAL_UPLOADS_DIR, fileUrl.slice('/uploads/'.length));
    const relative = path.relative(LOCAL_UPLOADS_DIR, filePath);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      throw Object.assign(new Error('Archivo no encontrado.'), { statusCode: 404 });
    }
    const stat = await fs.stat(filePath).catch(error => {
      if (error.code === 'ENOENT') throw Object.assign(new Error('Archivo no encontrado.'), { statusCode: 404 });
      throw error;
    });
    if (!stat.isFile()) throw Object.assign(new Error('Archivo no encontrado.'), { statusCode: 404 });
    return { stream: createReadStream(filePath), size: stat.size };
  }

  return null;
}

/**
 * Elimina un objeto almacenado en AWS S3 o en disco local.
 */
export async function deleteStoredFile(fileUrl) {
  if (!fileUrl) return;
  try {
    if (fileUrl.startsWith('s3://') && s3Client) {
      const withoutScheme = fileUrl.slice('s3://'.length);
      const slashIdx = withoutScheme.indexOf('/');
      if (slashIdx > 0) {
        const bucket = withoutScheme.slice(0, slashIdx);
        const key = withoutScheme.slice(slashIdx + 1);
        await s3Client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      }
    } else if (fileUrl.startsWith('/uploads/')) {
      const rel = fileUrl.replace(/^\/uploads\//, '');
      const safePath = path.normalize(path.join(LOCAL_UPLOADS_DIR, rel));
      if (safePath.startsWith(LOCAL_UPLOADS_DIR)) {
        await fs.unlink(safePath).catch(() => {});
      }
    }
  } catch (_) {}
}

export function getStorageInfo() {
  return {
    provider: s3Client && s3Bucket ? 'AWS_S3' : 'LOCAL_DISK',
    bucket: s3Bucket || null,
    region: awsRegion
  };
}
