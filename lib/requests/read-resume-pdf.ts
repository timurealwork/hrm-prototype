export async function readResumePdf(file: File): Promise<string[]> {
  const { getDocument, GlobalWorkerOptions, PasswordException } = await import('pdfjs-dist');
  GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const document = await task.promise;
    const lines: string[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      let line = '';
      for (const item of items) {
        if (!('str' in item)) continue;
        line += item.str;
        if (item.hasEOL) {
          if (line.trim()) lines.push(line.trim());
          line = '';
        }
      }
      if (line.trim()) lines.push(line.trim());
    }
    if (!lines.length) throw new Error('В PDF нет текстового слоя. Загрузите текстовую версию резюме.');
    return lines;
  } catch (error) {
    if (error instanceof PasswordException) throw new Error('PDF защищён паролем. Загрузите копию без пароля.');
    throw error;
  } finally {
    await task.destroy();
  }
}
