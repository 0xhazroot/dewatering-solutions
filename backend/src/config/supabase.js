// Adaptador de compatibilidad redirigido al servicio oficial AWS S3 / Disco Local (storage.js)
import { uploadFileBuffer, resolveDownloadUrl } from './storage.js';

export const supabase = {
  storage: {
    from: (folderName = 'documents') => ({
      upload: async (objectPath, buffer, options = {}) => {
        try {
          const result = await uploadFileBuffer({
            folder: folderName,
            originalName: objectPath.split('/').pop() || 'upload.bin',
            buffer,
            contentType: options.contentType || 'application/octet-stream'
          });
          return { data: result, error: null };
        } catch (error) {
          return { data: null, error };
        }
      },
      getPublicUrl: (objectPath) => ({
        data: { publicUrl: `/uploads/${folderName}/${objectPath}` }
      }),
      createSignedUrl: async (fileUrl) => ({
        data: { signedUrl: await resolveDownloadUrl(fileUrl) },
        error: null
      })
    })
  }
};
