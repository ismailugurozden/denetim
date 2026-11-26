import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { analyzeUploadedDocument } from '../compiler/gapScanner.js';

const TextScanSchema = z.object({
  text: z
    .string()
    .min(10, 'Taranacak belge metni en az 10 karakter olmalidir.')
    .max(500_000, 'Taranacak belge metni 500.000 karakter guvenlik sinirini asamaz.'),
  fileName: z.string().max(255).optional()
});

export interface ScannerRoutesDeps {
  scannerRateLimitMax?: number;
}

export async function registerScannerRoutes(
  app: FastifyInstance,
  deps: ScannerRoutesDeps = {}
): Promise<void> {
  const rateMax = deps.scannerRateLimitMax ?? 25;

  app.post(
    '/api/v1/scanner/analyze',
    { config: { rateLimit: { max: rateMax, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (request.isMultipart()) {
        const file = await request.file();
        if (!file) {
          return reply.status(400).send({ error: 'Analiz edilecek belge dosyasi yuklenmedi.' });
        }
        const buffer = await file.toBuffer();
        if (buffer.length === 0) {
          return reply.status(400).send({ error: 'Yuklenen dosya bos.' });
        }

        try {
          const report = await analyzeUploadedDocument(
            buffer,
            file.filename || 'uploaded_document.txt',
            file.mimetype
          );
          return reply.send(report);
        } catch (err) {
          return reply.status(400).send({
            error: err instanceof Error ? err.message : 'Belge analiz hatasi.'
          });
        }
      }

      const parsed = TextScanSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message || 'Taranacak metin gecersiz.'
        });
      }

      const fileName = parsed.data.fileName?.trim() || 'pasted_document.txt';
      const buffer = Buffer.from(parsed.data.text, 'utf8');
      const report = await analyzeUploadedDocument(buffer, fileName, 'text/plain');
      return reply.send(report);
    }
  );
}
