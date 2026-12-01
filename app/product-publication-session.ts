import { publicationAgentId, publicationLimitMessage, publicationProductMessage, publicationPrompt, publicationSkuCount, publicationSkuLimit, type ProductPublicationContext } from './product-publication';

/** Local conversation presentation only: confirming does not call an agent or publish products. */
export function createPublicationSession(context: ProductPublicationContext, id: string, createdAt: string) {
  const count = publicationSkuCount(context);
  if (!count) throw new Error('请先选择要刊登的 SKU。');
  if (count > publicationSkuLimit) throw new Error(publicationLimitMessage);
  return {
    id, title: `${context.shop.name} · 商品刊登`, subtitle: '',
    createdAt, updatedAt: createdAt, status: 'ready' as const,
    agentId: publicationAgentId(context.shop.platform), agentName: `${context.shop.platform} 店铺运营`, agentAvatar: '✦',
    sourceKind: 'store', demo: true, productPublication: true as const,
    events: [], skillIds: [], mcpIds: [], mockShopIds: [],
    messages: [{ id: `${id}-user`, role: 'user' as const, content: publicationProductMessage(context) + publicationPrompt(context), createdAt }],
  };
}
