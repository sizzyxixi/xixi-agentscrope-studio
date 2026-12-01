import type { Media } from './commerce-demo-data';

/** Presentation-only clips stay outside saved product files and associations. */
export function createProductVideoSamples(productId: string, skuId?: string): Media[] {
  return [
    { name: '商品展示.mp4', poster: '/creative/video-previews/product-poster-v1.jpg', fragment: '0,4' },
    { name: '细节展示.mp4', poster: '/creative/video-previews/editing-poster-v1.jpg', fragment: '4,8' },
  ].map((item, index) => ({ id: `video-preview:${productId}:${skuId || 'spu'}:${index}`, name: item.name, type: 'video', url: `/materials/garden.mp4#t=${item.fragment}`, poster: item.poster, source: '视频创作', createdAt: '2026-11-20T00:00:00Z', space: 'personal' }));
}
