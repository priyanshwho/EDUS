const PDF_TYPE = 'application/pdf';
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 2600;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const IMAGE_EXTENSION = /\.(jpe?g|png|webp)$/i;

export const RESOURCE_FILE_ACCEPT = [PDF_TYPE, ...IMAGE_TYPES, '.pdf', '.jpg', '.jpeg', '.png', '.webp'].join(',');

export function isResourcePdf(file) {
  return file.type === PDF_TYPE || (!file.type && /\.pdf$/i.test(file.name));
}

export function getResourceFileError(files) {
  if (!files.length) return 'Choose a PDF or one or more photos.';

  if (files.length === 1 && isResourcePdf(files[0])) {
    if (files[0].size > MAX_PDF_BYTES) return 'The PDF must be 10 MB or smaller.';
    return '';
  }

  if (files.some(isResourcePdf)) return 'Choose one PDF or a set of photos for each resource.';

  if (files.some(file => !IMAGE_TYPES.includes(file.type) && (file.type || !IMAGE_EXTENSION.test(file.name)))) {
    return 'Choose a PDF or photos in JPG, PNG, or WebP format.';
  }

  return '';
}

async function photoToJpeg(file) {
  const canvas = document.createElement('canvas');
  try {
    const image = await createImageBitmap(file);
    try {
      const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    } finally {
      image.close();
    }
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    return await jpeg.arrayBuffer();
  } catch {
    throw new Error(`Could not convert "${file.name}". Try exporting it again as JPG or PNG.`);
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export async function prepareResourcePdf(files) {
  const error = getResourceFileError(files);
  if (error) throw new Error(error);

  const firstFile = files[0];
  if (isResourcePdf(firstFile)) {
    if (firstFile.type) return firstFile;
    return new File([firstFile], firstFile.name, { type: PDF_TYPE });
  }

  const { PDFDocument, PageSizes } = await import('pdf-lib');
  const pdf = await PDFDocument.create();

  for (const file of files) {
    const image = await pdf.embedJpg(await photoToJpeg(file));
    const page = pdf.addPage(image.width > image.height ? [...PageSizes.A4].reverse() : PageSizes.A4);
    const { width, height } = image.scaleToFit(page.getWidth() - 24, page.getHeight() - 24);
    page.drawImage(image, {
      x: (page.getWidth() - width) / 2,
      y: (page.getHeight() - height) / 2,
      width,
      height,
    });
  }

  const bytes = await pdf.save();
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new Error('The generated PDF exceeds 10 MB. Use smaller photos or split them into separate resources.');
  }

  const name = files.length === 1 ? firstFile.name.replace(IMAGE_EXTENSION, '') : 'resource-pages';
  return new File([bytes], `${name || 'resource'}.pdf`, { type: PDF_TYPE });
}
