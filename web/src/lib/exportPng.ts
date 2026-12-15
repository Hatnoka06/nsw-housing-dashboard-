// Saves an SVG chart as a PNG, with its title, takeaway and source written on it.

const PAINT = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-dasharray',
  'stroke-linecap',
  'opacity',
  'font-size',
  'font-weight',
  'text-anchor',
  'dominant-baseline',
];

const FONT = 'system-ui, "Segoe UI", sans-serif';

/** A standalone image cannot see the page's stylesheet, so the paint is written onto each node. */
function inlinePaint(source: Element, copy: Element) {
  const style = getComputedStyle(source);
  const text = PAINT.map((p) => `${p}:${style.getPropertyValue(p)}`).join(';');
  copy.setAttribute('style', source.tagName.toLowerCase() === 'text' ? `${text};font-family:${FONT}` : text);
  const from = source.children;
  const to = copy.children;
  for (let i = 0; i < from.length; i++) inlinePaint(from[i]!, to[i]!);
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && context.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

export interface ExportText {
  title: string;
  takeaway: string;
  footer: string;
}

export async function exportSvgAsPng(svg: SVGSVGElement, info: ExportText, filename: string): Promise<void> {
  const width = Math.ceil(svg.getBoundingClientRect().width);
  const height = Math.ceil(svg.getBoundingClientRect().height);
  const copy = svg.cloneNode(true) as SVGSVGElement;
  inlinePaint(svg, copy);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(width));
  copy.setAttribute('height', String(height));

  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  await exportImageAsPng(image, width, height, info, filename);
}

/** A canvas chart (the Atlas) exported with the same title, takeaway and footer as the SVG charts. */
export async function exportCanvasAsPng(source: HTMLCanvasElement, info: ExportText, filename: string): Promise<void> {
  const box = source.getBoundingClientRect();
  await exportImageAsPng(source, Math.ceil(box.width), Math.ceil(box.height), info, filename);
}

async function exportImageAsPng(image: CanvasImageSource, width: number, height: number, info: ExportText, filename: string): Promise<void> {
  const theme = getComputedStyle(document.documentElement);
  const colour = (name: string) => theme.getPropertyValue(name).trim();
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  const pad = 24;
  const inner = Math.max(width, 480);
  const fonts = { title: `700 18px ${FONT}`, body: `400 13px ${FONT}`, footer: `400 11px ${FONT}` };
  context.font = fonts.body;
  const takeaway = wrap(context, info.takeaway, inner);
  context.font = fonts.footer;
  const footer = wrap(context, info.footer, inner);
  const head = 30 + takeaway.length * 18 + 12;
  const total = pad + head + height + 14 + footer.length * 15 + pad;
  const scale = 2;
  canvas.width = (inner + pad * 2) * scale;
  canvas.height = total * scale;
  context.scale(scale, scale);
  context.fillStyle = colour('--solid') || '#ffffff';
  context.fillRect(0, 0, inner + pad * 2, total);
  context.textBaseline = 'top';
  context.fillStyle = colour('--text') || '#000000';
  context.font = fonts.title;
  context.fillText(info.title, pad, pad);
  context.font = fonts.body;
  takeaway.forEach((line, i) => context.fillText(line, pad, pad + 30 + i * 18));
  context.drawImage(image, pad, pad + head, width, height);
  context.fillStyle = colour('--muted') || '#444444';
  context.font = fonts.footer;
  footer.forEach((line, i) => context.fillText(line, pad, pad + head + height + 14 + i * 15));

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The image could not be created');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
