import type { Media } from './commerce-demo-data';

export type MaterialUpload = { id: string; file: File; name: string; previewUrl: string };
export const productImageUploadLimit = 10;
export const productImageUploadAccept = '.webp,.png,.jpg,.jpeg,image/webp,image/png,image/jpeg';

const fileKey = (file: File) => JSON.stringify([file.name, file.size, file.type, file.lastModified]);

export function selectMaterialFiles(files: File[], existing: Pick<MaterialUpload, 'file'>[]) {
  const seen = new Set(existing.map(item => fileKey(item.file)));
  const accepted: File[] = [], errors: string[] = [];
  for (const file of files) {
    if (!/^image\//.test(file.type)) { errors.push(`${file.name}：仅支持上传图片。`); continue; }
    if (!['image/webp', 'image/png', 'image/jpeg', 'image/jpg'].includes(file.type.toLowerCase()) || !/\.(webp|png|jpe?g)$/i.test(file.name)) { errors.push(`${file.name}：仅支持 WEBP、PNG、JPG 格式图片。`); continue; }
    if (file.size > 10 * 1024 * 1024) { errors.push(`${file.name}：文件大小不能超过 10MB。`); continue; }
    const key = fileKey(file);
    if (seen.has(key)) continue;
    if (existing.length + accepted.length >= productImageUploadLimit) { errors.push(`单次最多上传 ${productImageUploadLimit} 张图片。`); continue; }
    seen.add(key); accepted.push(file);
  }
  return { accepted, errors };
}

/** Read the whole batch before the caller commits any media or associations. */
export async function readMaterialUploads(uploads: MaterialUpload[], read: (file: File) => Promise<string>): Promise<Media[]> {
  if (!uploads.length) throw new Error('请先上传图片。');
  if (uploads.some(item => !item.name.trim() || item.name.trim().length > 150)) throw new Error('请为每个素材填写名称，最多 150 个字。');
  const { accepted, errors } = selectMaterialFiles(uploads.map(item => item.file), []);
  if (errors.length) throw new Error(errors.join('\n'));
  if (accepted.length !== uploads.length) throw new Error('存在重复文件，请移除后重试。');
  const createdAt = new Date().toISOString();
  return Promise.all(uploads.map(async item => ({
    id: item.id, name: item.name.trim(), type: 'image' as const,
    source: '用户上传', url: await read(item.file), createdAt, space: 'personal' as const,
  })));
}
