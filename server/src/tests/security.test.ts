import fs from 'fs';
import os from 'os';
import path from 'path';
import dns from 'dns/promises';
import { autofillFromJobUrl } from '../services/autofill.service';
import { verifyUploadedDocument } from '../utils/fileValidation';

describe('SSRF Protection in autofillFromJobUrl', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('blocks direct loopback IP 127.0.0.1', async () => {
    const fetchSpy = jest.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    await expect(autofillFromJobUrl('http://127.0.0.1:4000/api/health')).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('blocks cloud metadata IP 169.254.169.254', async () => {
    const fetchSpy = jest.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    await expect(
      autofillFromJobUrl('http://169.254.169.254/latest/meta-data/')
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('blocks localhost when resolved via DNS', async () => {
    jest
      .spyOn(dns, 'lookup')
      .mockResolvedValue([{ address: '127.0.0.1', family: 4 }] as any);
    const fetchSpy = jest.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    await expect(autofillFromJobUrl('http://localhost:5173/')).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('blocks IPv6 loopback [::1]', async () => {
    await expect(autofillFromJobUrl('http://[::1]:4000/')).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('blocks domains resolving to private IPs (e.g. nip.io)', async () => {
    jest
      .spyOn(dns, 'lookup')
      .mockResolvedValue([{ address: '127.0.0.1', family: 4 }] as any);

    await expect(autofillFromJobUrl('https://127.0.0.1.nip.io/job')).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('blocks redirects from a public URL to a private IP', async () => {
    jest
      .spyOn(dns, 'lookup')
      .mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as any);

    const fetchSpy = jest.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'http://127.0.0.1/internal' },
      })
    );
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    await expect(
      autofillFromJobUrl('https://careers.example.com/jobs/123')
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('caps response body reading at 1 MB', async () => {
    jest
      .spyOn(dns, 'lookup')
      .mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as any);

    let chunksRead = 0;
    let cancelled = false;
    const htmlHeader =
      '<html><head><title>Staff Engineer at Acme</title></head><body><h1>Staff Engineer</h1>';
    const chunkPayload = new Uint8Array(256 * 1024).fill(65); // 256 KB per chunk

    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (chunksRead === 0) {
          controller.enqueue(new TextEncoder().encode(htmlHeader));
        } else if (chunksRead < 10) {
          controller.enqueue(chunkPayload);
        } else {
          controller.close();
        }
        chunksRead++;
      },
      cancel() {
        cancelled = true;
      },
    });

    globalThis.fetch = jest.fn().mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    ) as unknown as typeof fetch;

    const result = await autofillFromJobUrl('https://careers.example.com/jobs/staff');
    expect(cancelled).toBe(true);
    expect(chunksRead).toBeLessThan(10);
    expect(result.roleTitle).toBe('Staff Engineer');
    expect(result.company).toBe('Acme');
  });
});

describe('Document Magic Byte Validation', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jobtracker-magic-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('accepts valid PDF magic bytes and rejects spoofed PDFs', async () => {
    const validPdf = path.join(tmpDir, 'valid.pdf');
    fs.writeFileSync(validPdf, Buffer.from('%PDF-1.4\n1 0 obj\n'));
    expect(await verifyUploadedDocument(validPdf, '.pdf')).toBe(true);

    const fakePdf = path.join(tmpDir, 'fake.pdf');
    fs.writeFileSync(fakePdf, Buffer.from('#!/bin/sh\necho pwned\n'));
    expect(await verifyUploadedDocument(fakePdf, '.pdf')).toBe(false);
  });

  it('rejects binary files masquerading as .txt and validates plain text', async () => {
    const validTxt = path.join(tmpDir, 'notes.txt');
    fs.writeFileSync(validTxt, 'Alex Rivera\nSoftware Engineer Resume');
    expect(await verifyUploadedDocument(validTxt, '.txt')).toBe(true);

    const binaryTxt = path.join(tmpDir, 'binary.txt');
    fs.writeFileSync(binaryTxt, Buffer.from([0x4d, 0x5a, 0x00, 0x03]));
    expect(await verifyUploadedDocument(binaryTxt, '.txt')).toBe(false);
  });
});
